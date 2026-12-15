import type { Editor } from "@tiptap/react";
import { BookOpen, Bold, ChevronLeft, ChevronRight, ImagePlus, Italic, List, Minimize2, Pencil, Plus, Settings2, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import type { BookMetadata } from "@/lib/scrap-types";
import { paginateBook } from "@/lib/books";

export function BookTools({ editor, book, onChange, title, onTitleChange, reading, onReading, words, canWrite = true }: { canWrite?: boolean; editor: Editor; book: BookMetadata; onChange: (book: BookMetadata) => void; title: string; onTitleChange: (title: string) => void; reading: boolean; onReading: (value: boolean) => void; words: number }) {
  const [open, setOpen] = useState(false);
  const [overviewOpen, setOverviewOpen] = useState(false);
  const [overviewChapter, setOverviewChapter] = useState<string | null>(null);
  const [overviewDraft, setOverviewDraft] = useState("");
  useEffect(() => {
    const showSettings = () => setOpen(true);
    window.addEventListener("scrap:book-settings", showSettings);
    return () => window.removeEventListener("scrap:book-settings", showSettings);
  }, []);
  const [chapters, setChapters] = useState<{ title: string; pos: number }[]>([]);
  useEffect(() => {
    const update = () => {
      const items: typeof chapters = [];
      editor.state.doc.descendants((node, pos) => {
        if (node.type.name === "heading" && node.attrs["level"] === 1) items.push({ title: node.textContent || "Untitled chapter", pos });
      });
      setChapters(items);
    };
    update();
    editor.on("update", update);
    return () => { editor.off("update", update); };
  }, [editor]);
  const cover = async (file: File | undefined, side: "front_cover" | "back_cover") => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return void toast.error("Choose an image.");
    if (file.size > 2 * 1024 * 1024) return void toast.error("Choose a cover under 2 MB.");
    const value = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    onChange({ ...book, [side]: value });
  };
  const addChapter = () => {
    const existing = new Set(chapters.map(chapter => chapter.title));
    let number = chapters.length + 1;
    while (existing.has(`Chapter ${number}`)) number += 1;
    editor.chain().focus().insertContentAt(editor.state.doc.content.size, [
      { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: `Chapter ${number}` }] },
      { type: "paragraph" },
    ]).run();
  };
  const moveChapter = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= chapters.length) return;
    const doc = editor.state.doc;
    const firstIndex = Math.min(index, target);
    const first = chapters[firstIndex];
    const second = chapters[firstIndex + 1];
    if (!first || !second) return;
    const start = first.pos;
    const middle = second.pos;
    const end = chapters[firstIndex + 2]?.pos ?? doc.content.size;
    const earlier = doc.slice(start, middle).content;
    const later = doc.slice(middle, end).content;
    const swapped = later.append(earlier);
    const tr = editor.state.tr.replaceWith(start, end, swapped);
    editor.view.dispatch(tr);
  };
  const editOverview = (chapter: { title: string; pos: number }) => {
    setOverviewChapter(chapter.title);
    setOverviewDraft(book.chapter_overviews[chapter.title] ?? "");
    setOverviewOpen(true);
  };
  const saveOverview = () => {
    if (!overviewChapter) return;
    const chapter_overviews = { ...book.chapter_overviews };
    if (overviewDraft.trim()) chapter_overviews[overviewChapter] = overviewDraft.trim();
    else delete chapter_overviews[overviewChapter];
    onChange({ ...book, chapter_overviews });
    setOverviewOpen(false);
  };
  const renameChapter = (chapter: { title: string; pos: number }) => {
    const next = window.prompt("Rename chapter", chapter.title);
    if (next === null || !next.trim() || next.trim() === chapter.title) return;
    const node = editor.state.doc.nodeAt(chapter.pos);
    if (!node) return;
    editor.chain().focus().insertContentAt({ from: chapter.pos + 1, to: chapter.pos + node.nodeSize - 1 }, next.trim()).run();
    const overview = book.chapter_overviews[chapter.title];
    if (overview) {
      const chapter_overviews: Record<string, string> = { ...book.chapter_overviews };
      chapter_overviews[next.trim()] = overview;
      delete chapter_overviews[chapter.title];
      onChange({ ...book, chapter_overviews });
    }
  };
  return <>
    <div className="no-print mx-auto mb-5 flex max-w-3xl flex-wrap items-center gap-1 border-b border-border pb-3">
      <div className="flex rounded-full bg-muted p-1" role="group" aria-label="Book mode">
        <Button size="sm" variant={reading ? "ghost" : "default"} className="rounded-full" aria-pressed={!reading} onClick={() => onReading(false)}><Pencil />Edit</Button>
        <Button size="sm" variant={reading ? "default" : "ghost"} className="rounded-full" aria-pressed={reading} onClick={() => onReading(true)}><BookOpen />Read</Button>
      </div>
      <DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label="Chapters" title="Chapters"><List /></Button></DropdownMenuTrigger><DropdownMenuContent>
        {chapters.map(c => <DropdownMenuItem key={c.pos} onSelect={() => { onReading(false); editor.chain().focus().setTextSelection(c.pos + 1).scrollIntoView().run(); }}>{c.title}</DropdownMenuItem>)}
        {!reading && canWrite && chapters.map((c) => <DropdownMenuItem key={`rename-${c.pos}`} onSelect={() => renameChapter(c)}>Rename “{c.title}”</DropdownMenuItem>)}
        {!reading && canWrite && chapters.map((c) => <DropdownMenuItem key={`overview-${c.pos}`} onSelect={() => editOverview(c)}>{book.chapter_overviews[c.title] ? "Edit" : "Add"} overview · {c.title}</DropdownMenuItem>)}
        {!reading && canWrite && chapters.map((c, index) => <DropdownMenuItem key={`up-${c.pos}`} disabled={index === 0} onSelect={() => moveChapter(index, -1)}>Move “{c.title}” up</DropdownMenuItem>)}
        {!reading && canWrite && chapters.map((c, index) => <DropdownMenuItem key={`down-${c.pos}`} disabled={index === chapters.length - 1} onSelect={() => moveChapter(index, 1)}>Move “{c.title}” down</DropdownMenuItem>)}
        {!reading && canWrite && <DropdownMenuItem onSelect={addChapter}><Plus />New chapter</DropdownMenuItem>}
      </DropdownMenuContent></DropdownMenu>
      {!reading && canWrite && <Button size="sm" variant="outline" className="rounded-full" onClick={addChapter}><Plus className="mr-1 h-4 w-4" />New Chapter</Button>}
      {!reading && canWrite && <><Button variant="ghost" size="icon" aria-label="Bold" title="Bold" onClick={() => editor.chain().focus().toggleBold().run()}><Bold /></Button><Button variant="ghost" size="icon" aria-label="Italic" title="Italic" onClick={() => editor.chain().focus().toggleItalic().run()}><Italic /></Button></>}
      <Button variant="ghost" size="icon" aria-label="Book settings" title="Book settings" disabled={!canWrite} onClick={() => setOpen(true)}><Settings2 /></Button>
      <span className="ml-auto text-xs tabular-nums text-muted-foreground">{words.toLocaleString()} / {book.word_target.toLocaleString()}</span>
      <progress aria-label="Writing target" className="book-progress h-1 w-16" value={words} max={book.word_target} />
    </div>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent aria-describedby={undefined} className="max-h-[85vh] overflow-y-auto"><DialogTitle>Book settings</DialogTitle>
      <label className="block space-y-1 text-sm">Book title<input aria-label="Book title" className="w-full rounded-md border border-input bg-background p-2" value={title} onChange={e => onTitleChange(e.target.value)} /></label>
      {([["author", "Author"], ["subtitle", "Subtitle"]] as const).map(([key, label]) => <label key={key} className="block space-y-1 text-sm">{label}<input aria-label={label} className="w-full rounded-md border border-input bg-background p-2" value={book[key]} onChange={e => onChange({ ...book, [key]: e.target.value })} /></label>)}
      <label className="block space-y-1 text-sm">Summary<textarea aria-label="Book summary" rows={3} className="w-full rounded-md border border-input bg-background p-2" value={book.summary} onChange={e => onChange({ ...book, summary: e.target.value })} /></label>
      <label className="block space-y-1 text-sm">Back-cover blurb<textarea aria-label="Back-cover blurb" rows={3} className="w-full rounded-md border border-input bg-background p-2" value={book.blurb} onChange={e => onChange({ ...book, blurb: e.target.value })} /></label>
      <label className="block space-y-1 text-sm">Word target<input aria-label="Word target" type="number" min={1} max={1000000} className="w-full rounded-md border border-input bg-background p-2" value={book.word_target} onChange={e => { const n = Number(e.target.value); if (n > 0) onChange({ ...book, word_target: Math.min(1000000, Math.round(n)) }); }} /></label>
      <div className="grid grid-cols-2 gap-4">{(["front_cover", "back_cover"] as const).map(side => <div key={side} className="space-y-2">
        <p className="text-sm">{side === "front_cover" ? "Front cover" : "Back cover"}</p>
        {book[side] && <img src={book[side]} alt={side === "front_cover" ? "Front cover" : "Back cover"} className="aspect-[2/3] w-full rounded-md object-cover" />}
        <label className="flex cursor-pointer items-center gap-2 text-sm text-brand"><ImagePlus className="h-4 w-4" />Choose image<input aria-label={side === "front_cover" ? "Upload front cover" : "Upload back cover"} type="file" accept="image/*" className="sr-only" onChange={e => { void cover(e.target.files?.[0], side).catch(() => toast.error("Couldn't open that image.")); e.target.value = ""; }} /></label>
        {book[side] && <Button variant="ghost" size="sm" onClick={() => onChange({ ...book, [side]: "" })}>Remove</Button>}
      </div>)}</div>
      <div className="space-y-3 border-t border-border pt-4">
        <h3 className="text-sm font-semibold">Reading appearance</h3>
        <label className="block space-y-1 text-sm">Theme<select aria-label="Reader theme" className="w-full rounded-md border border-input bg-background p-2" value={book.reader_theme} onChange={e => onChange({ ...book, reader_theme: e.target.value as BookMetadata["reader_theme"] })}>{[["light","Light"],["dark","Dark"],["sepia","Sepia"],["cool","Cool"],["warm","Warm"]].map(([v,l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        <label className="block space-y-1 text-sm">Reading font<select aria-label="Reading font" className="w-full rounded-md border border-input bg-background p-2" value={book.reader_font} onChange={e => onChange({ ...book, reader_font: e.target.value as BookMetadata["reader_font"] })}><option value="sf">SF Pro</option><option value="times">Times New Roman</option><option value="georgia">Georgia</option></select></label>
        <label className="block space-y-2 text-sm">Font size · {book.reader_font_size}px<input aria-label="Reader font size" type="range" min="12" max="28" step="1" value={book.reader_font_size} onChange={e => onChange({ ...book, reader_font_size: Number(e.target.value) })} className="w-full" /></label>
        <label className="block space-y-1 text-sm">Page geometry<select aria-label="Page geometry" className="w-full rounded-md border border-input bg-background p-2" value={book.reader_page_style} onChange={e => onChange({ ...book, reader_page_style: e.target.value as BookMetadata["reader_page_style"] })}><option value="card">Card style</option><option value="full">Full rectangles</option></select></label>
      </div>
    </DialogContent></Dialog>
    <Dialog open={overviewOpen} onOpenChange={setOverviewOpen}><DialogContent aria-describedby={undefined} className="sm:max-w-lg">
      <DialogTitle>Chapter overview</DialogTitle>
      <p className="text-sm text-muted-foreground">{overviewChapter ? `Add a short introduction for ${overviewChapter}.` : "Add a short introduction for this chapter."}</p>
      <textarea aria-label="Chapter overview" autoFocus rows={6} value={overviewDraft} onChange={event => setOverviewDraft(event.target.value)} placeholder="What is this chapter about?" className="w-full resize-y rounded-xl border border-input bg-background p-3 text-sm leading-relaxed outline-none focus-visible:ring-2 focus-visible:ring-ring" />
      <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setOverviewOpen(false)}>Cancel</Button><Button onClick={saveOverview}>Save overview</Button></div>
    </DialogContent></Dialog>
  </>;
}

type ReaderPage = { kind: "cover" | "content" | "back"; html?: string };
export function BookReader({ title, book, html, onExit, canWrite = true }: { title: string; book: BookMetadata; html: string; onExit: () => void; canWrite?: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const [pages, setPages] = useState<string[]>([]);
  const [spread, setSpread] = useState(0);
  const [fallbackFullscreen, setFallbackFullscreen] = useState(false);
  const [nativeFullscreen, setNativeFullscreen] = useState(false);
  const [singlePage, setSinglePage] = useState(() => typeof window !== "undefined" && window.matchMedia("(max-width: 700px)").matches);
  useEffect(() => {
    const query = window.matchMedia("(max-width: 700px)");
    const update = () => setSinglePage(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  useEffect(() => { setPages(paginateBook(html)); setSpread(0); }, [html]);
  useEffect(() => {
    const target = root.current;
    if (!target) return;
    if (target.requestFullscreen) void target.requestFullscreen().then(() => setNativeFullscreen(true)).catch(() => setFallbackFullscreen(true));
    else setFallbackFullscreen(true);
    return () => { if (document.fullscreenElement === target) void document.exitFullscreen().catch(() => undefined); };
  }, []);
  useEffect(() => {
    const update = () => setNativeFullscreen(document.fullscreenElement === root.current);
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, []);
  const readerPages = useMemo<ReaderPage[]>(() => [
    { kind: "cover" },
    ...pages.map(page => ({ kind: "content" as const, html: page })),
    { kind: "back" },
  ], [pages]);
  const pagesPerSpread = singlePage ? 1 : 2;
  const lastSpread = Math.max(0, Math.ceil(readerPages.length / pagesPerSpread) - 1);
  useEffect(() => { setSpread(value => Math.min(value, lastSpread)); }, [lastSpread]);
  const move = (direction: number) => setSpread(value => Math.max(0, Math.min(lastSpread, value + direction)));
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight" || event.key === "PageDown") { event.preventDefault(); move(1); }
      if (event.key === "ArrowLeft" || event.key === "PageUp") { event.preventDefault(); move(-1); }
      if (event.key === "Escape" && fallbackFullscreen && !nativeFullscreen) { setFallbackFullscreen(false); onExit(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fallbackFullscreen, nativeFullscreen, lastSpread, onExit]);
  const theme = {
    light: "bg-white text-slate-900",
    dark: "bg-[#202124] text-[#eee9df]",
    sepia: "bg-[#f2e7d2] text-[#493b2b]",
    cool: "bg-[#e8edf4] text-[#26364a]",
    warm: "bg-[#fbf1df] text-[#59432f]",
  }[book.reader_theme];
  const font = { sf: '-apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif', times: '"Times New Roman", serif', georgia: 'Georgia, serif' }[book.reader_font];
  const fullscreen = fallbackFullscreen && !nativeFullscreen;
  const pageFor = (index: number) => {
    const item = readerPages[index];
    if (!item) return null;
    if (item.kind === "cover") return <div className="flex h-full flex-col items-center justify-center text-center">{book.front_cover && <img src={book.front_cover} alt="Front cover" className="mb-8 max-h-[55%] max-w-[78%] object-contain" />}<div className="mt-auto mb-auto"><h1 className="text-3xl font-semibold tracking-tight">{title || "Untitled"}</h1>{book.subtitle && <p className="mt-4 text-lg">{book.subtitle}</p>}{book.summary && <p className="mx-auto mt-6 max-w-md text-sm leading-relaxed opacity-75">{book.summary}</p>}<p className="mt-8 text-sm opacity-70">{book.author}</p></div></div>;
    if (item.kind === "back") return <div className="flex h-full flex-col justify-center">{book.back_cover && <img src={book.back_cover} alt="Back cover" className="mb-8 max-h-[48%] w-full object-contain" />}<p className="whitespace-pre-wrap leading-relaxed">{book.blurb}</p></div>;
    const parsed = new DOMParser().parseFromString(item.html || "", "text/html");
    const heading = parsed.body.querySelector("h1");
    const overview = heading ? book.chapter_overviews[heading.textContent?.trim() ?? ""] : "";
    if (heading && overview) {
      const note = document.createElement("p");
      note.className = "book-chapter-overview";
      note.textContent = overview;
      heading.insertAdjacentElement("afterend", note);
    }
    return <div className="scrap-editor h-full min-h-0 overflow-y-auto"><div className="ProseMirror" dangerouslySetInnerHTML={{ __html: parsed.body.innerHTML }} /></div>;
  };
  return <div ref={root} className={`book-reader-root ${fullscreen ? "book-reader-fallback" : ""} ${theme}`} style={{ fontFamily: font, fontSize: book.reader_font_size }}>
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-current/10 px-4 sm:px-7">
      <span className="max-w-[45%] truncate text-sm font-medium">{title || "Untitled"}</span>
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon" aria-label="Book settings" title="Book settings" disabled={!canWrite} onClick={() => { onExit(); window.dispatchEvent(new Event("scrap:book-settings")); }}><Settings2 /></Button>
        <Button variant="ghost" size="icon" aria-label={nativeFullscreen || fullscreen ? "Exit fullscreen" : "Fullscreen"} onClick={() => { if (nativeFullscreen) void document.exitFullscreen(); else if (fullscreen) setFallbackFullscreen(false); else if (root.current?.requestFullscreen) void root.current.requestFullscreen().then(() => setNativeFullscreen(true)).catch(() => setFallbackFullscreen(true)); }}><Minimize2 /></Button>
        <Button variant="ghost" size="icon" aria-label="Exit reader" onClick={onExit}><X /></Button>
      </div>
    </header>
    <main className="flex min-h-0 flex-1 items-center justify-center overflow-hidden px-3 py-5 sm:px-8 sm:py-8">
      <div className={`book-reader-spread grid h-full max-h-[min(78vh,900px)] w-full max-w-[1500px] grid-cols-2 gap-0 ${book.reader_page_style === "card" ? "book-reader-cards" : "book-reader-full"}`}>
        {Array.from({ length: pagesPerSpread }, (_, side) => spread * pagesPerSpread + side).filter(index => index < readerPages.length).map((index, side) => <article key={index} className={`book-reader-page ${theme} min-h-0 overflow-hidden p-5 sm:p-8 lg:p-12 ${side === 0 ? "book-reader-left" : "book-reader-right"}`} style={{ fontFamily: font, fontSize: book.reader_font_size }}>{pageFor(index)}<span className="mt-4 block text-center text-xs opacity-45">{index < readerPages.length ? (index === 0 ? "" : index === readerPages.length - 1 ? "" : String(index)) : ""}</span></article>)}
      </div>
    </main>
    <footer className="flex h-16 shrink-0 items-center justify-center gap-5 border-t border-current/10">
      <Button variant="ghost" size="icon" aria-label="Previous spread" disabled={spread === 0} onClick={() => move(-1)}><ChevronLeft /></Button>
      <span className="min-w-24 text-center text-xs tabular-nums opacity-65">{spread + 1} / {lastSpread + 1}</span>
      <Button variant="ghost" size="icon" aria-label="Next spread" disabled={spread === lastSpread} onClick={() => move(1)}><ChevronRight /></Button>
    </footer>
  </div>;
}
