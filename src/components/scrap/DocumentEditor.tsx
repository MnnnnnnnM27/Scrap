import { BookTools, BookReader } from "./BookTools";
import { bookMetadata } from "@/lib/books";
import type { SavePatch } from "@/lib/offline-store";
import type { BookMetadata } from "@/lib/scrap-types";
import { printDocument } from "@/lib/print-doc";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { EditorContent, useEditor } from "@tiptap/react";
import { BarChart3, Columns2, Mic, Download, Link2, Sparkles, Table, Trash2, Users, Wand2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SplitPane } from "./SplitPane";
import { activeEditor } from "@/lib/active-editor";
import { readShortcuts } from "@/lib/shortcuts";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/use-auth";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AskPill } from "@/components/scrap/AskPill";
import { SlashMenu, type SlashState, type StartTask, type TaskKind } from "@/components/scrap/SlashMenu";
import { applyDocTool } from "@/lib/doc-actions";
import { Printer } from "lucide-react";
import { Toolbar } from "@/components/scrap/Toolbar";
import { TopBar } from "@/components/scrap/TopBar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { completeText, inferPageContext, researchContext } from "@/lib/ai.functions";
import { contextPrompt, readGeminiContext, writeGeminiContext } from "@/lib/gemini-context";
import {
  getDocument,
  getOrCreateShareLink,
  revokeShareLinks,
  syncOfflineSaves,
  stageDocumentSave,
  trashDocument,
} from "@/lib/documents";
import { buildExtensions } from "@/lib/editor-extensions";
import { exportDocx, exportMarkdown, exportMnml, exportPdf, exportPng } from "@/lib/export";
import { DropdownMenuLabel } from "@/components/ui/dropdown-menu";
import { useSettings } from "@/lib/settings";
import { CANVAS_WIDTHS, type DocKind, type ScrapDocument } from "@/lib/scrap-types";
import { cn } from "@/lib/utils";
import type { Json } from "@/integrations/supabase/types";
import { DynamicToolbar } from "./DynamicToolbar";
import { CollaborationPanel } from "./CollaborationPanel";
import { PageAppearance } from "./PageAppearance";
import { matchSlashCommand } from "@/lib/slash-trigger";
import { useToolbarMode } from "@/lib/toolbar-mode";
import { preparePage, type PageSession } from "@/lib/collaborative-page";
import { usePageSync } from "@/lib/use-page-sync";
import { createSubpage } from "@/lib/workspace";
import { pageAncestors } from "@/lib/workspace-tree";
import { listDocuments } from "@/lib/documents";

