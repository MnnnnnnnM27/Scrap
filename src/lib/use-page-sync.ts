import { useEffect, useState } from 'react';
import * as Y from 'yjs';
import type { Editor } from '@tiptap/react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { decodeUpdate, encodeUpdate, type PageSession } from './collaborative-page';
import { useSettings } from './settings';
import { toast } from 'sonner';
import { cacheDocuments, cachedDocuments, offlineAccount } from './offline-store';
import type { Json } from '@/integrations/supabase/types';
export type PagePeer={id:string;name:string;color:string;pos:number};
export function usePageSync(id:string,session:PageSession|undefined,editor:Editor|null){
 const qc=useQueryClient();const {settings}=useSettings();const [peers,setPeers]=useState<PagePeer[]>([]);
 useEffect(()=>{
  if(!session || !editor)return;const {ydoc,account,key}=session;let stopped=false;let timer:ReturnType<typeof setTimeout>|undefined;let fetching=false;let again=false;const known=new Set<string>();const queueKey=`${key}.queue`;
  const queued=():Record<string,string>=>{try{return JSON.parse(localStorage.getItem(queueKey)||'{}') as Record<string,string>;}catch{return {};}};
  const sync=async()=>{if(stopped || !navigator.onLine)return;if(fetching){again=true;return;}fetching=true;try{
   const {data:auth}=await supabase.auth.getUser();if(auth.user?.id!==account)return;
   for(const [updateId,update] of Object.entries(queued())){const {error}=await supabase.from('page_updates').upsert({id:updateId,document_id:id,user_id:account,update_data:update},{onConflict:'id',ignoreDuplicates:true});if(error)throw error;const latest=queued();delete latest[updateId];localStorage.setItem(queueKey,JSON.stringify(latest));known.add(updateId);}
   const {data,error}=await supabase.from('page_updates').select('id,update_data').eq('document_id',id).order('created_at');if(error)throw error;
   for(const row of data ?? [])if(!known.has(row.id)){known.add(row.id);Y.applyUpdate(ydoc,decodeUpdate(row.update_data),'remote');}
   const access = await supabase.rpc('page_role', {_doc:id});
   if(access.error) throw access.error;
   session.role = access.data || 'viewer';
   if (!stopped) editor.setEditable(access.data === 'owner' || access.data === 'editor');
   if(!stopped && !editor.isDestroyed && (access.data === 'owner' || access.data === 'editor')) {
    const snapshot = await supabase.from('documents').update({content:editor.getJSON() as NonNullable<Json>,plain_text:editor.getText()}).eq('id',id).select('id').maybeSingle();
    if(snapshot.error || !snapshot.data) throw snapshot.error ?? new Error('Page access removed');
    void qc.invalidateQueries({queryKey:['documents']});
   }
   const presence=await supabase.from('page_presence').select('*').eq('document_id',id).gte('seen_at',new Date(Date.now()-65000).toISOString());if(!stopped)setPeers((presence.data ?? []).filter(p=>p.user_id!==account).map(p=>({id:p.user_id,name:p.name,color:p.color,pos:p.cursor_pos})));
   void qc.invalidateQueries({queryKey:['pageComments',id]});
  }catch(error){console.error('Page sync failed',error);if(!stopped && navigator.onLine)toast.error('Live sync paused. Your edits remain on this device.',{id:'page-sync'});}finally{fetching=false;if(again){again=false;void sync();}}};
  const update=(bytes:Uint8Array,origin:unknown)=>{try{localStorage.setItem(key,encodeUpdate(Y.encodeStateAsUpdate(ydoc)));if(offlineAccount()===account){const doc=cachedDocuments()[id];if(doc)cacheDocuments([{...doc,content:editor.getJSON(),plain_text:editor.getText(),updated_at:new Date().toISOString()}]);}if(origin!=='remote' && session.role!=='viewer'){const entries=queued();entries[crypto.randomUUID()]=encodeUpdate(bytes);localStorage.setItem(queueKey,JSON.stringify(entries));clearTimeout(timer);timer=setTimeout(()=>void sync(),240);}}catch{toast.error('Device storage is full. Keep this page open.');}};
  ydoc.on('update',update);
  const presence=async()=>{if(stopped || !navigator.onLine)return;await supabase.from('page_presence').upsert({document_id:id,user_id:account,name:settings.username||'Someone',color:settings.collab_color,cursor_pos:editor.state.selection.from,seen_at:new Date().toISOString()});};
  let cursorTimer:ReturnType<typeof setTimeout>|undefined;const onSelect=()=>{clearTimeout(cursorTimer);cursorTimer=setTimeout(()=>void presence(),300);};editor.on('selectionUpdate',onSelect);
  const channel=supabase.channel(`workspace:${id}`,{config:{private:true}}).on('broadcast',{event:'changed'},()=>void sync()).subscribe(status=>{if(status==='SUBSCRIBED'){void sync();void presence();}});
  const interval=setInterval(()=>{void presence();void sync();},30000);const online=()=>void sync();window.addEventListener('online',online);void sync();void presence();
  return()=>{void sync();stopped=true;clearTimeout(timer);clearTimeout(cursorTimer);clearInterval(interval);ydoc.off('update',update);editor.off('selectionUpdate',onSelect);window.removeEventListener('online',online);void supabase.removeChannel(channel);void supabase.from('page_presence').delete().eq('document_id',id).eq('user_id',account);};
 },[id,session,editor,settings.username,settings.collab_color,qc]);
 return peers;
}
