import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlignCenter, AlignLeft, AlignRight, ArrowLeft, Bold, ChevronLeft, ChevronRight,
  Circle, Copy, Download, FileVideo, Image as ImageIcon, Italic, Minus,
  Pause, Play, Plus, Square, Trash2, Type, Underline, X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { AuthGate } from "@/components/scrap/AuthGate";
import { SlideCanvas } from "@/components/scrap/SlideCanvas";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { deletePresentation, getPresentation, savePresentation } from "@/lib/presentations";
import { exportPresentationPptx, exportPresentationVideo } from "@/lib/presentation-export";
import {
  installCustomFont, loadPresentationFont, makeSlide, makeText, PRESENTATION_FONTS,
  type Presentation, type PresentationContent, type Slide, type SlideElement, type SlideText,
} from "@/lib/presentation-types";
import { cn } from "@/lib/utils";
import { useNavigate } from "@tanstack/react-router";

export const Route = createFileRoute("/presentations/$id")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Slide editor — Scrap" },
      { name: "description", content: "Design, present, and export a Scrap presentation." },
      { property: "og:title", content: "Slide editor — Scrap" },
      { property: "og:description", content: "Design, present, and export a Scrap presentation." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PresentationRoute,
});

function PresentationRoute() {
  const { id } = Route.useParams();
  const { data, isLoading } = useQuery({ queryKey: ["presentation", id], queryFn: () => getPresentation(id), staleTime: 0 });
  if (isLoading) return <div className="p-24 text-center text-sm text-muted-foreground">Loading…</div>;
  if (!data) return <div className="p-24 text-center text-sm text-muted-foreground">This presentation isn't available.</div>;
  return <AuthGate><PresentationEditor key={data.id} initial={data} /></AuthGate>;
}

function fileDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Couldn't read that file."));
    reader.readAsDataURL(file);
  });
}