export function DocumentEditorScreen({ id, kind }: { id: string; kind: DocKind }) {
  const { data, isLoading, error } = useQuery({
    queryKey: ["document", id],
    queryFn: () => getDocument(id),
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  if (isLoading) return <div className="p-24 text-center text-sm text-muted-foreground">Loading…</div>;
  if (error || !data || data.deleted_at)
    return <div className="p-24 text-center text-sm text-muted-foreground">This document isn't available.</div>;
  return <Editor key={data.id} doc={data} kind={kind} />;
}

function Editor({ doc, kind }: { doc: ScrapDocument; kind: DocKind }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { settings } = useSettings();
  const [title, setTitle] = useState(doc.title);
  const [book, setBook] = useState<BookMetadata | null>(() => doc.book ? bookMetadata(doc.book) : null);
  const [reading, setReading] = useState(false);
  const [bookHtml, setBookHtml] = useState("");
  const titleRef = useRef(title);
  titleRef.current = title;
  const [askOpen, setAskOpen] = useState(false);
  const ctxRef = useRef("");
  useEffect(() => {
    const load = () => { ctxRef.current = contextPrompt(readGeminiContext(doc.id)); };
    load();
    window.addEventListener("scrap:gemini-context", load);
    return () => window.removeEventListener("scrap:gemini-context", load);
  }, [doc.id]);
  const research = useServerFn(researchContext);
  const inferContext = useServerFn(inferPageContext);
  const [split, setSplit] = useState(false);
  useEffect(() => { const toggle = () => setSplit(value => !value); window.addEventListener("scrap:split", toggle); return () => window.removeEventListener("scrap:split", toggle); }, []);
  const [collaborationOpen, setCollaborationOpen] = useState(false);
  const [pageSession, setPageSession] = useState<PageSession>();
  const [sessionError, setSessionError] = useState("");
  const toolbarMode = useToolbarMode();
  const { user } = useAuth();
  const { data: workspaceDocs = [] } = useQuery({ queryKey: ["documents"], queryFn: () => listDocuments(false), enabled: kind === "page" });
  useEffect(() => {
    if (kind !== "page") return;
    let active = true;
    void preparePage(doc).then(session => { if (active) setPageSession(session); }).catch((error: unknown) => { if (active) setSessionError(error instanceof Error ? error.message : "Couldn't open this page"); });
    return () => { active = false; };
  }, [doc, kind]);
  const [slash, setSlash] = useState<SlashState | null>(null);
  const slashKeyRef = useRef<((e: KeyboardEvent) => boolean) | null>(null);
  const [ghost, setGhost] = useState("");
  const [tasks, setTasks] = useState<{ id: string; label: string; kind: TaskKind; done?: boolean }[]>([]);
  const [openTask, setOpenTask] = useState<string | null>(null);
  const editorRef = useRef<ReturnType<typeof useEditor>>(null);
  const startTask: StartTask = (label, job, taskKind = "ai") => {
    const e = editorRef.current;
    if (!e) return;
    const id = crypto.randomUUID();
    let pos = e.state.selection.from;
    const onTr = ({ transaction }: { transaction: { mapping: { map: (p: number) => number } } }) => { pos = transaction.mapping.map(pos); };
    e.on("transaction", onTr);
    setTasks((t) => [...t, { id, label, kind: taskKind }]);
    job()
      .then((r) => {
        const at = Math.min(pos, e.state.doc.content.size);
        if (r.html) e.chain().insertContentAt(at, r.html).run();
        else if (r.image) e.chain().insertContentAt(at, { type: "image", attrs: r.image }).run();
      })
      .catch((err: unknown) => toast.error(err instanceof Error ? err.message : "Gemini couldn't make that."))
      .finally(() => {
        e.off("transaction", onTr);
        setTasks((t) => t.map((x) => (x.id === id ? { ...x, done: true } : x)));
        setTimeout(() => setTasks((t) => t.filter((x) => x.id !== id)), 350);
      });
  };
  const [zen, setZen] = useState(false);
  useEffect(() => { const t = () => setZen(v => { toast(v ? "Zen focus off" : "Zen focus on", { duration: 1200 }); return !v; }); window.addEventListener("scrap:zen", t); return () => window.removeEventListener("scrap:zen", t); }, []);
  const canvasRef = useRef<HTMLDivElement>(null);
  const pending = useRef<SavePatch>({});
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const aiTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const ghostRef = useRef("");
  ghostRef.current = ghost;
  const suggestRef = useRef(settings.ghost_autocomplete);
  suggestRef.current = settings.ghost_autocomplete;
  const complete = useServerFn(completeText);

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    const patch = pending.current;
    pending.current = {};
    if (!Object.keys(patch).length) return;
    void syncOfflineSaves()
      .then(() => queryClient.invalidateQueries({ queryKey: ["documents"] }))
      .catch(() => toast.error("Couldn't save — check your connection."));
  }, [doc.id, queryClient]);

  const queue = useCallback(
    (patch: typeof pending.current) => {
      try { stageDocumentSave(doc.id, patch); } catch { toast.error("Device storage is full — keep this page open until it syncs."); }
      pending.current = { ...pending.current, ...patch };
      clearTimeout(timer.current);
      timer.current = setTimeout(flush, 700);
    },
    [flush],
  );

  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  const track = (e: NonNullable<ReturnType<typeof useEditor>>) => {
    const { $from, empty } = e.state.selection;
    if (settingsRef.current.typeliner && e.isFocused) {
      requestAnimationFrame(() => {
        const c = e.view.coordsAtPos(e.state.selection.from);
        const scroller = canvasRef.current?.closest(".primary-document");
        const scrollsLocally = scroller && getComputedStyle(scroller).overflowY === "auto";
        const bounds = scrollsLocally ? scroller.getBoundingClientRect() : null;
        const d = c.top - (bounds ? bounds.top + bounds.height / 2 : window.innerHeight / 2);
        if (Math.abs(d) > 4) (scrollsLocally ? scroller : window).scrollBy({ top: d, behavior: "auto" });
      });
    }
    if (!settingsRef.current.slash_commands || !empty) return setSlash(null);
    const before = $from.parent.textBetween(0, $from.parentOffset, undefined, "\ufffc");
    const trigger = readShortcuts().slashTrigger;
    const match = matchSlashCommand(before, trigger);
    if (!match) return setSlash(null);
    const c = e.view.coordsAtPos($from.pos);
    setSlash({ query: match.query, from: $from.pos - match.length, to: $from.pos, top: c.top, left: c.left });
  };

  const editor = useEditor({
    extensions: buildExtensions(kind, true, kind === "page" && !!pageSession, pageSession?.ydoc),
    ...(kind === "page" && pageSession ? {} : { content: doc.content as object }),
    editable: kind !== "page" || !!pageSession && pageSession.role !== "viewer",
    immediatelyRender: false,
    editorProps: {
      attributes: { class: "outline-none" },
      handleKeyDown: (view, event) => {
        if (slashKeyRef.current?.(event)) {
          event.preventDefault();
          return true;
        }
        if (event.key === "Tab" && ghostRef.current) {
          event.preventDefault();
          view.dispatch(view.state.tr.insertText(ghostRef.current));
          setGhost("");
          return true;
        }
        if (event.key === "Escape") setGhost("");
        return false;
      },
    },
    onSelectionUpdate: ({ editor: e }) => track(e),
    onFocus: ({ editor: e }) => { activeEditor.current = e; },
    onUpdate: ({ editor: e }) => {
      if (kind !== "page" || !pageSession) queue({ content: e.getJSON() as NonNullable<Json>, plain_text: e.getText() });
      track(e);
      const text = e.getText();
      setGhost("");
      clearTimeout(aiTimer.current);
      if (!suggestRef.current) return;
      const { from, to } = e.state.selection;
      if (from !== to || from !== e.state.doc.content.size - 1) return; // only at end of doc
      const before = text;
      aiTimer.current = setTimeout(async () => {
        try {
          const res = await complete({ data: { before: before.slice(-4000), kind, ...(ctxRef.current ? { context: ctxRef.current } : {}) } });
          if (suggestRef.current && e.getText() === before && res.suggestion) {
            setGhost((before.endsWith(" ") || res.suggestion.startsWith(" ") ? "" : " ") + res.suggestion);
          }
        } catch {
          /* autocomplete is best-effort */
        }
      }, ctxRef.current ? 450 : 600);
    },
  }, [kind, pageSession]);

  editorRef.current = editor;
  const livePeers = usePageSync(doc.id, pageSession, editor);
  const canWrite = kind === "note" || pageSession?.role === "owner" || pageSession?.role === "editor";
  useEffect(() => () => { if (activeEditor.current === editor) activeEditor.current = null; }, [editor]);

  // spellcheck lives on the editable element itself
  useEffect(() => {
    if (!editor) return;
    editor.view.dom.setAttribute("spellcheck", String(settings.spellcheck));
    editor.view.dom.setAttribute("autocorrect", settings.spellcheck ? "on" : "off");
  }, [editor, settings.spellcheck]);

  const caretFor = (p: { id: string; name: string; color: string; pos: number }) => {
    if (!editor || !canvasRef.current) return null;
    try {
      const c = editor.view.coordsAtPos(Math.min(p.pos, editor.state.doc.content.size - 1));
      const r = canvasRef.current.getBoundingClientRect();
      return { top: c.top - r.top, left: c.left - r.left, height: c.bottom - c.top };
    } catch {
      return null;
    }
  };
  useEffect(() => {
    const h = (ev: KeyboardEvent) => {
      if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === "p" && editorRef.current) {
        ev.preventDefault();
        printDocument(titleRef.current, editorRef.current.getHTML());
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);
  useEffect(() => () => { clearTimeout(aiTimer.current); flush(); }, [flush]);
  useEffect(() => {
    const h = () => flush();
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [flush]);

  const current = (): ScrapDocument => ({
    ...doc,
    title,
    book,
    content: (editor?.getJSON() ?? doc.content) as ScrapDocument["content"],
  });

  const share = async () => {
    try {
      const token = await getOrCreateShareLink(doc.id);
      const url = `${window.location.origin}/s/${token}`;
      await navigator.clipboard.writeText(url).catch(() => {});
      toast.success("View-only link copied", { description: url });
    } catch {
      toast.error("Couldn't create a link.");
    }
  };

  const moveToTrash = async () => {
    if (settings.confirm_trash && !window.confirm("Move this to Trash?")) return;
    clearTimeout(timer.current);
    pending.current = {};
    try {
      await trashDocument(doc.id);
      toast.success("Moved to Trash");
      void navigate({ to: "/" });
    } catch {
      toast.error("Couldn't move that to Trash.");
    }
  };

  const addSubpage = async () => {
    try {
      const child = await createSubpage(current());
      editor?.chain().focus().insertContent({ type: "pageLink", attrs: { pageId: child.id, title: child.title } }).run();
      await queryClient.invalidateQueries({ queryKey: ["documents"] });
      toast.success("Sub-page added");
    } catch { toast.error("Couldn't add a sub-page."); }
  };

  const menu = (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" aria-label="Share and export" className="flex h-9 w-9 items-center justify-center rounded-full text-brand hover:bg-brand-soft">
            <Download className="h-[18px] w-[18px]" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuLabel className="text-xs text-muted-foreground">Sharing</DropdownMenuLabel>
          <DropdownMenuItem onClick={share}><Link2 className="mr-2 h-4 w-4" />Copy view-only link</DropdownMenuItem>
          <DropdownMenuItem onClick={() => revokeShareLinks(doc.id).then(() => toast.success("Links turned off"))}>
            <X className="mr-2 h-4 w-4" />Turn off shared links
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuLabel className="text-xs text-muted-foreground">Files</DropdownMenuLabel>
          <DropdownMenuItem onClick={() => exportMarkdown(current())}>Markdown (.md)</DropdownMenuItem>
          <DropdownMenuItem onClick={() => exportMnml(current())}>Minimal Notes (.mnml)</DropdownMenuItem>
          <DropdownMenuItem onClick={() => void exportDocx(current())}>Word (.docx)</DropdownMenuItem>
          <DropdownMenuItem onClick={() => canvasRef.current && void exportPng(current(), canvasRef.current)}>Image (.png)</DropdownMenuItem>
          <DropdownMenuItem onClick={() => canvasRef.current && void exportPdf(current(), canvasRef.current)}>PDF (.pdf)</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuLabel className="text-xs text-muted-foreground">Actions</DropdownMenuLabel>
          <DropdownMenuItem onClick={() => editor && printDocument(title, editor.getHTML())}><Printer className="mr-2 h-4 w-4" />Print</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <button
        type="button"
        aria-label="Move to Trash"
        title="Move to Trash"
        onClick={() => void moveToTrash()}
        className="flex h-9 w-9 items-center justify-center rounded-full text-brand hover:bg-brand-soft"
      >
        <Trash2 className="h-[18px] w-[18px]" />
      </button>
    </>
  );

  const widthClass =
    CANVAS_WIDTHS.find((w) => w.key === settings.canvas_width)?.className ?? "max-w-3xl";

  return (
    <div className={cn("min-h-screen", split && "split-layout")}>
      <div className="no-print"><TopBar kind={kind} onAskGemini={() => setAskOpen((o) => !o)} left={menu} tools={<>{kind === "page" && <Button variant="ghost" size="icon" aria-label="Collaborate" title="Collaborate" onClick={() => setCollaborationOpen(true)}><Users /></Button>}<Button variant="ghost" size="icon" aria-label="Dictate" title="Dictate" disabled={!canWrite} onClick={() => window.dispatchEvent(new Event("scrap:voice"))}><Mic /></Button><Button variant="ghost" size="icon" aria-label="Split view" title="Split view" aria-pressed={split} onClick={() => setSplit(value => !value)}><Columns2 /></Button></>} /></div>
      {editor && !reading && toolbarMode === "docked" && <div className="no-print"><Toolbar editor={editor} kind={kind} /></div>}
      {editor && !reading && toolbarMode === "dynamic" && <DynamicToolbar editor={editor} kind={kind} zen={zen} onAsk={() => setAskOpen(true)} slashMenu={slash ? <SlashMenu embedded editor={editor} kind={kind} state={slash} keyRef={slashKeyRef} onClose={() => setSlash(null)} onAsk={() => { setSlash(null); setAskOpen(true); }} startTask={startTask} onPage={() => void addSubpage()} /> : undefined} />}
      <main
        className={cn(
          "primary-document px-4 pt-32 sm:px-10 sm:pt-24", settings.typeliner ? "pb-[50vh]" : "pb-32",
          toolbarMode === "dynamic" && slash ? "pr-16 sm:pr-[308px]" : toolbarMode === "dynamic" || settings.toolbar_side === "right" ? "pr-16 sm:pr-24" : "pl-16 sm:pl-24",
        )}
      >
        <div ref={canvasRef} data-doc-font={settings.font} className={cn("canvas-surface relative mx-auto min-h-[70vh] overflow-hidden rounded-3xl px-6 py-10 sm:px-12", widthClass)}>
          {sessionError && <p className="mb-4 rounded-xl bg-muted p-3 text-sm text-muted-foreground">{sessionError}</p>}
          {kind === "page" && pageAncestors(doc, workspaceDocs).length > 0 && <nav aria-label="Breadcrumbs" className="no-print mb-5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">{pageAncestors(doc, workspaceDocs).map(ancestor => <Link key={ancestor.id} to="/page/$id" params={{ id: ancestor.id }} className="hover:text-foreground">{ancestor.icon} {ancestor.title || "Untitled"}</Link>)}</nav>}
          {kind === "page" && <PageAppearance id={doc.id} icon={doc.icon ?? ""} cover={doc.cover ?? ""} owner={user?.id === doc.user_id} />}
          {book && editor && <BookTools editor={editor} book={book} reading={reading} onReading={value=>{setBookHtml(editor.getHTML());setReading(value);setSlash(null);setGhost("");}} words={editor.getText().trim().split(/\s+/).filter(Boolean).length} canWrite={canWrite} onChange={value=>{if(!canWrite)return;setBook(value);queue({book:value});}} />}
          {reading && book ? <BookReader title={title} book={book} html={bookHtml} /> : <>
          <input
            value={title}
            readOnly={!canWrite}
            onChange={(e) => {
              setTitle(e.target.value);
              queue({ title: e.target.value });
            }}
            placeholder="Untitled"
            className="mb-6 w-full bg-transparent font-[family-name:var(--font-doc)] text-3xl font-semibold tracking-tight outline-none placeholder:text-muted-foreground/60"
          />
          <div className={cn("scrap-editor", zen && "zen")} spellCheck={settings.spellcheck}>
            <EditorContent editor={editor} />
          </div>
          {settings.show_cursors &&
            livePeers.map((p) => {
              const c = caretFor(p);
              if (!c) return null;
              return (
                <div key={p.id} className="collab-caret no-print" style={{ top: c.top, left: c.left, height: c.height, background: p.color }}>
                  {settings.show_names && <span style={{ background: p.color }}>{p.name}</span>}
                </div>
              );
            })}
          {ghost && (
            <p className="mt-3 text-sm text-muted-foreground">
              <span className="opacity-60">{ghost}</span>
              <span className="ml-2 rounded border border-border px-1.5 py-0.5 text-[11px]">Tab</span>
            </p>
          )}
          </>}
        </div>
      </main>
      {split && <SplitPane primaryId={doc.id} onClose={() => setSplit(false)} />}

      {editor && slash && toolbarMode === "docked" && (
        <SlashMenu
          editor={editor}
          kind={kind}
          state={slash}
          keyRef={slashKeyRef}
          onClose={() => setSlash(null)}
          onAsk={() => { setSlash(null); setAskOpen(true); }}
          startTask={startTask}
          onPage={() => void addSubpage()}
        />
      )}

      {tasks.length > 0 && (
        <div className="no-print fixed top-16 right-4 z-40 flex flex-row-reverse items-start gap-2">
          {tasks.map((t) => {
            const Icon = TASK_ICONS[t.kind];
            const expanded = openTask === t.id;
            return (
              <button
                key={t.id}
                type="button"
                title={t.label}
                onClick={() => setOpenTask(expanded ? null : t.id)}
                className={cn(
                  "relative flex h-9 items-center gap-2 overflow-hidden rounded-full border border-border bg-card text-brand shadow-lift transition-all duration-300",
                  expanded ? "px-3.5" : "w-9 justify-center",
                  t.done ? "animate-bubble-pop" : "animate-pill-in",
                )}
              >
                <Icon className="h-4 w-4 shrink-0 animate-pulse" />
                {expanded && <span className="text-[12px] whitespace-nowrap text-foreground">{t.label}</span>}
              </button>
            );
          })}
        </div>
      )}

      {kind === "page" && <CollaborationPanel doc={doc} open={collaborationOpen} onOpenChange={setCollaborationOpen} canWrite={canWrite} />}
      {askOpen && (
        <AskPill
          kind={kind}
          onClose={() => setAskOpen(false)}
          getBody={() => ({ documentTitle: title, documentText: editor?.getText() ?? "", geminiContext: ctxRef.current })}
          onContextQuery={async () => {
            const res = await inferContext({ data: { title, text: editor?.getText().slice(-12000) ?? "" } });
            if (res.error) throw new Error(res.error);
            writeGeminiContext(doc.id, { topics: res.topics, brief: res.brief });
            return `Topics: ${res.topics}\n\n${res.brief}`;
          }}
          onContext={async (topics) => {
            if (!topics || /^(off|clear|none)$/i.test(topics)) { writeGeminiContext(doc.id, null); return "Context cleared."; }
            const res = await research({ data: { topics, title, text: editor?.getText().slice(-8000) ?? "" } });
            if (res.error) throw new Error(res.error);
            writeGeminiContext(doc.id, { topics, brief: res.brief });
            return `Context set: ${topics}.\n\n${res.brief}`;
          }}
          onTool={(name, input) => (editor ? applyDocTool(editor, name, input) : "no editor")}
        />
      )}
    </div>
  );
}

const TASK_ICONS: Record<TaskKind, typeof Sparkles> = {
  ai: Sparkles,
  aitable: Table,
  chart: BarChart3,
  aiimage: Wand2,
};
