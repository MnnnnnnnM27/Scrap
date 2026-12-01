import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { BookOpen, FileText, Search, StickyNote } from "lucide-react";
import { useMemo, useState } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Command, CommandInput, CommandList, CommandItem, CommandEmpty, CommandGroup } from "@/components/ui/command";
import { listDocuments } from "@/lib/documents";
import { allContextTopics } from "@/lib/gemini-context";
import { useSettings } from "@/lib/settings";
import { searchDocuments } from "@/lib/spotlight";

/** Quick Find — Spotlight-style search over titles, text inside documents and Gemini Context topics. */
export function Spotlight({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [query, setQuery] = useState("");
  const { settings } = useSettings();
  const navigate = useNavigate();
  const { data = [], isPending, isError } = useQuery({ queryKey: ["documents"], queryFn: () => listDocuments(), enabled: open });
  const topics = useMemo(() => (open ? allContextTopics() : {}), [open]);
  const results = searchDocuments(data, query, settings.pages_only, topics);
  const close = () => { onOpenChange(false); setQuery(""); };
  return <Dialog open={open} onOpenChange={v => { onOpenChange(v); if (!v) setQuery(""); }}>
    <DialogContent aria-describedby={undefined} className="quick-find top-[18%] w-[calc(100%-2rem)] max-w-[640px] translate-y-0 gap-0 overflow-hidden rounded-[22px] p-0 [&>button]:hidden">
      <DialogTitle className="sr-only">Quick Find</DialogTitle>
      <Command shouldFilter={false} className="bg-transparent [&_[cmdk-input-wrapper]]:border-0 [&_[cmdk-input-wrapper]_svg]:hidden">
        <div className="flex items-center gap-3 px-5">
          <Search className="h-5 w-5 shrink-0 text-muted-foreground" />
          <CommandInput autoFocus aria-label="Quick Find" placeholder="Quick Find" value={query} onValueChange={setQuery} className="h-14 border-0 px-0 text-[20px] font-light tracking-tight" />
        </div>
        {(query || results.length > 0) && <CommandList className="max-h-[min(55vh,440px)] border-t border-border/60 p-1.5">
          <CommandEmpty className="py-8 text-center text-[13px] text-muted-foreground">{isPending ? "Loading…" : isError ? "Couldn't load your documents." : "No results"}</CommandEmpty>
          {results.length > 0 && <CommandGroup heading={query ? "Top hits" : "Recent"}>
            {results.map(doc => <CommandItem key={doc.id} value={doc.id} className="min-h-11 gap-3 rounded-[10px] px-3 py-2 data-[selected=true]:bg-brand data-[selected=true]:text-brand-foreground [&[data-selected=true]_.qf-sub]:text-brand-foreground/75" onSelect={() => { close(); void navigate({ to: doc.kind === "note" ? "/note/$id" : "/page/$id", params: { id: doc.id } }); }}>
              {doc.book ? <BookOpen className="h-4 w-4" /> : doc.kind === "page" ? <FileText className="h-4 w-4" /> : <StickyNote className="h-4 w-4" />}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px]">{doc.title || "Untitled"}</span>
                {doc.snippet && <span className="qf-sub block truncate text-[12px] text-muted-foreground">{doc.snippet}</span>}
              </span>
              <span className="qf-sub text-[11px] text-muted-foreground">{doc.book ? "Book" : doc.kind === "page" ? "Page" : "Note"}</span>
            </CommandItem>)}
          </CommandGroup>}
        </CommandList>}
      </Command>
    </DialogContent>
  </Dialog>;
}