function PresentationEditor({ initial }: { initial: Presentation }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState(initial.title);
  const [content, setContent] = useState(initial.content);
  const [slideId, setSlideId] = useState(initial.content.slides[0]?.id ?? "");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"saved" | "saving" | "error">("saved");
  const [exporting, setExporting] = useState<"pptx" | "video" | null>(null);
  const [videoProgress, setVideoProgress] = useState("");
  const [presenting, setPresenting] = useState(false);
  const [googleFont, setGoogleFont] = useState("");
  const firstSave = useRef(true);
  const slide = content.slides.find((item) => item.id === slideId) ?? content.slides[0];
  const selected = slide?.elements.find((element) => element.id === selectedId) ?? null;
  const fonts = useMemo(() => [...new Set([...PRESENTATION_FONTS, ...content.customFonts.map((font) => font.name)])], [content.customFonts]);

  useEffect(() => {
    content.customFonts.forEach(installCustomFont);
    content.slides.forEach((item) => item.elements.forEach((element) => { if (element.type === "text") loadPresentationFont(element.fontFamily); }));
  }, [content.customFonts, content.slides]);

  useEffect(() => {
    if (firstSave.current) { firstSave.current = false; return; }
    setSaveState("saving");
    const timer = setTimeout(() => {
      void savePresentation(initial.id, title, content)
        .then(() => { setSaveState("saved"); void queryClient.invalidateQueries({ queryKey: ["presentations"] }); })
        .catch(() => setSaveState("error"));
    }, 600);
    return () => clearTimeout(timer);
  }, [content, initial.id, queryClient, title]);

  const updateSlide = (patch: Partial<Slide>) => {
    if (!slide) return;
    setContent((previous) => ({ ...previous, slides: previous.slides.map((item) => item.id === slide.id ? { ...item, ...patch } : item) }));
  };
  const updateElement = (id: string, patch: Partial<SlideElement>) => {
    if (!slide) return;
    updateSlide({ elements: slide.elements.map((element) => element.id === id ? ({ ...element, ...patch } as SlideElement) : element) });
  };
  const addElement = (element: SlideElement) => {
    if (!slide) return;
    updateSlide({ elements: [...slide.elements, element] });
    setSelectedId(element.id);
  };
  const addImage = async (file: File | undefined) => {
    if (!file) return;
    try {
      const src = await fileDataUrl(file);
      addElement({ id: crypto.randomUUID(), type: "image", x: 340, y: 160, w: 600, h: 400, src, alt: file.name.replace(/\.[^.]+$/, "") });
    } catch (error) { toast.error(error instanceof Error ? error.message : "Couldn't add that image."); }
  };
  const addCustomFont = async (file: File | undefined) => {
    if (!file) return;
    try {
      const dataUrl = await fileDataUrl(file);
      const name = file.name.replace(/\.(woff2?|ttf|otf)$/i, "").replace(/[-_]/g, " ");
      const font = { name, dataUrl };
      installCustomFont(font);
      setContent((previous) => ({ ...previous, customFonts: [...previous.customFonts.filter((item) => item.name !== name), font] }));
      if (selected?.type === "text") updateElement(selected.id, { fontFamily: name });
      toast.success(`Added ${name}`);
    } catch { toast.error("Couldn't add that font."); }
  };
  const addGoogleFont = () => {
    const name = googleFont.trim();
    if (!name) return;
    loadPresentationFont(name);
    setContent((previous) => ({ ...previous, customFonts: [...previous.customFonts.filter((font) => font.name !== name), { name, dataUrl: "" }] }));
    if (selected?.type === "text") updateElement(selected.id, { fontFamily: name });
    setGoogleFont("");
  };
  const duplicateSlide = () => {
    if (!slide) return;
    const copy = structuredClone(slide);
    copy.id = crypto.randomUUID();
    copy.elements.forEach((element) => { element.id = crypto.randomUUID(); });
    const index = content.slides.findIndex((item) => item.id === slide.id);
    setContent((previous) => ({ ...previous, slides: [...previous.slides.slice(0, index + 1), copy, ...previous.slides.slice(index + 1)] }));
    setSlideId(copy.id); setSelectedId(null);
  };
  const removeSlide = () => {
    if (!slide || content.slides.length === 1) return;
    const index = content.slides.findIndex((item) => item.id === slide.id);
    const remaining = content.slides.filter((item) => item.id !== slide.id);
    setContent((previous) => ({ ...previous, slides: remaining }));
    setSlideId(remaining[Math.max(0, index - 1)]?.id ?? ""); setSelectedId(null);
  };
  const removeSelected = () => {
    if (!slide || !selected) return;
    updateSlide({ elements: slide.elements.filter((element) => element.id !== selected.id) });
    setSelectedId(null);
  };
  const doExport = async (type: "pptx" | "video") => {
    setExporting(type); setVideoProgress("");
    try {
      await savePresentation(initial.id, title, content);
      const presentation = { ...initial, title, content };
      if (type === "pptx") await exportPresentationPptx(presentation);
      else await exportPresentationVideo(presentation, (current, total) => setVideoProgress(`Recording slide ${current} of ${total}…`));
      toast.success(type === "pptx" ? "PowerPoint downloaded" : "Video downloaded");
    } catch (error) { toast.error(error instanceof Error ? error.message : "Export failed. Please try again."); }
    finally { setExporting(null); setVideoProgress(""); }
  };
  const removePresentation = async () => {
    if (!window.confirm("Delete this presentation permanently?")) return;
    try { await deletePresentation(initial.id); await queryClient.invalidateQueries({ queryKey: ["presentations"] }); void navigate({ to: "/presentations" }); }
    catch { toast.error("Couldn't delete this presentation."); }
  };

  if (!slide) return null;
  return (
    <div className="min-h-screen bg-background pb-8">
      <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur-xl">
        <div className="flex min-h-16 items-center gap-2 px-3 sm:px-5">
          <Button variant="ghost" size="icon" asChild className="shrink-0 rounded-full"><Link to="/presentations" aria-label="Back to presentations"><ArrowLeft /></Link></Button>
          <input aria-label="Presentation title" value={title} onChange={(event) => setTitle(event.target.value)} className="min-w-0 flex-1 bg-transparent text-[15px] font-medium outline-none" placeholder="Untitled presentation" />
          <span className="hidden text-xs text-muted-foreground sm:inline">{saveState === "saving" ? "Saving…" : saveState === "error" ? "Not saved" : "Saved"}</span>
          <Button variant="ghost" onClick={() => setPresenting(true)} className="rounded-full"><Play />Present</Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild><Button variant="outline" disabled={exporting !== null} className="rounded-full"><Download />{exporting === "video" ? "Recording…" : "Export"}</Button></DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => void doExport("pptx")}><Download />PowerPoint (.pptx)</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => void doExport("video")}><FileVideo />Slideshow video</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button variant="ghost" size="icon" aria-label="Delete presentation" onClick={() => void removePresentation()} className="hidden rounded-full text-muted-foreground sm:inline-flex"><Trash2 /></Button>
        </div>
        {videoProgress && <p role="status" className="border-t border-border px-4 py-1.5 text-center text-xs text-muted-foreground">{videoProgress} Keep this tab open.</p>}
      </header>

      <div className="flex flex-wrap items-center justify-center gap-1 border-b border-border px-3 py-2">
        <ToolButton label="Add text" onClick={() => addElement(makeText())}><Type /></ToolButton>
        <ToolButton label="Add rectangle" onClick={() => addElement({ id: crypto.randomUUID(), type: "shape", shape: "rectangle", x: 440, y: 220, w: 400, h: 280, fill: "#e8e8ed", stroke: "#77777f", strokeWidth: 2 })}><Square /></ToolButton>
        <ToolButton label="Add ellipse" onClick={() => addElement({ id: crypto.randomUUID(), type: "shape", shape: "ellipse", x: 480, y: 200, w: 320, h: 320, fill: "#e8e8ed", stroke: "#77777f", strokeWidth: 2 })}><Circle /></ToolButton>
        <ToolButton label="Add line" onClick={() => addElement({ id: crypto.randomUUID(), type: "shape", shape: "line", x: 340, y: 340, w: 600, h: 20, fill: "#000000", stroke: "#77777f", strokeWidth: 3 })}><Minus /></ToolButton>
        <label className="inline-flex h-9 cursor-pointer items-center justify-center rounded-full px-3 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground" title="Add image"><ImageIcon className="h-4 w-4" /><span className="sr-only">Add image</span><input type="file" accept="image/*" className="hidden" onChange={(event) => { void addImage(event.target.files?.[0]); event.target.value = ""; }} /></label>
        <span className="mx-2 h-5 w-px bg-border" />
        <Button variant="ghost" size="sm" onClick={() => { const next = makeSlide(); setContent((previous) => ({ ...previous, slides: [...previous.slides, next] })); setSlideId(next.id); }}><Plus />Slide</Button>
        <Button variant="ghost" size="icon" title="Duplicate slide" aria-label="Duplicate slide" onClick={duplicateSlide}><Copy /></Button>
        <Button variant="ghost" size="icon" title="Delete slide" aria-label="Delete slide" disabled={content.slides.length === 1} onClick={removeSlide}><Trash2 /></Button>
      </div>

      <main className="mx-auto grid max-w-[1800px] gap-5 p-4 lg:grid-cols-[160px_minmax(0,1fr)_270px] lg:p-6">
        <aside aria-label="Slides" className="order-2 flex gap-3 overflow-x-auto lg:order-none lg:max-h-[calc(100vh-180px)] lg:flex-col lg:overflow-y-auto lg:pr-1">
          {content.slides.map((item, index) => (
            <button key={item.id} type="button" aria-label={`Slide ${index + 1}`} aria-pressed={item.id === slide.id} onClick={() => { setSlideId(item.id); setSelectedId(null); }} className={cn("w-36 shrink-0 rounded-xl border-2 p-1 text-left transition-colors lg:w-full", item.id === slide.id ? "border-brand" : "border-transparent hover:border-border")}>
              <SlideCanvas slide={item} className="pointer-events-none rounded-md border border-border" />
              <span className="mt-1 block px-1 text-[11px] text-muted-foreground">{index + 1}</span>
            </button>
          ))}
        </aside>

        <section className="order-1 flex min-w-0 items-start justify-center lg:order-none">
          <div className="w-full max-w-6xl overflow-hidden rounded-xl border border-border bg-card shadow-lift" style={{ containerType: "inline-size" }}>
            <SlideCanvas slide={slide} selectedId={selectedId} onSelect={setSelectedId} onElementChange={updateElement} editing />
          </div>
        </section>

        <aside className="order-3 rounded-2xl border border-border bg-card p-4 lg:max-h-[calc(100vh-180px)] lg:overflow-y-auto">
          {selected ? (
            <div className="space-y-5">
              <div className="flex items-center justify-between"><h2 className="text-sm font-medium capitalize">{selected.type}</h2><Button variant="ghost" size="icon" aria-label="Delete element" onClick={removeSelected} className="h-8 w-8 rounded-full"><Trash2 /></Button></div>
              {selected.type === "text" && <TextInspector element={selected} fonts={fonts} onChange={(patch) => updateElement(selected.id, patch)} />}
              {selected.type === "shape" && <div className="grid grid-cols-2 gap-3"><ColorField label="Fill" value={selected.fill} onChange={(fill) => updateElement(selected.id, { fill })} /><ColorField label="Border" value={selected.stroke} onChange={(stroke) => updateElement(selected.id, { stroke })} /><label className="col-span-2 text-xs text-muted-foreground">Border width<input type="number" min="0" max="30" value={selected.strokeWidth} onChange={(event) => updateElement(selected.id, { strokeWidth: Number(event.target.value) })} className="mt-1.5 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground" /></label></div>}
              {selected.type === "image" && <label className="block text-xs text-muted-foreground">Description<input value={selected.alt} onChange={(event) => updateElement(selected.id, { alt: event.target.value })} className="mt-1.5 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground" /></label>}
            </div>
          ) : (
            <div className="space-y-5"><h2 className="text-sm font-medium">Slide</h2><ColorField label="Background" value={slide.background} onChange={(background) => updateSlide({ background })} /><label className="block text-xs text-muted-foreground">Video duration (seconds)<input type="number" min="1" max="60" value={slide.duration} onChange={(event) => updateSlide({ duration: Math.max(1, Math.min(60, Number(event.target.value))) })} className="mt-1.5 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground" /></label><p className="text-xs leading-relaxed text-muted-foreground">Drag anything to move it. Use the corner handle to resize. Double-click text to edit directly.</p></div>
          )}
          <div className="mt-6 border-t border-border pt-5">
            <h2 className="mb-3 text-sm font-medium">Add a font</h2>
            <div className="flex gap-2"><input aria-label="Google Font name" value={googleFont} onChange={(event) => setGoogleFont(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") addGoogleFont(); }} placeholder="Any Google Font" className="min-w-0 flex-1 rounded-lg border border-border bg-background px-3 py-2 text-xs outline-none" /><Button variant="outline" size="sm" onClick={addGoogleFont}>Add</Button></div>
            <label className="mt-3 flex cursor-pointer items-center justify-center rounded-lg border border-dashed border-border px-3 py-2.5 text-xs text-muted-foreground hover:bg-accent">Upload .ttf, .otf, or .woff<input type="file" accept=".ttf,.otf,.woff,.woff2" className="hidden" onChange={(event) => { void addCustomFont(event.target.files?.[0]); event.target.value = ""; }} /></label>
          </div>
        </aside>
      </main>
      {presenting && <PresentationPlayer presentation={{ ...initial, title, content }} startId={slide.id} onClose={() => setPresenting(false)} />}
    </div>
  );
}

function ToolButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return <Button variant="ghost" size="icon" aria-label={label} title={label} onClick={onClick}>{children}</Button>;
}

function TextInspector({ element, fonts, onChange }: { element: SlideText; fonts: string[]; onChange: (patch: Partial<SlideElement>) => void }) {
  return <div className="space-y-4">
    <textarea aria-label="Text content" value={element.text} onChange={(event) => onChange({ text: event.target.value })} rows={4} className="w-full resize-y rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring" />
    <select aria-label="Font" value={element.fontFamily} onChange={(event) => { loadPresentationFont(event.target.value); onChange({ fontFamily: event.target.value }); }} className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm">{fonts.map((font) => <option key={font} value={font} style={{ fontFamily: font }}>{font}</option>)}</select>
    <label className="block text-xs text-muted-foreground">Size<input type="number" min="8" max="240" value={element.fontSize} onChange={(event) => onChange({ fontSize: Math.max(8, Number(event.target.value)) })} className="mt-1.5 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground" /></label>
    <div className="flex gap-1">
      <Button variant="ghost" size="icon" aria-label="Bold" aria-pressed={element.bold} onClick={() => onChange({ bold: !element.bold })} className={cn(element.bold && "bg-accent text-foreground")}><Bold /></Button>
      <Button variant="ghost" size="icon" aria-label="Italic" aria-pressed={element.italic} onClick={() => onChange({ italic: !element.italic })} className={cn(element.italic && "bg-accent text-foreground")}><Italic /></Button>
      <Button variant="ghost" size="icon" aria-label="Underline" aria-pressed={element.underline} onClick={() => onChange({ underline: !element.underline })} className={cn(element.underline && "bg-accent text-foreground")}><Underline /></Button>
      <span className="mx-1 w-px bg-border" />
      {(["left", "center", "right"] as const).map((align) => { const Icon = align === "left" ? AlignLeft : align === "center" ? AlignCenter : AlignRight; return <Button key={align} variant="ghost" size="icon" aria-label={`Align ${align}`} aria-pressed={element.align === align} onClick={() => onChange({ align })} className={cn(element.align === align && "bg-accent text-foreground")}><Icon /></Button>; })}
    </div>
    <ColorField label="Text colour" value={element.color} onChange={(color) => onChange({ color })} />
  </div>;
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <label className="flex items-center justify-between gap-3 text-xs text-muted-foreground">{label}<input type="color" value={value} onChange={(event) => onChange(event.target.value)} className="h-8 w-10 cursor-pointer rounded-lg border border-border bg-background p-1" /></label>;
}

