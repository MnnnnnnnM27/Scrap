import type { ScrapDocument } from "./scrap-types";
export type FindResult = ScrapDocument & { snippet: string; match: "title" | "text" | "topic" | "recent" };
/** Quick Find: titles first, then text inside documents, then Gemini Context topics. */
export function searchDocuments(docs: ScrapDocument[], query: string, pagesOnly = false, topics: Record<string, string> = {}): FindResult[] {
  const q = query.trim().toLowerCase();
  const live = docs.filter(d => !d.deleted_at && (!pagesOnly || d.kind === "page"));
  if (!q) return live.sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, 12).map(d => ({ ...d, snippet: "", match: "recent" }));
  const words = q.split(/\s+/);
  const out: (FindResult & { score: number })[] = [];
  for (const d of live) {
    const title = d.title.toLowerCase(), text = (d.plain_text ?? "").toLowerCase(), topic = (topics[d.id] ?? "").toLowerCase();
    const hay = `${title} ${text} ${topic}`;
    if (!words.every(w => hay.includes(w))) continue;
    let match: FindResult["match"] = "text", score = 1, snippet = "";
    if (title.includes(q)) { match = "title"; score = title.startsWith(q) ? 4 : 3; }
    else if (topic.includes(words[0]!)) { match = "topic"; score = 2; snippet = `Context: ${topics[d.id]}`; }
    const i = text.indexOf(words[0]!);
    if (!snippet && i >= 0) { const s = Math.max(0, i - 40); snippet = (s ? "…" : "") + (d.plain_text ?? "").slice(s, i + 80).replace(/\s+/g, " ").trim() + "…"; }
    out.push({ ...d, snippet, match, score });
  }
  return out.sort((a, b) => b.score - a.score || b.updated_at.localeCompare(a.updated_at)).slice(0, 40);
}
