// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { UI_CATALOG, UI_TEXT_KEYS, fillPlaceholders, isUiTextKey, placeholdersOf, sourceHash, type CatalogEntry } from "./catalog";

const ROOT = join(__dirname, "../../..");

/** JSX spreads a text over lines and writes `&nbsp;`: compare on collapsed spaces. */
function normalized(text: string): string {
  return text.replace(/&nbsp;/g, " ").replace(/[ \t\r\n]+/g, " ");
}

describe("French interface catalogue (lot M3a)", () => {
  const entries = Object.entries(UI_CATALOG) as [string, CatalogEntry][];

  it("has stable, dotted, unique keys and a French text for each", () => {
    expect(UI_TEXT_KEYS.length).toBeGreaterThanOrEqual(30);
    for (const [key, entry] of entries) {
      expect(key).toMatch(/^[a-z]+\.[a-zA-Z]+$/);
      expect(entry.fr.trim()).not.toBe("");
      expect(entry.screen.trim()).not.toBe("");
    }
    expect(new Set(UI_TEXT_KEYS).size).toBe(UI_TEXT_KEYS.length);
  });

  it("matches the screens word for word until they read the catalogue (lot M3b)", () => {
    const drift = entries.filter(([, entry]) => {
      const source = normalized(readFileSync(join(ROOT, entry.file), "utf8"));
      return !source.includes(normalized(entry.match ?? entry.fr));
    }).map(([key]) => key);
    expect(drift).toEqual([]);
  });

  it("fills markers and leaves unknown ones visible", () => {
    expect(placeholdersOf(UI_CATALOG["calling.pickingUp"].fr)).toEqual(["name"]);
    expect(fillPlaceholders("{name} décroche…", { name: "Max" })).toBe("Max décroche…");
    expect(fillPlaceholders("{name} décroche…")).toBe("{name} décroche…");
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