function PresentationPlayer({ presentation, startId, onClose }: { presentation: Presentation; startId: string; onClose: () => void }) {
  const start = Math.max(0, presentation.content.slides.findIndex((slide) => slide.id === startId));
  const [index, setIndex] = useState(start);
  const [playing, setPlaying] = useState(true);
  const slide = presentation.content.slides[index];
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      if (event.key === "ArrowRight" || event.key === " ") { event.preventDefault(); setIndex((value) => Math.min(presentation.content.slides.length - 1, value + 1)); }
      if (event.key === "ArrowLeft") setIndex((value) => Math.max(0, value - 1));
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onClose, presentation.content.slides.length]);
  useEffect(() => {
    if (!playing || !slide) return;
    const timer = setTimeout(() => { if (index < presentation.content.slides.length - 1) setIndex(index + 1); else setPlaying(false); }, slide.duration * 1000);
    return () => clearTimeout(timer);
  }, [index, playing, presentation.content.slides.length, slide]);
  if (!slide) return null;
  return <div role="dialog" aria-label="Presentation player" className="fixed inset-0 z-[100] flex flex-col bg-background p-3 sm:p-6">
    <div className="flex min-h-0 flex-1 items-center justify-center" style={{ containerType: "inline-size" }}><SlideCanvas slide={slide} className="max-h-full max-w-full object-contain shadow-lift" /></div>
    <div className="mx-auto mt-4 flex items-center gap-1 rounded-full border border-border bg-card p-1 shadow-lift">
      <Button variant="ghost" size="icon" aria-label="Previous slide" disabled={index === 0} onClick={() => setIndex(index - 1)} className="rounded-full"><ChevronLeft /></Button>
      <Button variant="ghost" size="icon" aria-label={playing ? "Pause slideshow" : "Play slideshow"} onClick={() => setPlaying(!playing)} className="rounded-full">{playing ? <Pause /> : <Play />}</Button>
      <span className="min-w-16 text-center text-xs tabular-nums text-muted-foreground">{index + 1} / {presentation.content.slides.length}</span>
      <Button variant="ghost" size="icon" aria-label="Next slide" disabled={index === presentation.content.slides.length - 1} onClick={() => setIndex(index + 1)} className="rounded-full"><ChevronRight /></Button>
      <Button variant="ghost" size="icon" aria-label="Close presentation" onClick={onClose} className="rounded-full"><X /></Button>
    </div>
  </div>;
}
