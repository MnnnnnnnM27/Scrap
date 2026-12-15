import { Link } from '@tanstack/react-router';
import { BookOpen, ChevronRight, Menu, Settings, Trash2, FileText, Folder, Plus, Sparkles, Users, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/use-auth';
import type { ScrapDocument, ScrapFolder } from '@/lib/scrap-types';
import { cn } from '@/lib/utils';

export type WorkspaceSection = 'pages' | 'books' | 'shared';

const FOLDER_STATE_KEY = 'scrap-sidebar-folder-open-state';

function readFolderOpenState(): Record<string, boolean> {
  try {
    const value = localStorage.getItem(FOLDER_STATE_KEY);
    return value ? JSON.parse(value) as Record<string, boolean> : {};
  } catch {
    return {};
  }
}

function writeFolderOpenState(state: Record<string, boolean>) {
  try {
    localStorage.setItem(FOLDER_STATE_KEY, JSON.stringify(state));
  } catch {
    // Keep folder navigation usable when storage is unavailable.
  }
}

export function WorkspaceSidebar({ documents, folders = [], active = 'pages', collapsed = false, onToggleCollapse, onCreate }: { documents: ScrapDocument[]; folders?: ScrapFolder[]; active?: WorkspaceSection; collapsed?: boolean; onToggleCollapse?: () => void; onCreate?: (kind: 'note' | 'page' | 'book') => void }) {
  const [open,setOpen] = useState(false);
  const [folderOpenState, setFolderOpenState] = useState<Record<string, boolean>>(() => readFolderOpenState());
  const setFolderOpen = (id: string, isOpen: boolean) => {
    setFolderOpenState(previous => {
      const next = { ...previous, [id]: isOpen };
      writeFolderOpenState(next);
      return next;
    });
  };
  const isCollapsed = collapsed && !open;
  const { user } = useAuth();
  const ownPages = documents.filter(d => d.kind === 'page' && d.user_id === user?.id && !d.parent_id);
  const shared = documents.filter(d => d.kind === 'page' && d.user_id !== user?.id);
  const books = ownPages.filter(d => !!d.book);
  const item = (section: WorkspaceSection, label: string, icon: React.ReactNode, count?: number) => (
    <Link onClick={()=>setOpen(false)} to="/" search={{ view: section }} title={isCollapsed ? label : undefined} aria-current={active === section ? 'page' : undefined} className={cn('flex min-h-10 items-center rounded-xl text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground', isCollapsed ? 'justify-center px-0' : 'gap-3 px-3', active === section && 'bg-accent font-medium text-foreground')}>
      {icon}{!isCollapsed && <><span className="flex-1">{label}</span>{count !== undefined && <span className="text-xs">{count}</span>}</>}
    </Link>
  );
  const tree = (doc: ScrapDocument, trail: string[] = []): React.ReactNode => {
    if(trail.includes(doc.id)) return null;
    const children=documents.filter(child=>child.parent_id===doc.id);
    const link=<Link to="/page/$id" params={{id:doc.id}} onClick={()=>setOpen(false)} className="flex min-h-9 min-w-0 flex-1 items-center gap-2 rounded-lg px-2 text-[13px] text-muted-foreground hover:bg-accent hover:text-foreground"><span className="w-4 shrink-0 text-center">{doc.icon || (doc.book ? <BookOpen className="h-3.5 w-3.5"/> : <FileText className="h-3.5 w-3.5"/>)}</span><span className="truncate">{doc.title || 'Untitled'}</span></Link>;
    return children.length ? <div key={doc.id}><details className="group/page"><summary className="flex list-none items-center"><ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform group-open/page:rotate-90"/>{link}</summary><div className="ml-3 border-l border-border pl-2">{children.map(child=>tree(child,[...trail,doc.id]))}</div></details></div> : <div key={doc.id} className="pl-3.5">{link}</div>;
  };
  const content=<>

    <div className={cn("mb-6 flex h-11 items-center", isCollapsed ? "justify-center" : "justify-between px-2")}>
      <Button variant="ghost" aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"} title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"} onClick={()=>{onToggleCollapse?.();setOpen(false);}} className={cn("h-10 text-brand hover:bg-accent",isCollapsed ? "w-10 justify-center px-0" : "min-w-0 flex-1 justify-start gap-3 px-1")}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.span key={isCollapsed ? "sidebar-expand" : "sidebar-collapse"} initial={{opacity:0,scale:.78,rotate:-7}} animate={{opacity:1,scale:1,rotate:0}} exit={{opacity:0,scale:.82,rotate:7}} transition={{type:"spring",stiffness:440,damping:27,mass:.62}} className="flex h-7 w-7 shrink-0 items-center justify-center">
            {isCollapsed ? <PanelLeftOpen className="h-[18px] w-[18px]"/> : <PanelLeftClose className="h-[18px] w-[18px]"/>}
          </motion.span>
        </AnimatePresence>
        {!isCollapsed && <span className="font-semibold tracking-normal text-foreground">Scrap</span>}
      </Button>
    </div>
    <nav className="space-y-1">
      {item('books', 'Books', <BookOpen className="h-4 w-4" />, books.length)}
      {item('shared', 'Shared with me', <Users className="h-4 w-4" />, shared.length)}
      <Link onClick={()=>setOpen(false)} to="/research" title={isCollapsed ? "Research" : undefined} className={cn("flex min-h-10 items-center rounded-xl text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",isCollapsed ? "justify-center px-0" : "gap-3 px-3")}><Sparkles className="h-4 w-4"/>{!isCollapsed && "Research"}</Link>
    </nav>
    {!isCollapsed && <>
      <div className="mt-7 flex items-center justify-between px-3">
        <p className="text-xs font-medium text-muted-foreground">Private pages</p>
        {onCreate && <Button variant="ghost" size="icon" aria-label="New page" onClick={() => onCreate('page')} className="h-7 w-7"><Plus className="h-4 w-4" /></Button>}
      </div>
      <div className="mt-2 min-h-0 flex-1 overflow-y-auto">
        <div className="mt-2 space-y-1 pl-2">
          {folders.map(folder => {
            const folderPages = ownPages.filter(doc => doc.folder_id === folder.id);
            return (
              <details key={folder.id} className="group/folder" open={folderOpenState[folder.id] ?? true} onToggle={event => setFolderOpen(folder.id, event.currentTarget.open)}>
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
              <details className="group/folder" open={folderOpenState.__unfiled__ ?? true} onToggle={event => setFolderOpen('__unfiled__', event.currentTarget.open)}>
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
      </div>
      {onCreate && <Button variant="ghost" className="mt-3 justify-start text-muted-foreground" onClick={()=>{onCreate('book');setOpen(false);}}><BookOpen className="h-4 w-4"/>New Book</Button>}
    </>}
    <footer className={cn("mt-4 flex shrink-0 border-t border-border pt-3",isCollapsed ? "flex-col items-center gap-2" : "items-center justify-between")}>
      <Button variant="ghost" title="Settings" aria-label="Settings" className={cn("text-muted-foreground",isCollapsed && "h-10 w-10 justify-center px-0")} onClick={()=>{setOpen(false);window.dispatchEvent(new Event('scrap:settings'));}}><Settings className="h-4 w-4"/>{!isCollapsed && "Settings"}</Button>
      <Link to="/trash" aria-label="Trash" title="Trash" onClick={()=>setOpen(false)} className={cn("rounded-lg p-2 text-muted-foreground hover:bg-accent",isCollapsed && "h-10 w-10 flex items-center justify-center")}><Trash2 className="h-4 w-4"/>{!isCollapsed && <span className="sr-only">Trash</span>}</Link>
    </footer>
  </>;
  return <><aside className={cn("glass workspace-sidebar fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-border px-2 py-4 transition-[width] duration-200 md:flex", collapsed ? "w-16" : "w-64")} aria-label="Workspace">{content}</aside>
    <Button variant="ghost" size="icon" aria-label="Open workspace" onClick={()=>setOpen(true)} className="glass fixed top-5 left-5 z-40 h-11 w-11 rounded-full md:hidden"><Menu/></Button>
    <Sheet open={open} onOpenChange={setOpen}><SheetContent side="left" className="flex w-[min(320px,90vw)] flex-col px-3 pb-4"><SheetHeader><SheetTitle className="sr-only">Workspace</SheetTitle></SheetHeader>{content}</SheetContent></Sheet>
  </>;
}
