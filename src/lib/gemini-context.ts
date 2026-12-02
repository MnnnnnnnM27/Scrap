/** Per-document "Gemini Context": topics + a short research brief, kept on this device. */
export type GeminiContext = { topics: string; brief: string };
const key = (docId: string) => `scrap.gemini-context.${docId}`;
export function readGeminiContext(docId: string): GeminiContext | null {
  if (typeof localStorage === "undefined") return null;
  try { return JSON.parse(localStorage.getItem(key(docId)) || "null"); } catch { return null; }
}
export function writeGeminiContext(docId: string, ctx: GeminiContext | null) {
  if (ctx) localStorage.setItem(key(docId), JSON.stringify(ctx)); else localStorage.removeItem(key(docId));
  window.dispatchEvent(new CustomEvent("scrap:gemini-context", { detail: docId }));
}
/** Parses "Context: topics" or "Gemini Context: topics". Returns null for normal questions. */
export function parseContextCommand(text: string): string | null {
  const m = /^\s*(?:gemini\s+)?context\s*:\s*(.*)$/is.exec(text);
  return m ? (m[1] ?? "").trim() : null;
}
/** Matches the request to see the page's current topics and research brief. */
export function isContextQuery(text: string): boolean {
  return /^\s*(?:gemini\s+)?context\s*\?\s*$/i.test(text);
}
/** Compact text sent alongside autocomplete / chat requests. */
export function contextPrompt(ctx: GeminiContext | null) {
  return ctx ? `Topics: ${ctx.topics}\n${ctx.brief}`.slice(0, 3000) : "";
}
/** All topics across documents, for Quick Find. */
export function allContextTopics(): Record<string, string> {
  const out: Record<string, string> = {};
  if (typeof localStorage === "undefined") return out;
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k?.startsWith("scrap.gemini-context.")) { const c = readGeminiContext(k.slice(21)); if (c) out[k.slice(21)] = c.topics; }
  }
  return out;
}
