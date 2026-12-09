// @vitest-environment node
import { describe, expect, it } from "vitest";
import { UI_TEXT_KEYS, frenchUiText, sourceHash } from "./catalog";
import { characterLineField, characterLineRow } from "./characterLines";
import {
  BLOCKING_GATE_SCOPES,
  nonBlockingGapMessage,
  publicGateGapMessage,
  publicGateGaps,
  publicationGateReport,
  publicationGateReports,
  type GateSource,
  type PublicationGateInputs,
} from "./publicationGate";
import { questionnaireLineField, questionnaireLineRow } from "./questionnaireLines";
import { publicationCheck } from "./review";
import { defaultLocaleSettings } from "./settings";
import { draftRow, type TranslationRow } from "./translations";

function uiRow(key: (typeof UI_TEXT_KEYS)[number], status: TranslationRow["status"] = "validated"): TranslationRow {
  const markers = frenchUiText(key).match(/\{[a-zA-Z]+\}/g) ?? [];
  return { ...draftRow({ key, locale: "en", value: ["EN", ...markers].join(" "), origin: "human" }), status };
}

const MAX_LINE = "C’est bien Max. Reprenons.";
const QUESTION = "Qu'avez-vous ressenti ?";
const maxSource: GateSource = { scope: "character", entity_id: "max", field: characterLineField(MAX_LINE), french: MAX_LINE, label: "Max" };
const questionSource: GateSource = { scope: "questionnaire", entity_id: "question", field: questionnaireLineField(QUESTION), french: QUESTION, label: "Q" };
const videoSource: GateSource = { scope: "video", entity_id: "notion-1", field: `title.${sourceHash("Le port")}`, french: "Le port", label: "Le port — Titre" };

function inputs(overrides: Partial<PublicationGateInputs> = {}): PublicationGateInputs {
  return {
    ui: { sources: [], rows: UI_TEXT_KEYS.map((key) => uiRow(key)) },
    character: { sources: [maxSource], rows: [{ ...characterLineRow({ character: "max", french: MAX_LINE, locale: "en", value: "It's Max.", origin: "llm" }), status: "validated" }] },
    questionnaire: { sources: [questionSource], rows: [{ ...questionnaireLineRow({ french: QUESTION, locale: "en", value: "How did you feel?", origin: "llm" }), status: "validated" }] },
    video: { sources: [videoSource], rows: [] },
    ...overrides,
  };
}

