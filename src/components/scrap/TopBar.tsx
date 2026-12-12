import { Link, useNavigate } from "@tanstack/react-router";
import { Home, Search, Sparkles } from "lucide-react";
import type { ReactNode } from "react";
import { ScrapMark } from "@/components/scrap/ScrapLogo";
import { useSettings } from "@/lib/settings";
import type { DocKind } from "@/lib/scrap-types";
import { Button } from "@/components/ui/button";

export function TopBar({
  kind,
  onAskGemini,
  left,
  tools,
}: {
  kind: DocKind;
  onAskGemini: () => void;
  left?: ReactNode;
  tools?: ReactNode;
}) {
  const navigate = useNavigate();
  const { settings } = useSettings();
  // Switching type leaves the current document (already autosaved) and opens the other list on Home.
  const goTo = (target: DocKind) => {
    if (target === kind) return;
    void navigate({ to: "/", search: { view: target === "note" ? "notes" : "pages" } });
  };

  return (
    <header className="glass fixed inset-x-3 top-3 z-40 flex flex-wrap items-center gap-2 rounded-3xl px-2 py-1.5 sm:inset-x-6 sm:flex-nowrap sm:rounded-full">
      <Link to="/" aria-label="Scrap home" className="ml-1.5 shrink-0 text-brand">
        <ScrapMark className="h-6 w-6" />
      </Link>
      <div className="flex min-w-0 flex-1 items-center gap-1 [&>*]:shrink-0">{left}</div>
      <div className="flex shrink-0 items-center gap-0.5">{tools}</div>
      <div className="flex w-full shrink-0 items-center justify-end gap-1 sm:w-auto">
      {!settings.pages_only && <div className="flex items-center rounded-full bg-muted p-0.5 text-[13px]">
        {(["note", "page"] as const).map((k) => (
          <Button
            variant="ghost"
            key={k}
            type="button"
            onClick={() => goTo(k)}
            className={`rounded-full px-3 py-1.5 font-medium transition-colors ${
              k === kind ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {k === "note" ? "Notes" : "Pages"}
          </Button>
        ))}
      </div>}
      <Link to="/" aria-label="Home" className="flex h-9 w-9 items-center justify-center rounded-full text-brand hover:bg-brand-soft">
        <Home className="h-[18px] w-[18px]" />
      </Link>
      <Link to="/research" aria-label="Research mode" className="flex h-9 w-9 items-center justify-center rounded-full text-brand hover:bg-brand-soft">
        <Search className="h-[18px] w-[18px]" />
      </Link>
      {settings.show_ask_gemini && (
        <Button
          variant="ghost"
          type="button"
          aria-label="Ask Gemini"
          onClick={onAskGemini}
          className="flex items-center gap-1.5 rounded-full bg-brand px-3.5 py-2 text-[13px] font-medium text-brand-foreground hover:opacity-90"
        >
          <Sparkles className="h-4 w-4" />
          <span className="hidden sm:inline">Ask Gemini</span>
        </Button>
      )}
      </div>
    </header>
  );
}
