import { describe, expect, it } from "vitest";
import { isFramedByStranger, renderFramedNotice } from "./frameGuard";

const PUBLIC = "https://www.experience.ou-est-ava.com";

function win(origin: string, framed: boolean, topOrigin?: string) {
  const self = {};
  const top = framed
    ? topOrigin ? { location: { origin: topOrigin } } : { get location(): never { throw new Error("cross-origin"); } }
    : self;
  return { location: { hostname: new URL(origin).hostname, origin }, self, top };
}

describe("frame guard (audit lot A3c, I10)", () => {
  it("lets the page run on its own", () => {
    expect(isFramedByStranger(win(PUBLIC, false))).toBe(false);
  });

  it("stops the public site in another site's frame", () => {
    expect(isFramedByStranger(win(PUBLIC, true))).toBe(true);
    expect(isFramedByStranger(win(PUBLIC, true, "https://example.com"))).toBe(true);
  });

  it("accepts a frame from a public address of Ava", () => {
    expect(isFramedByStranger(win(PUBLIC, true, "https://experience.ou-est-ava.com"))).toBe(false);
  });

  it("leaves the Lovable preview and local development alone", () => {
    for (const origin of ["https://ava-proto1.lovable.app", "https://id-preview--x.lovable.app", "http://localhost:8080"]) {
      expect(isFramedByStranger(win(origin, true))).toBe(false);
    }
  });

  it("shows only a link to the page in its own tab", () => {
    const root = document.createElement("div");
    renderFramedNotice(root, `${PUBLIC}/`);
    const link = root.querySelector("a")!;
    expect(link.target).toBe("_blank");
    expect(link.rel).toBe("noopener");
    expect(root.children).toHaveLength(1);
  });
});