describe("publication gate over time (lot M10b)", () => {
  it("only the screens block « Publique » until Ulrich decides otherwise", () => {
    expect(BLOCKING_GATE_SCOPES).toEqual(["ui"]);
  });

  it("counts every scope: validated, drafts, stale and missing", () => {
    const report = publicationGateReport(inputs(), "en");
    const byScope = Object.fromEntries(report.scopes.map((scope) => [scope.scope, scope]));
    expect(byScope.ui).toMatchObject({ total: UI_TEXT_KEYS.length, validated: UI_TEXT_KEYS.length, ok: true, blocking: true });
    expect(byScope.character).toMatchObject({ total: 1, validated: 1, ok: true, blocking: false });
    expect(byScope.video).toMatchObject({ total: 1, missing: 1, ok: false, blocking: false });
    expect(report).toMatchObject({ ok: true, unknown: false, complete: false });
  });

  it("agrees with the M3b gate on the screens", () => {
    const rows = UI_TEXT_KEYS.map((key, index) => uiRow(key, index < 3 ? "draft" : "validated"));
    rows[5] = { ...rows[5], source_hash: "old" };
    const report = publicationGateReport(inputs({ ui: { sources: [], rows } }), "en");
    const ui = report.scopes.find((scope) => scope.scope === "ui")!;
    const check = publicationCheck(rows, "en");
    expect(ui.problems.map((item) => item.source.field)).toEqual([...new Set([...check.notValidated, ...check.stale])]);
    expect(ui).toMatchObject({ draft: 3, stale: 1, ok: false });
    expect(report.ok).toBe(check.ok);
  });

  it("a draft scripted line or question is reported, not blocking", () => {
    const report = publicationGateReport(inputs({
      character: { sources: [maxSource], rows: [characterLineRow({ character: "max", french: MAX_LINE, locale: "en", value: "It's Max.", origin: "llm" })] },
    }), "en");
    expect(report.ok).toBe(true);
    expect(report.scopes.find((scope) => scope.scope === "character")).toMatchObject({ draft: 1, ok: false });
    expect(nonBlockingGapMessage(report)).toBe("Hors porte aujourd'hui (non bloquant) — répliques scriptées : 1 non validé(s) ; textes vidéo : 1 non validé(s).");
  });

  it("a flagged or outdated source counts as stale", () => {
    const row = { ...questionnaireLineRow({ french: QUESTION, locale: "en", value: "Feel?", origin: "llm" }), status: "validated" as const, stale: true };
    const report = publicationGateReport(inputs({ questionnaire: { sources: [questionSource], rows: [row] } }), "en");
    expect(report.scopes.find((scope) => scope.scope === "questionnaire")).toMatchObject({ validated: 1, stale: 1, ok: false });
  });

  it("ignores other languages and repeated sources", () => {
    const german = { ...characterLineRow({ character: "max", french: MAX_LINE, locale: "de", value: "Max hier.", origin: "llm" }), status: "validated" as const };
    const report = publicationGateReport(inputs({ character: { sources: [maxSource, maxSource], rows: [german] } }), "en");
    expect(report.scopes.find((scope) => scope.scope === "character")).toMatchObject({ total: 1, missing: 1 });
  });

  it("an unreadable blocking scope leaves the gate unknown, never « conforme »", () => {
    const report = publicationGateReport(inputs({ ui: null }), "en");
    expect(report).toMatchObject({ ok: false, unknown: true, complete: false });
    expect(report.scopes[0]).toMatchObject({ readable: false, total: 0 });
    expect(nonBlockingGapMessage(publicationGateReport(inputs({ video: null }), "en"))).toContain("Illisible : textes vidéo.");
  });
});

describe("public language whose gate would fail today (lot M10b)", () => {
  const draftVoice = () => UI_TEXT_KEYS.map((key) => uiRow(key, key.startsWith("voiceQuestionnaire.") ? "draft" : "validated"));

  it("signals English public while the gate would refuse it, with the texts in cause", () => {
    const reports = publicationGateReports(inputs({ ui: { sources: [], rows: draftVoice() } }));
    const gaps = publicGateGaps({ ...defaultLocaleSettings(), en: "public" }, reports);
    expect(gaps.map((gap) => gap.locale)).toEqual(["en"]);
    const drafts = UI_TEXT_KEYS.filter((key) => key.startsWith("voiceQuestionnaire."));
    expect(gaps[0].blockingProblems.map((item) => item.source.field)).toEqual(drafts);
    expect(gaps[0].otherProblems.map((item) => item.source.scope)).toEqual(["video"]);
    expect(publicGateGapMessage(gaps[0])).toBe(
      `Anglais est « Publique » ici, mais la porte la refuserait aujourd'hui (écrans : ${drafts.length} non validé(s)). `
      + "Un texte non validé s'affiche en français aux joueurs. Le statut n'est pas modifié automatiquement.",
    );
  });

  it("says nothing for a sandbox language, a clean gate or an unreadable one", () => {
    const failing = publicationGateReports(inputs({ ui: { sources: [], rows: draftVoice() } }));
    expect(publicGateGaps({ ...defaultLocaleSettings(), en: "sandbox" }, failing)).toEqual([]);
    expect(publicGateGaps({ ...defaultLocaleSettings(), en: "public" }, publicationGateReports(inputs()))).toEqual([]);
    expect(publicGateGaps({ ...defaultLocaleSettings(), en: "public" }, publicationGateReports(inputs({ ui: null })))).toEqual([]);
  });
});
