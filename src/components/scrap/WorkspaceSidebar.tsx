import { Link } from '@tanstack/react-router';
import { BookOpen, ChevronRight, Menu, Settings, Trash2, FileText, Folder, Home, Plus, Sparkles, StickyNote, Users } from 'lucide-react';
import { useState } from 'react';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { ScrapMark } from './ScrapLogo';
import { Button } from '@/components/ui/button';
import { useSettings } from '@/lib/settings';
import { useAuth } from '@/lib/use-auth';
import type { ScrapDocument, ScrapFolder } from '@/lib/scrap-types';
import { cn } from '@/lib/utils';

export type WorkspaceSection = 'home' | 'notes' | 'pages' | 'shared';

export function WorkspaceSidebar({ documents, folders = [], active = 'home', onCreate }: { documents: ScrapDocument[]; folders?: ScrapFolder[]; active?: WorkspaceSection; onCreate?: (kind: 'note' | 'page' | 'book') => void }) {
  const [open,setOpen] = useState(false);
  const { settings } = useSettings();
  const { user } = useAuth();
  const ownPages = documents.filter(d => d.kind === 'page' && d.user_id === user?.id && !d.parent_id);
  const shared = documents.filter(d => d.kind === 'page' && d.user_id !== user?.id);
  const notes = documents.filter(d => d.kind === 'note');
  const item = (section: WorkspaceSection, label: string, icon: React.ReactNode, count?: number) => (
    <Link onClick={()=>setOpen(false)} to="/" search={section === 'home' ? {} : { view: section }} aria-current={active === section ? 'page' : undefined} className={cn('flex min-h-10 items-center gap-3 rounded-xl px-3 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground', active === section && 'bg-accent font-medium text-foreground')}>
      {icon}<span className="flex-1">{label}</span>{count !== undefined && <span className="text-xs">{count}</span>}
    </Link>
  );
  const tree = (doc: ScrapDocument, trail: string[] = []): React.ReactNode => {
    if(trail.includes(doc.id)) return null;
    const children=documents.filter(child=>child.parent_id===doc.id);
    const link=<Link to="/page/$id" params={{id:doc.id}} onClick={()=>setOpen(false)} className="flex min-h-9 min-w-0 flex-1 items-center gap-2 rounded-lg px-2 text-[13px] text-muted-foreground hover:bg-accent hover:text-foreground"><span className="w-4 shrink-0 text-center">{doc.icon || (doc.book ? <BookOpen className="h-3.5 w-3.5"/> : <FileText className="h-3.5 w-3.5"/>)}</span><span className="truncate">{doc.title || 'Untitled'}</span></Link>;
    return children.length ? <div key={doc.id}><details className="group/page"><summary className="flex list-none items-center"><ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform group-open/page:rotate-90"/>{link}</summary><div className="ml-3 border-l border-border pl-2">{children.map(child=>tree(child,[...trail,doc.id]))}</div></details></div> : <div key={doc.id} className="pl-3.5">{link}</div>;
  };
  const content=<>

    <Link to="/" aria-label="Scrap home" className="mb-7 flex h-11 items-center gap-3 px-3 text-brand"><ScrapMark className="h-7 w-7" /><span className="font-semibold tracking-normal text-foreground">Scrap</span></Link>
    <nav className="space-y-1">
      {item('home', 'Home', <Home className="h-4 w-4" />)}
      {!settings.pages_only && item('notes', 'Notes', <StickyNote className="h-4 w-4" />, notes.length)}
      {item('pages', 'Pages', <FileText className="h-4 w-4" />, ownPages.length)}
      {item('shared', 'Shared with me', <Users className="h-4 w-4" />, shared.length)}
      <Link onClick={()=>setOpen(false)} to="/research" className="flex min-h-10 items-center gap-3 rounded-xl px-3 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"><Sparkles className="h-4 w-4" />Research</Link>
    </nav>
    <div className="mt-7 flex items-center justify-between px-3">
      <p className="text-xs font-medium text-muted-foreground">Private pages</p>
      {onCreate && <Button variant="ghost" size="icon" aria-label="New page" onClick={() => onCreate('page')} className="h-7 w-7"><Plus className="h-4 w-4" /></Button>}
    </div>
    <div className="mt-2 min-h-0 flex-1 overflow-y-auto">
      <details className="group/pages" open>
        <summary className="flex min-h-9 cursor-pointer list-none items-center gap-2 rounded-lg px-3 text-sm font-medium text-muted-foreground hover:bg-accent/60 hover:text-foreground">
          <ChevronRight className="h-3.5 w-3.5 transition-transform group-open/pages:rotate-90" />
          <FileText className="h-4 w-4" />
          <span className="flex-1">All pages</span>
          <span className="text-xs">{ownPages.length}</span>
        </summary>
        <div className="mt-1 space-y-1 pl-2">
          {folders.map(folder => {
            const folderPages = ownPages.filter(doc => doc.folder_id === folder.id);
            return (
              <details key={folder.id} className="group/folder" open>
                <summary className="flex min-h-9 cursor-pointer list-none items-center gap-2 rounded-lg px-2 text-[13px] text-muted-foreground hover:bg-accent/60 hover:text-foreground">
                  <ChevronRight className="h-3.5 w-3.5 transition-transform group-open/folder:rotate-90" />
                  <Folder className="h-3.5 w-3.5" style={{ color: `var(--folder-${folder.color})`, fill: `color-mix(in oklab, var(--folder-${folder.color}) 20%, transparent)` }} />
                  <span className="flex-1 truncate">{folder.name}</span>
                  <span className="text-xs">{folderPages.length}</span>
                </summary>
                <div className="ml-3 border-l border-border pl-2">{folderPages.map(doc => tree(doc))}</div>
              </details>
            );
          })}
          {(() => {
            const unfiledPages = ownPages.filter(doc => !doc.folder_id || !folders.some(folder => folder.id === doc.folder_id));
            return unfiledPages.length ? (
              <details className="group/folder" open>
                <summary className="flex min-h-9 cursor-pointer list-none items-center gap-2 rounded-lg px-2 text-[13px] text-muted-foreground hover:bg-accent/60 hover:text-foreground">
                  <ChevronRight className="h-3.5 w-3.5 transition-transform group-open/folder:rotate-90" />
                  <Folder className="h-3.5 w-3.5" />
                  <span className="flex-1">Unfiled</span>
                  <span className="text-xs">{unfiledPages.length}</span>
                </summary>
                <div className="ml-3 border-l border-border pl-2">{unfiledPages.map(doc => tree(doc))}</div>
              </details>
            ) : null;
          })()}
        </div>
      </details>
    </div>
    {onCreate && <Button variant="ghost" className="mt-3 justify-start text-muted-foreground" onClick={()=>{onCreate('book');setOpen(false);}}><BookOpen className="h-4 w-4"/>New Book</Button>}
    <footer className="mt-4 flex shrink-0 items-center justify-between border-t border-border pt-3">
      <Button variant="ghost" className="text-muted-foreground" onClick={()=>{setOpen(false);window.dispatchEvent(new Event('scrap:settings'));}}><Settings className="h-4 w-4"/>Settings</Button>
      <Link to="/trash" aria-label="Trash" className="rounded-lg p-2 text-muted-foreground hover:bg-accent"><Trash2 className="h-4 w-4"/></Link>
    </footer>
  </>;
  return <><aside className="glass workspace-sidebar fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-border px-3 py-4 md:flex" aria-label="Workspace">{content}</aside>
    <Button variant="ghost" size="icon" aria-label="Open workspace" onClick={()=>setOpen(true)} className="glass fixed top-5 left-5 z-40 h-11 w-11 rounded-full md:hidden"><Menu/></Button>
    <Sheet open={open} onOpenChange={setOpen}><SheetContent side="left" className="flex w-[min(320px,90vw)] flex-col px-3 pb-4"><SheetHeader><SheetTitle className="sr-only">Workspace</SheetTitle></SheetHeader>{content}</SheetContent></Sheet>
  </>;
}
