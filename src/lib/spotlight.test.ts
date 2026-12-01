import { expect, it } from "vitest";
import { searchDocuments } from "./spotlight";
import type { ScrapDocument } from "./scrap-types";
const docs = [{ id: "1", kind: "page", title: "Book", plain_text: "apple", updated_at: "2026", deleted_at: null }, { id: "2", kind: "note", title: "Apple", plain_text: "", updated_at: "2025", deleted_at: null }, { id: "3", kind: "page", title: "Apple deleted", plain_text: "", updated_at: "2026", deleted_at: "2026" }, { id: "4", kind: "page", title: "Draft", plain_text: "nothing", updated_at: "2024", deleted_at: null }] as ScrapDocument[];
it("searches Notes and Pages together, title matches first, excluding Trash", () => { expect(searchDocuments(docs, "apple").map(d => d.id)).toEqual(["2", "1"]); });
it("respects Pages-only mode", () => { expect(searchDocuments(docs, "apple", true).map(d => d.id)).toEqual(["1"]); });
it("finds text inside documents with a snippet", () => { const r = searchDocuments(docs, "apple", true)[0]; expect(r?.match).toBe("text"); expect(r?.snippet).toContain("apple"); });
it("finds documents by Gemini Context topic", () => { expect(searchDocuments(docs, "rome", false, { "4": "Rome, empire" }).map(d => d.id)).toEqual(["4"]); });
