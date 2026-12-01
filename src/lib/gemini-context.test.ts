import { expect, it } from "vitest";
import { parseContextCommand } from "./gemini-context";
it("recognises the Gemini Context command with topics", () => { expect(parseContextCommand("Gemini Context: Roman history, aqueducts")).toBe("Roman history, aqueducts"); });
it("is case-insensitive", () => { expect(parseContextCommand("gemini context:  space")).toBe("space"); });
it("ignores normal questions", () => { expect(parseContextCommand("What is Gemini context?")).toBeNull(); });
