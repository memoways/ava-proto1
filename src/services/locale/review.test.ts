// @vitest-environment node
import { describe, expect, it } from "vitest";
import { UI_TEXT_KEYS, frenchUiText } from "./catalog";
import { exportReviewCsv, exportReviewJson, parseCsv, parseReviewImport, publicationCheck } from "./review";
import { draftRow, translationEditorLines, type TranslationRow } from "./translations";

/** A validated English row that keeps the French markers, so it passes the placeholder check. */
function validated(key: (typeof UI_TEXT_KEYS)[number], environmentId = "prod"): TranslationRow {
  const markers = frenchUiText(key).match(/\{[a-zA-Z]+\}/g) ?? [];
  const value = ["EN", ...markers].join(" ");
  return { ...draftRow({ key, locale: "en", environmentId, value, origin: "human" }), status: "validated" };
}

const allValidated = (environmentId = "prod") => UI_TEXT_KEYS.map((key) => validated(key, environmentId));

describe("publication gate (lot M3b)", () => {
  it("accepts a language only when every text is validated and current", () => {
    expect(publicationCheck(allValidated(), "en", "prod")).toMatchObject({ ok: true, reason: "" });
  });

  it("refuses missing, draft, reviewed and stale texts, and says how many", () => {
    const rows = allValidated();
    rows[0] = { ...rows[0], status: "draft" };
    rows[1] = { ...rows[1], status: "reviewed" };
    rows[2] = { ...rows[2], source_hash: "old" };
    const check = publicationCheck(rows.slice(0, -1), "en", "prod");
    expect(check.ok).toBe(false);
    expect(check.notValidated).toEqual([UI_TEXT_KEYS[0], UI_TEXT_KEYS[1], UI_TEXT_KEYS.at(-1)]);
    expect(check.stale).toEqual([UI_TEXT_KEYS[2]]);
    expect(check.reason).toBe(`Anglais ne peut pas être publique : 3 texte(s) non validé(s) et 1 périmé(s) sur ${UI_TEXT_KEYS.length} dans le volet Traductions.`);
  });

  it("judges the environment: a sandbox inherits production, its own draft blocks it", () => {
    expect(publicationCheck(allValidated("prod"), "en", "sandbox-benoit").ok).toBe(true);
    const own = { ...draftRow({ key: "welcome.start", locale: "en", environmentId: "sandbox-benoit", value: "Go", origin: "human" }) };
    expect(publicationCheck([...allValidated("prod"), own], "en", "sandbox-benoit").notValidated).toEqual(["welcome.start"]);
    expect(publicationCheck([...allValidated("prod"), own], "en", "prod").ok).toBe(true);
  });

  it("an empty language is refused", () => {
    expect(publicationCheck([], "de", "prod").notValidated).toHaveLength(UI_TEXT_KEYS.length);
  });
});

describe("reviewer export and import (lot M3b)", () => {
  const rows = [
    { ...draftRow({ key: "welcome.start", locale: "en", environmentId: "prod", value: "Start", origin: "human" }), status: "validated" as const },
  ];
  const lines = translationEditorLines(rows, "en", "prod");

  it("exports every key with screen, French, translation and status", () => {
    const csv = parseCsv(exportReviewCsv(lines));
    expect(csv[0]).toEqual(["clé", "écran", "français", "traduction", "statut"]);
    expect(csv).toHaveLength(UI_TEXT_KEYS.length + 1);
    expect(csv.find((cells) => cells[0] === "welcome.start")).toEqual(["welcome.start", expect.any(String), "Commencer", "Start", "Validé"]);
    const json = JSON.parse(exportReviewJson(lines));
    expect(json.find((line: { "clé": string }) => line["clé"] === "briefing.step")).toMatchObject({ "français": "Étape {current} sur {total}", traduction: "", statut: "Manquant" });
  });

  it("keeps quotes, commas and line breaks through a CSV round trip", () => {
    expect(parseCsv('a,b\r\n"x, ""y""\nz",w\n')).toEqual([["a", "b"], ['x, "y"\nz', "w"]]);
    expect(() => parseCsv('"open')).toThrow("guillemet");
  });

  it("imports CSV as drafts with origin import, whatever the status column says", () => {
    const file = [
      "clé,écran,français,traduction,statut",
      "welcome.title,Accueil,Où est Ava ?,Where is Ava?,Validé",
      "welcome.start,Accueil,Commencer,Start,Validé",
      "briefing.step,Briefing,Étape {current} sur {total},Step {current},Validé",
      "welcome.unknown,Accueil,,Hello,",
      "welcome.resume,Accueil,Reprendre la partie,Resume,",
      "film.seen,Film,,,",
    ].join("\n");
    const result = parseReviewImport({ text: file, locale: "en", environmentId: "sandbox-benoit", rows });
    expect(result.rows).toEqual([
      expect.objectContaining({ field: "welcome.title", value: "Where is Ava?", status: "draft", origin: "import", environment_id: "sandbox-benoit", locale: "en", source_text: frenchUiText("welcome.title") }),
    ]);
    expect(result.unchanged).toBe(1);
    expect(result.skipped.map((line) => line.key)).toEqual(["briefing.step", "welcome.unknown", "welcome.resume"]);
  });

  it("imports the JSON export back, and refuses a file without the expected columns", () => {
    const edited = JSON.parse(exportReviewJson(lines)).map((line: Record<string, string>) => (
      line["clé"] === "thanks.title" ? { ...line, traduction: "Thank you", statut: "Validé" } : line
    ));
    const result = parseReviewImport({ text: JSON.stringify(edited), locale: "en", environmentId: "prod", rows });
    expect(result.rows.map((row) => [row.field, row.status, row.origin])).toEqual([["thanks.title", "draft", "import"]]);
    expect(() => parseReviewImport({ text: "key,value\nwelcome.start,Go", locale: "en", environmentId: "prod", rows })).toThrow("Colonnes attendues");
  });
});
