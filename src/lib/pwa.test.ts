import { describe, expect, it } from "vitest";
import { isPreviewHost } from "./pwa";

describe("offline launch host guard", () => {
  it("recognizes Lovable preview domains", () => {
    expect(isPreviewHost("id-preview--abc.lovable.app")).toBe(true);
    expect(isPreviewHost("preview--abc.gpt-eng.com")).toBe(true);
    expect(isPreviewHost("project--abc-dev.lovable.app")).toBe(true);
  });

  it("does not mistake a normal custom domain for a preview", () => {
    expect(isPreviewHost("scrap.example.com")).toBe(false);
    expect(isPreviewHost("example.com")).toBe(false);
  });
});
