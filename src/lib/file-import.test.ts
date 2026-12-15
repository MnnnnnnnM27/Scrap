import { describe, expect, it } from "vitest";
import { isImportable, readFile } from "./file-import";

describe("document imports", () => {
  it("recognizes supported document extensions case-insensitively", () => {
    for (const name of ["notes.md", "notes.MARKDOWN", "draft.txt", "book.docx", "scan.PDF"]) {
      expect(isImportable(new File(["content"], name))).toBe(true);
    }
    expect(isImportable(new File(["content"], "image.png"))).toBe(false);
  });

  it("converts plain text into an importable page document", async () => {
    const imported = await readFile(new File(["A first paragraph.\n\nA second paragraph."], "Draft.txt"));
    expect(imported.title).toBe("Draft");
    expect(imported.html).toContain("A first paragraph.");
    expect(imported.suggestedKind).toBe("note");
  });

  it("keeps longer Markdown imports as pages", async () => {
    const imported = await readFile(new File(["# Heading\n\n" + "A paragraph. ".repeat(300)], "Long.md"));
    expect(imported.title).toBe("Long");
    expect(imported.html).toContain("<h1>Heading</h1>");
    expect(imported.suggestedKind).toBe("page");
  });
});
