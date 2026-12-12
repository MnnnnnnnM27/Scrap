import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Copy, MessageCircle, Send, UserMinus, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { addComment, invitePage, pageComments, pageMembers, removeMember, resolveComment, setMemberRole } from '@/lib/workspace';
import { useAuth } from '@/lib/use-auth';
import type { ScrapDocument } from '@/lib/scrap-types';
import { toast } from 'sonner';

export function CollaborationPanel({ doc, open, onOpenChange, canWrite }: { doc: ScrapDocument; open: boolean; onOpenChange: (open: boolean) => void; canWrite: boolean }) {
  const { user } = useAuth();
  const owner = user?.id === doc.user_id;
  const [role, setRole] = useState<'editor' | 'viewer'>('editor');
  const [comment, setComment] = useState('');
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [posting, setPosting] = useState(false);
  const [tab, setTab] = useState<'people' | 'comments'>('people');
  const qc = useQueryClient();
  const members = useQuery({ queryKey: ['pageMembers', doc.id], queryFn: () => pageMembers(doc.id), enabled: open && owner });
  const comments = useQuery({ queryKey: ['pageComments', doc.id], queryFn: () => pageComments(doc.id), enabled: open });
  const invite = async () => {
    try { const url = await invitePage(doc.id, role); await navigator.clipboard.writeText(url); toast.success(`${role === 'editor' ? 'Editing' : 'Viewing'} invite copied`); } catch { toast.error("Couldn't create the invite."); }
  };
  const post = async () => {
    if (!comment.trim() || posting) return;
    setPosting(true);
    try { await addComment(doc.id, comment, '', replyTo ?? undefined); setComment(''); setReplyTo(null); await comments.refetch(); } catch { toast.error("Couldn't add the comment."); } finally { setPosting(false); }
  };
  const commentItem = (item: NonNullable<typeof comments.data>[number], nested = false) => <div key={item.id} className={nested ? 'mt-3 border-l border-border pl-3' : 'rounded-xl border border-border p-3'}>
    <p className={item.resolved ? 'whitespace-pre-wrap text-sm text-muted-foreground' : 'whitespace-pre-wrap text-sm'}>{item.body}</p>
    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground"><span>{item.user_id === user?.id ? 'You' : 'Member'} · {new Date(item.created_at).toLocaleDateString()}</span><div className="flex items-center gap-1"><Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setReplyTo(item.parent_id || item.id)}><MessageCircle className="h-3 w-3" />Reply</Button>{(canWrite || item.user_id === user?.id) && <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => void resolveComment(item.id, !item.resolved).then(() => comments.refetch()).catch(() => toast.error("Couldn't update the comment."))}><Check className="h-3 w-3" />{item.resolved ? 'Reopen' : 'Resolve'}</Button>}</div></div>
    {!nested && comments.data?.filter(reply => reply.parent_id === item.id).map(reply => commentItem(reply, true))}
  </div>;
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="max-w-lg"><DialogHeader><DialogTitle>Share this page</DialogTitle><DialogDescription>Invite people to edit or follow along.</DialogDescription></DialogHeader>
    <div className="flex gap-1 rounded-xl bg-muted p-1"><Button variant="ghost" onClick={() => setTab('people')} className={tab === 'people' ? 'flex-1 bg-card' : 'flex-1'}><Users />People</Button><Button variant="ghost" onClick={() => setTab('comments')} className={tab === 'comments' ? 'flex-1 bg-card' : 'flex-1'}><MessageCircle />Comments {comments.data?.filter(c => !c.resolved).length || ''}</Button></div>
    {tab === 'people' ? <div className="space-y-5">
      {owner ? <><div className="flex gap-2"><Select value={role} onValueChange={v => setRole(v as 'editor' | 'viewer')}><SelectTrigger className="w-32"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="editor">Can edit</SelectItem><SelectItem value="viewer">Can view</SelectItem></SelectContent></Select><Button className="flex-1" onClick={() => void invite()}><Copy />Copy invite</Button></div>
        <div className="space-y-2"><p className="text-xs font-medium text-muted-foreground">People with access</p>{members.data?.map(member => <div key={member.user_id} className="flex items-center gap-3 rounded-xl border border-border p-3"><span className="flex-1 truncate text-sm">{member.user_id === user?.id ? 'You' : `Member ${member.user_id.slice(0, 6)}`}</span><Select value={member.role} onValueChange={v => void setMemberRole(doc.id, member.user_id, v as 'editor' | 'viewer').then(() => { void qc.invalidateQueries({ queryKey: ['pageMembers', doc.id] }); })}><SelectTrigger className="w-28"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="editor">Editor</SelectItem><SelectItem value="viewer">Viewer</SelectItem></SelectContent></Select><Button variant="ghost" size="icon" aria-label="Remove member" onClick={() => void removeMember(doc.id, member.user_id).then(() => members.refetch())}><UserMinus /></Button></div>)}{!members.data?.length && <p className="text-sm text-muted-foreground">Only you have access.</p>}</div></> : <p className="rounded-xl bg-muted p-4 text-sm text-muted-foreground">You have {canWrite ? 'editing' : 'view-only'} access. The page owner manages invitations.</p>}
    </div> : <div className="flex max-h-[55vh] flex-col"><div className="min-h-24 flex-1 space-y-3 overflow-y-auto">{comments.data?.filter(item => !item.parent_id).map(item => commentItem(item))}{!comments.data?.length && <p className="py-10 text-center text-sm text-muted-foreground">Start a conversation about this page.</p>}</div>{replyTo && <div className="mt-3 flex items-center justify-between gap-2 text-xs text-muted-foreground"><span className="truncate">Replying to {comments.data?.find(item => item.id === replyTo)?.body}</span><Button variant="ghost" size="sm" onClick={() => setReplyTo(null)}>Cancel reply</Button></div>}<div className="mt-3 flex gap-2"><textarea aria-label="New comment" value={comment} onChange={e => setComment(e.target.value)} placeholder={replyTo ? 'Reply…' : 'Add a comment…'} rows={2} className="min-w-0 flex-1 resize-none rounded-xl border border-input bg-background p-3 text-sm outline-none" /><Button size="icon" aria-label="Post comment" disabled={posting || !comment.trim()} onClick={() => void post()}><Send /></Button></div></div>}
  </DialogContent></Dialog>;
}
