import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, MonitorPlay, Plus, Trash2 } from "lucide-react";
import { AuthGate } from "@/components/scrap/AuthGate";
import { SettingsBubble } from "@/components/scrap/SettingsBubble";
import { SlideCanvas } from "@/components/scrap/SlideCanvas";
import { Button } from "@/components/ui/button";
import { createPresentation, deletePresentation, listPresentations } from "@/lib/presentations";
import { installCustomFont, loadPresentationFont } from "@/lib/presentation-types";
import { toast } from "sonner";

export const Route = createFileRoute("/presentations/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Presentations — Scrap" },
      { name: "description", content: "Create, present, and export beautiful slides in Scrap." },
      { property: "og:title", content: "Presentations — Scrap" },
      { property: "og:description", content: "Create, present, and export beautiful slides in Scrap." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => <AuthGate><PresentationsHome /></AuthGate>,
});

function PresentationsHome() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: presentations = [], isLoading } = useQuery({ queryKey: ["presentations"], queryFn: listPresentations });
  const create = useMutation({
    mutationFn: createPresentation,
    onSuccess: (presentation) => {
      void queryClient.invalidateQueries({ queryKey: ["presentations"] });
      void navigate({ to: "/presentations/$id", params: { id: presentation.id } });
    },
    onError: () => toast.error("Couldn't create a presentation."),
  });
  const remove = useMutation({
    mutationFn: deletePresentation,
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ["presentations"] }); toast.success("Presentation deleted"); },
    onError: () => toast.error("Couldn't delete that presentation."),
  });

  for (const presentation of presentations) {
    presentation.content.customFonts.forEach(installCustomFont);
    presentation.content.slides[0]?.elements.forEach((element) => { if (element.type === "text") loadPresentationFont(element.fontFamily); });
  }

  return (
    <div className="min-h-screen pb-20">
      <SettingsBubble />
      <main className="mx-auto max-w-6xl px-5 pt-24 sm:px-10">
        <Link to="/" className="mb-8 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"><ArrowLeft className="h-4 w-4" />Home</Link>
        <header className="mb-10 flex items-end justify-between gap-4">
          <div>
            <div className="mb-3 flex items-center gap-2 text-brand"><MonitorPlay className="h-5 w-5" /><span className="text-sm font-medium">Scrap</span></div>
            <h1 className="text-3xl font-semibold tracking-tight">Presentations</h1>
            <p className="mt-2 text-sm text-muted-foreground">Slides for your ideas, without the clutter.</p>
          </div>
          <Button onClick={() => create.mutate()} disabled={create.isPending} className="rounded-full"><Plus />New</Button>
        </header>
        {isLoading ? <p className="py-20 text-center text-sm text-muted-foreground">Loading…</p> : presentations.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-border py-24 text-center">
            <MonitorPlay className="mx-auto mb-4 h-8 w-8 text-muted-foreground" />
            <h2 className="font-medium">Your first presentation</h2>
            <p className="mt-2 text-sm text-muted-foreground">Add text, shapes, and images. Present or export.</p>
            <Button variant="outline" onClick={() => create.mutate()} className="mt-6 rounded-full"><Plus />Create presentation</Button>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {presentations.map((presentation) => {
              const first = presentation.content.slides[0];
              return (
                <article key={presentation.id} className="group min-w-0">
                  <Link to="/presentations/$id" params={{ id: presentation.id }} className="block overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition-transform duration-200 group-hover:-translate-y-0.5">
                    {first && <SlideCanvas slide={first} className="pointer-events-none" />}
                  </Link>
                  <div className="mt-3 flex items-center gap-2 px-1">
                    <Link to="/presentations/$id" params={{ id: presentation.id }} className="min-w-0 flex-1 truncate text-sm font-medium">{presentation.title || "Untitled presentation"}</Link>
                    <span className="text-xs text-muted-foreground">{presentation.content.slides.length} slides</span>
                    <Button variant="ghost" size="icon" aria-label={`Delete ${presentation.title || "presentation"}`} className="h-8 w-8 rounded-full text-muted-foreground opacity-100 sm:opacity-0 sm:group-hover:opacity-100" onClick={() => { if (window.confirm("Delete this presentation permanently?")) remove.mutate(presentation.id); }}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
