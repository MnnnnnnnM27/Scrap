import { describe, expect, it, vi } from "vitest";
import { Document, Packer, Paragraph } from "docx";

const { getDocument } = vi.hoisted(() => ({ getDocument: vi.fn() }));
vi.mock("pdfjs-dist", () => ({ GlobalWorkerOptions: { workerSrc: "" }, getDocument }));
vi.mock("pdfjs-dist/build/pdf.worker.min.mjs?url", () => ({ default: "/mock-pdf-worker.mjs" }));

import { isImportable, readFile } from "./file-import";

describe("document imports", () => {
  it("recognizes supported document extensions case-insensitively", () => {
    for (const name of ["notes.md", "notes.MARKDOWN", "draft.txt", "book.docx", "scan.PDF"]) {
      expect(isImportable(new File(["content"], name))).toBe(true);
    }
    expect(isImportable(new File(["content"], "image.png"))).toBe(false);
  });

  it("converts plain text into an importable note", async () => {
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

  it("extracts text from a real DOCX document", async () => {
    const bytes = await Packer.toBuffer(new Document({
      sections: [{ children: [new Paragraph("DOCX import works")] }],
    }));
    const imported = await readFile(new File([new Uint8Array(bytes)], "Manuscript.docx"));
    expect(imported.title).toBe("Manuscript");
    expect(imported.html).toContain("DOCX import works");
    expect(imported.suggestedKind).toBe("page");
  });

  it("extracts text and page count from a PDF", async () => {
    getDocument.mockReturnValue({
      promise: Promise.resolve({
        numPages: 2,
        getPage: async () => ({
          getTextContent: async () => ({
            items: [{ str: "PDF import works", transform: [1, 0, 0, 10, 10, 100], height: 10 }],
          }),
        }),
      }),
    });
    const imported = await readFile(new File(["mock-pdf"], "Scan.pdf"));
    expect(imported.title).toBe("Scan");
    expect(imported.html).toContain("PDF import works");
    expect(imported.suggestedKind).toBe("page");
  });
});
