// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { UI_CATALOG, UI_TEXT_KEYS, fillPlaceholders, isUiTextKey, placeholdersOf, sourceHash, type CatalogEntry } from "./catalog";

const ROOT = join(__dirname, "../../..");

describe("French interface catalogue (lots M3a and M3b)", () => {
  const entries = Object.entries(UI_CATALOG) as [string, CatalogEntry][];

  it("has stable, dotted, unique keys and a French text for each", () => {
    expect(UI_TEXT_KEYS.length).toBeGreaterThanOrEqual(150);
    for (const [key, entry] of entries) {
      expect(key).toMatch(/^[a-z][a-zA-Z0-9]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$/);
      expect(entry.fr.trim()).not.toBe("");
      expect(entry.screen.trim()).not.toBe("");
    }
    expect(new Set(UI_TEXT_KEYS).size).toBe(UI_TEXT_KEYS.length);
  });

  // Lot M3b: the word-for-word check of lot M3a is replaced, screen by screen, by
  // two checks: each screen calls its keys (here), and the French render is the
  // one players saw before lot M3b, character for character (`frenchScreens.test.tsx`).
  it("is read by key in the file that shows each text", () => {
    const notCalled = entries.filter(([key, entry]) => {
      const source = readFileSync(join(ROOT, entry.file), "utf8");
      return !source.includes(`"${key}"`);
    }).map(([key]) => key);
    expect(notCalled).toEqual([]);
  });

  it("is no longer written in the screens: no catalogue sentence left as a literal", () => {
    const files = [...new Set(entries.map(([, entry]) => entry.file))];
    const sentences = entries.map(([, entry]) => entry.fr).filter((text) => text.length >= 25 && !text.includes("{"));
    const left = files.flatMap((file) => {
      const source = readFileSync(join(ROOT, file), "utf8").replace(/&nbsp;/g, " ").replace(/[ \t\r\n]+/g, " ");
      return sentences.filter((text) => source.includes(text)).map((text) => `${file}: ${text}`);
    });
    expect(left).toEqual([]);
  });

  it("fills markers and leaves unknown ones visible", () => {
    expect(placeholdersOf(UI_CATALOG["calling.pickingUp"].fr)).toEqual(["name"]);
    expect(placeholdersOf(UI_CATALOG["briefing.step"].fr)).toEqual(["current", "total"]);
    expect(fillPlaceholders("{name} décroche…", { name: "Max" })).toBe("Max décroche…");
    expect(fillPlaceholders("{name} décroche…")).toBe("{name} décroche…");
    // A value is inserted as is, never read again as a marker.
    expect(fillPlaceholders("« {text} »", { text: "{name}" })).toBe("« {name} »");
  });

  it("fingerprints a source so that any change shows", () => {
    expect(sourceHash("Commencer")).toBe(sourceHash("Commencer"));
    expect(sourceHash("Commencer")).not.toBe(sourceHash("Commencer "));
    expect(sourceHash("Commencer")).toMatch(/^[0-9a-f]{1,14}$/);
  });

  it("recognises only catalogue keys", () => {
    expect(isUiTextKey("welcome.start")).toBe(true);
    expect(isUiTextKey("welcome.unknown")).toBe(false);
    expect(isUiTextKey("toString")).toBe(false);
  });
});
