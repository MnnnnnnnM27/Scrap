import { supabase } from '@/integrations/supabase/client';
import type { ScrapDocument } from './scrap-types';
export async function createSubpage(parent: ScrapDocument) {
 const {data,error}=await supabase.from('documents').insert({user_id:parent.user_id,kind:'page',parent_id:parent.id,title:'Untitled page',content:{type:'doc',content:[{type:'paragraph'}]}}).select('*').single();if(error)throw error;return data as ScrapDocument;
}
export async function updatePageDetails(id:string,patch:{parent_id?:string|null;icon?:string;cover?:string}){const {data,error}=await supabase.from('documents').update(patch).eq('id',id).select('id').single();if(error || !data)throw error ?? new Error('Page not updated');}
export async function invitePage(id:string,role:'editor'|'viewer') {const {data,error}=await supabase.from('page_invites').insert({document_id:id,role}).select('token').single();if(error)throw error;return `${window.location.origin}/join/${data.token}`;}
export async function pageMembers(id:string){const {data,error}=await supabase.from('document_collaborators').select('*').eq('document_id',id);if(error)throw error;return data ?? [];}
export async function setMemberRole(id:string,userId:string,role:'editor'|'viewer'){const {error}=await supabase.from('document_collaborators').update({role}).eq('document_id',id).eq('user_id',userId);if(error)throw error;}
export async function removeMember(id:string,userId:string){const {error}=await supabase.from('document_collaborators').delete().eq('document_id',id).eq('user_id',userId);if(error)throw error;}
export async function revokeInvites(id:string){const {error}=await supabase.from('page_invites').delete().eq('document_id',id);if(error)throw error;const {error:legacy}=await supabase.from('documents').update({collab_token:null}).eq('id',id);if(legacy)throw legacy;}
export async function pageComments(id:string){const {data,error}=await supabase.from('page_comments').select('*').eq('document_id',id).order('created_at');if(error)throw error;return data ?? [];}
export async function addComment(id:string,body:string,quote='',parentId?:string){const {data:auth}=await supabase.auth.getUser();if(!auth.user)throw new Error('Not signed in');const {error}=await supabase.from('page_comments').insert({document_id:id,user_id:auth.user.id,body:body.trim(),quote,...(parentId?{parent_id:parentId}:{})});if(error)throw error;}
export async function resolveComment(id:string,resolved:boolean){const {error}=await supabase.from('page_comments').update({resolved}).eq('id',id);if(error)throw error;}
