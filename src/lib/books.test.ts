import { describe, expect, it } from "vitest";
import { bookMetadata } from "./books";
import { EMPTY_BOOK } from "./scrap-types";

describe("bookMetadata", () => {
  it("defaults older books without reader settings", () => {
    expect(bookMetadata(null)).toEqual(EMPTY_BOOK);
  });

  it("keeps supported metadata and chapter overviews", () => {
    const result = bookMetadata({
      author: "A. Writer",
      summary: "A summary",
      front_cover: "data:image/png;base64,AA==",
      chapter_overviews: { "Chapter One": "An introduction.", "Bad value": 4 },
      reader_theme: "sepia",
      reader_font: "georgia",
      reader_page_style: "full",
    });
    expect(result.author).toBe("A. Writer");
    expect(result.summary).toBe("A summary");
    expect(result.front_cover).toBe("data:image/png;base64,AA==");
    expect(result.chapter_overviews).toEqual({ "Chapter One": "An introduction." });
    expect(result.reader_theme).toBe("sepia");
    expect(result.reader_font).toBe("georgia");
    expect(result.reader_page_style).toBe("full");
  });

  it("clamps font size and rejects unsupported reader preferences", () => {
    expect(bookMetadata({ reader_font_size: 40 }).reader_font_size).toBe(28);
    expect(bookMetadata({ reader_font_size: 8 }).reader_font_size).toBe(12);
    expect(bookMetadata({ reader_theme: "neon", reader_font: "comic" }).reader_theme).toBe("light");
    expect(bookMetadata({ reader_theme: "neon", reader_font: "comic" }).reader_font).toBe("sf");
  });

  it("preserves writing targets and defaults invalid values", () => {
    expect(bookMetadata({ word_target: 2500 }).word_target).toBe(2500);
    expect(bookMetadata({ word_target: -1 }).word_target).toBe(10000);
  });
});
