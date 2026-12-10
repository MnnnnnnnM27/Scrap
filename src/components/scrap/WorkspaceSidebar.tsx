import { Link } from '@tanstack/react-router';
import { FileText, Home, MonitorPlay, Plus, Search, Sparkles, StickyNote, Users } from 'lucide-react';
import { ScrapMark } from './ScrapLogo';
import { Button } from '@/components/ui/button';
import { useSettings } from '@/lib/settings';
import { usePresentationsEnabled } from '@/lib/presentation-settings';
import { useAuth } from '@/lib/use-auth';
import type { ScrapDocument } from '@/lib/scrap-types';
import { cn } from '@/lib/utils';

export type WorkspaceSection = 'home' | 'notes' | 'pages' | 'shared';

export function WorkspaceSidebar({ documents, active = 'home', onCreate }: { documents: ScrapDocument[]; active?: WorkspaceSection; onCreate?: (kind: 'note' | 'page') => void }) {
  const { settings } = useSettings();
  const presentations = usePresentationsEnabled();
  const { user } = useAuth();
  const ownPages = documents.filter(d => d.kind === 'page' && d.user_id === user?.id && !d.parent_id);
  const shared = documents.filter(d => d.kind === 'page' && d.user_id !== user?.id);
  const notes = documents.filter(d => d.kind === 'note');
  const item = (section: WorkspaceSection, label: string, icon: React.ReactNode, count?: number) => (
    <Link to="/" search={section === 'home' ? {} : { view: section }} aria-current={active === section ? 'page' : undefined} className={cn('flex min-h-10 items-center gap-3 rounded-xl px-3 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground', active === section && 'bg-accent font-medium text-foreground')}>
      {icon}<span className="flex-1">{label}</span>{count !== undefined && <span className="text-xs">{count}</span>}
    </Link>
  );
  return <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-border bg-background/80 px-3 py-4 backdrop-blur-xl md:flex" aria-label="Workspace">
    <Link to="/" aria-label="Scrap home" className="mb-7 flex h-11 items-center gap-3 px-3 text-brand"><ScrapMark className="h-7 w-7" /><span className="font-semibold tracking-tight text-foreground">Scrap</span></Link>
    <button type="button" onClick={() => window.dispatchEvent(new Event('scrap:quickfind'))} className="mb-5 flex h-10 items-center gap-3 rounded-xl px-3 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"><Search className="h-4 w-4" /><span className="flex-1 text-left">Quick Find</span><kbd className="text-[11px]">⌘K</kbd></button>
    <nav className="space-y-1">
      {item('home', 'Home', <Home className="h-4 w-4" />)}
      {!settings.pages_only && item('notes', 'Notes', <StickyNote className="h-4 w-4" />, notes.length)}
      {item('pages', 'Pages', <FileText className="h-4 w-4" />, ownPages.length)}
      {item('shared', 'Shared with me', <Users className="h-4 w-4" />, shared.length)}
      <Link to="/research" className="flex min-h-10 items-center gap-3 rounded-xl px-3 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"><Sparkles className="h-4 w-4" />Research</Link>
      {presentations && <Link to="/presentations" className="flex min-h-10 items-center gap-3 rounded-xl px-3 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"><MonitorPlay className="h-4 w-4" />Presentations</Link>}
    </nav>
    <div className="mt-7 flex items-center justify-between px-3">
      <p className="text-xs font-medium text-muted-foreground">Private pages</p>
      {onCreate && <Button variant="ghost" size="icon" aria-label="New page" onClick={() => onCreate('page')} className="h-7 w-7"><Plus className="h-4 w-4" /></Button>}
    </div>
    <div className="mt-2 min-h-0 flex-1 space-y-0.5 overflow-y-auto">
      {ownPages.slice(0, 30).map(doc => <Link key={doc.id} to="/page/$id" params={{ id: doc.id }} className="flex min-h-9 items-center gap-2 truncate rounded-lg px-3 text-[13px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"><span className="w-4 shrink-0 text-center">{doc.icon || <FileText className="h-3.5 w-3.5" />}</span><span className="truncate">{doc.title || 'Untitled'}</span></Link>)}
    </div>
  </aside>;
}
