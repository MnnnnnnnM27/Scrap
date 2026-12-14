import type { BookMetadata } from "./scrap-types";
import { EMPTY_BOOK } from "./scrap-types";

export function bookMetadata(value: unknown): BookMetadata {
  const v = value && typeof value === "object" ? value as Record<string, unknown> : {};
  return {
    ...EMPTY_BOOK,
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

/** Keep document nodes intact; long blocks continue onto another sheet. */
export function paginateBook(html: string, capacity = 280): string[] {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const pages: string[] = [];
  let blocks: string[] = [];
  let words = 0;
  for (const node of Array.from(doc.body.children)) {
    const size = Math.max(20, (node.textContent ?? "").trim().split(/\\s+/).length);
    if (blocks.length && (words + size > capacity || node.tagName === "H1")) {
      pages.push(blocks.join(""));
      blocks = [];
      words = 0;
    }
    blocks.push(node.outerHTML);
    words += size;
  }
  if (blocks.length) pages.push(blocks.join(""));
  return pages.length ? pages : ["<p></p>"];
}
