import type { Extensions } from "@tiptap/core";
import { Callout, PageLink } from "./workspace-nodes";
import { Details, DetailsContent, DetailsSummary } from "@tiptap/extension-details";
import StarterKit from "@tiptap/starter-kit";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { FontFamily, FontSize, TextStyle } from "@tiptap/extension-text-style";
import TextAlign from "@tiptap/extension-text-align";
import Placeholder from "@tiptap/extension-placeholder";
import { Table, TableCell, TableHeader, TableRow } from "@tiptap/extension-table";
import Image from "@tiptap/extension-image";
import { Focus } from "@tiptap/extensions";
import Collaboration from "@tiptap/extension-collaboration";
import type * as Y from "yjs";
import type { DocKind } from "./scrap-types";

export function buildExtensions(kind: DocKind, placeholder = true, collaborative = false, document?: Y.Doc) {
  const base: Extensions = [
    StarterKit.configure({
      heading: { levels: kind === "note" ? [1, 2] : [1, 2, 3, 4, 5, 6] },
      link: { openOnClick: false },
      undoRedo: collaborative ? false : {},
    }),
    Callout, PageLink, Details.configure({ persist: true }), DetailsSummary, DetailsContent,
    TaskList,
    TaskItem.configure({ nested: true }),
    TextStyle,
    FontFamily,
    FontSize,
    TextAlign.configure({ types: ["heading", "paragraph"] }),
    Table.configure({ resizable: false }),
    TableRow,
    TableHeader,
    TableCell,
    Image.configure({ allowBase64: true }),
    Focus.configure({ className: "has-focus", mode: "shallowest" }),
  ];
  if (collaborative && document) base.push(Collaboration.configure({ document, field: "default" }));
  if (placeholder) {
    base.push(
      Placeholder.configure({
        placeholder: kind === "note" ? "Jot something down…" : "Start writing…",
      }) as never,
    );
  }
  return base;
}
