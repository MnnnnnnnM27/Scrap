import type { BookMetadata } from "./scrap-types";
import { EMPTY_BOOK } from "./scrap-types";

export function bookMetadata(value: unknown): BookMetadata {
  const v = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const overviews = v["chapter_overviews"] && typeof v["chapter_overviews"] === "object" && !Array.isArray(v["chapter_overviews"])
    ? Object.fromEntries(Object.entries(v["chapter_overviews"] as Record<string, unknown>).filter(([, text]) => typeof text === "string")) as Record<string, string>
    : {};
  return {
    ...EMPTY_BOOK,
    chapter_overviews: overviews,
    author: typeof v["author"] === "string" ? v["author"] : "",
    summary: typeof v["summary"] === "string" ? v["summary"] : "",
    subtitle: typeof v["subtitle"] === "string" ? v["subtitle"] : "",
    front_cover: typeof v["front_cover"] === "string" ? v["front_cover"] : "",
    back_cover: typeof v["back_cover"] === "string" ? v["back_cover"] : "",
    blurb: typeof v["blurb"] === "string" ? v["blurb"] : "",
    word_target: typeof v["word_target"] === "number" && v["word_target"] > 0 ? Math.round(v["word_target"]) : EMPTY_BOOK.word_target,
    reader_theme: ["light", "dark", "sepia", "cool", "warm"].includes(String(v["reader_theme"])) ? v["reader_theme"] as BookMetadata["reader_theme"] : EMPTY_BOOK.reader_theme,
    reader_font: ["sf", "times", "georgia"].includes(String(v["reader_font"])) ? v["reader_font"] as BookMetadata["reader_font"] : EMPTY_BOOK.reader_font,
    reader_font_size: typeof v["reader_font_size"] === "number" ? Math.min(28, Math.max(12, v["reader_font_size"])) : EMPTY_BOOK.reader_font_size,
    reader_page_style: v["reader_page_style"] === "full" ? "full" : "card",
  };
}

function wordCount(value: string): number {
  return (value.match(/\S+/g) ?? []).length;
}

/** Split long text blocks at word boundaries while retaining inline formatting. */
function splitLongBlock(element: Element, capacity: number): string[] {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const words: { node: Text; start: number; end: number }[] = [];
  let current: Node | null;
  while ((current = walker.nextNode())) {
    const node = current as Text;
    const text = node.nodeValue ?? "";
    for (const match of text.matchAll(/\S+/g)) {
      const start = match.index ?? 0;
      words.push({ node, start, end: start + match[0].length });
    }
  }
  if (words.length <= capacity) return [element.outerHTML];
  const chunks: string[] = [];
  for (let offset = 0; offset < words.length; offset += capacity) {
    const first = words[offset];
    const last = words[Math.min(offset + capacity - 1, words.length - 1)];
    if (!first || !last) continue;
    const range = document.createRange();
    range.setStart(first.node, first.start);
    range.setEnd(last.node, last.end);
    const wrapper = element.cloneNode(false) as Element;
    wrapper.append(range.cloneContents());
    chunks.push(wrapper.outerHTML);
  }
  return chunks.length ? chunks : [element.outerHTML];
}

/**
 * Build reading sheets from semantic blocks. Normal paragraphs stay together;
 * oversized paragraphs are split at word boundaries without flattening marks.
 */
export function paginateBook(html: string, capacity = 180): string[] {
  const parsed = new DOMParser().parseFromString(html, "text/html");
  const pages: string[] = [];
  let blocks: string[] = [];
  let words = 0;
  const flush = () => {
    if (blocks.length) pages.push(blocks.join(""));
    blocks = [];
    words = 0;
  };

  for (const node of Array.from(parsed.body.children)) {
    const size = wordCount(node.textContent ?? "");
    if (node.tagName === "H1" && blocks.length) flush();
    const pieces = size > capacity && ["P", "BLOCKQUOTE"].includes(node.tagName)
      ? splitLongBlock(node, capacity)
      : [node.outerHTML];

    for (const piece of pieces) {
      const pieceWords = Math.max(1, wordCount(piece.replace(/<[^>]*>/g, " ")));
      if (blocks.length && words + pieceWords > capacity) flush();
      blocks.push(piece);
      words += pieceWords;
      if (pieceWords >= capacity) flush();
    }
  }
  flush();
  return pages.length ? pages : ["<p></p>"];
}
