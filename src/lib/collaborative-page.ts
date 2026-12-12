import * as Y from 'yjs';
import { getSchema } from '@tiptap/core';
import { prosemirrorJSONToYDoc } from 'y-prosemirror';
import { buildExtensions } from './editor-extensions';
import { supabase } from '@/integrations/supabase/client';
import type { ScrapDocument } from './scrap-types';
export function encodeUpdate(update:Uint8Array){let text='';for(const byte of update)text+=String.fromCharCode(byte);return btoa(text);}
export function decodeUpdate(text:string){return Uint8Array.from(atob(text),c=>c.charCodeAt(0));}
export type PageSession={ydoc:Y.Doc;role:string;account:string;key:string};
export async function preparePage(doc:ScrapDocument):Promise<PageSession>{
 const account = navigator.onLine ? (await supabase.auth.getUser()).data.user?.id : (await supabase.auth.getSession()).data.session?.user.id;
 if(!account)throw new Error('Sign in to open this page');const key=`scrap.y.${account}.${doc.id}`;
 const seed=prosemirrorJSONToYDoc(getSchema(buildExtensions('page',false)),doc.content,'default');let state=localStorage.getItem(key);let role=doc.user_id===account?'owner':'viewer';
 if(navigator.onLine){const roleResult=await supabase.rpc('page_role',{_doc:doc.id});if(roleResult.error || !roleResult.data)throw roleResult.error ?? new Error('Page access removed');role=roleResult.data;const {data,error}=await supabase.rpc('initialize_page_state',{_doc:doc.id,_state:encodeUpdate(Y.encodeStateAsUpdate(seed))});if(error)throw error;state=data || state;}
 const ydoc=new Y.Doc();if(state)Y.applyUpdate(ydoc,decodeUpdate(state));else Y.applyUpdate(ydoc,Y.encodeStateAsUpdate(seed));seed.destroy();
 if(navigator.onLine){const {data,error}=await supabase.from('page_updates').select('id,update_data').eq('document_id',doc.id).order('created_at');if(error)throw error;for(const row of data ?? [])Y.applyUpdate(ydoc,decodeUpdate(row.update_data),'remote');}
 // Merge device-local edits as well as the cloud state after reconnecting.
 const local=localStorage.getItem(key);if(local)Y.applyUpdate(ydoc,decodeUpdate(local),'remote');localStorage.setItem(key,encodeUpdate(Y.encodeStateAsUpdate(ydoc)));return {ydoc,role,account,key};
}
