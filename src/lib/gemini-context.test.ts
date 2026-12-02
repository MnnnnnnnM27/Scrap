import { expect, it } from "vitest";
import { isContextQuery, parseContextCommand } from "./gemini-context";
it("recognises the Gemini Context command with topics", () => { expect(parseContextCommand("Gemini Context: Roman history, aqueducts")).toBe("Roman history, aqueducts"); });
it("is case-insensitive", () => { expect(parseContextCommand("gemini context:  space")).toBe("space"); });
it("accepts the shorter Context command", () => { expect(parseContextCommand("Context: design, typography")).toBe("design, typography"); });
it("recognises Context question marks", () => { expect(isContextQuery("Context?")).toBe(true); expect(isContextQuery("Gemini Context?")).toBe(true); });
it("ignores normal questions", () => { expect(parseContextCommand("What is Gemini context?")).toBeNull(); expect(isContextQuery("What is context?")).toBe(false); });
