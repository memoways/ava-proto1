import { describe, expect, it } from "vitest";
import {
  buildMemoryDraftMessages,
  describeCinematic,
  namesInTitle,
  parseMemoryDraft,
  parseSouvenirHeading,
  renderMemoryDraft,
  souvenirCatalogue,
  souvenirsForVideo,
} from "./cinematicMemoryDraft";

// Real headings of the Base Caractères (read through the RAG index, 12 Dec 2026).
const HEADINGS = [
  "SOUVENIR MAX J-1.15 / devant le chalet / jour — Ava, déjà garçon, était en train de contaminer Emma : vous seriez une famille de mecs",
  "SOUVENIR EMMA J-1.14 / devant le chalet / jour — Léo prend le fusil à Max, et tu prends Ava (déjà garçon) dans tes bras et te contamines également",
  "SOUVENIR MAX J-4.10 / dans la vieille voiture / jour — Le thermos encore chaud sous le siège : tu décides de ne rien dire à Emma",
  "SOUVENIR MAX J-3.02 / annexe au chalet / jour — Tu avoues le thermos à Emma",
  "SOUVENIR EMMA J-3.01 / forêt près du chalet / jour — Dans la forêt avec Ava : pas de réseau, et « Mona adore être un garçon »",
  "SOUVENIR MAX J-5.06 / route de montagne / fin de journée et nuit — Le changement de roue sous la pluie, la radio, un homme dans les phares",
  "SOUVENIR EMMA M-1.01 — Écoles à distance, camps de quarantaine, et le langage de la protection",
  "SOUVENIR MAX permanent.03 — Mona, ton aînée",
];
const catalogue = souvenirCatalogue(HEADINGS);
const EMOTIONS = ["peur", "tristesse", "désarroi", "culpabilité", "solitude"];

const video = (title: string, characters: string[], extra: Partial<{ context: string; aiDescription: string }> = {}) => ({
  id: `id-${title}`, notionId: "40b62322-e595-805c-8a94-dff653d8c71a", title, characters,
  context: extra.context ?? "", description: "", aiDescription: extra.aiDescription ?? "Un homme barbu dans l'herbe.",
});

describe("souvenir headings", () => {
  it("reads reference, day, place, time and title", () => {
    expect(parseSouvenirHeading(HEADINGS[0])).toEqual({
      ref: "max:J-1.15", character: "max", day: "J-1", place: "devant le chalet", time: "jour",
      title: "Ava, déjà garçon, était en train de contaminer Emma : vous seriez une famille de mecs",
    });
    expect(parseSouvenirHeading("### SOUVENIR EMMA M-1.01 — Écoles à distance")).toMatchObject({
      ref: "emma:M-1.01", day: "M-1", place: null, time: null, title: "Écoles à distance",
    });
    expect(parseSouvenirHeading(HEADINGS[7])).toMatchObject({ ref: "max:permanent.03", day: null, title: "Mona, ton aînée" });
    expect(parseSouvenirHeading("SOUVENIR J-1.11")).toBeNull();
  });

  it("orders the catalogue in story order per character, without duplicates", () => {
    const refs = souvenirCatalogue([...HEADINGS, HEADINGS[0]]).map((entry) => entry.ref);
    expect(refs).toEqual(["emma:M-1.01", "emma:J-3.01", "emma:J-1.14", "max:permanent.03", "max:J-5.06", "max:J-4.10", "max:J-3.02", "max:J-1.15"]);
  });
});

describe("whose memories are offered", () => {
  it("follows « Personnages » and the names of the title; Ava, Léo or Tous get both", () => {
    const characters = (title: string, keys: string[]) => [...new Set(souvenirsForVideo({ title, characters: keys }, catalogue).map((entry) => entry.character))];
    expect(characters("Max s'effondre fin du film", ["max"])).toEqual(["max"]);
    expect(characters("Emma regard feu avec Max", ["max", "emma"])).toEqual(["emma", "max"]);
    expect(characters("Max et Emma lueur de bougie", ["max"])).toEqual(["emma", "max"]);
    expect(characters("Biche arrive", ["all"])).toEqual(["emma", "max"]);
    expect(characters("Leo regarde video smartphone", ["leo"])).toEqual(["emma", "max"]);
  });

  it("reads people in the title", () => {
    expect(namesInTitle("Max, Emma et Leo figés avec coup de feu")).toEqual(["Max", "Emma", "Léo"]);
    expect(namesInTitle("La biche sort du bois")).toEqual(["animal"]);
    expect(namesInTitle("Jeune fille figée")).toEqual([]);
  });

  it("puts the list, the context and the feedback in the request", () => {
    const [system, user] = buildMemoryDraftMessages(video("Max s'effondre fin du film", ["max"], { context: "Max sait qu'il a perdu toutes les femmes de sa famille" }), souvenirsForVideo({ title: "Max", characters: ["max"] }, catalogue), EMOTIONS, ["réclamée ici par un testeur (joueur : « effondré »)"]);
    expect(system.content).toContain("peur, tristesse");
    expect(user.content).toContain("max:J-1.15 | J-1 | devant le chalet | jour | Ava, déjà garçon");
    expect(user.content).not.toContain("emma:");
    expect(user.content).toContain("Contexte écrit par l'équipe : Max sait");
    expect(user.content).toContain("réclamée ici par un testeur");
  });
});

describe("parseMemoryDraft", () => {
  it("keeps listed references and values, drops and reports the rest", () => {
    const answer = '```json\n{"memory_refs":["MAX:j-1.15","max:J-9.99","max:J-1.15"],"ambiance":true,"emotions":["Désarroi","joie"],"on_screen":["max","Peter"],"confidence":"sûr","basis":"Contexte","reason":"Le contexte dit la perte."}\n```';
    const copied = '{"memory_refs":["max:J-4.10 | J-4 | dans la vieille voiture | jour | Le thermos"],"on_screen":["Max","aucun personnage"]}';
    expect(parseMemoryDraft(copied, catalogue, EMOTIONS)).toMatchObject({ memoryRefs: ["max:J-4.10"], rejectedRefs: [] });
    expect(describeCinematic(video("Max avec la voiture qui s'ouvre", ["max"]), parseMemoryDraft(copied, catalogue, EMOTIONS), catalogue).onScreen.value).toEqual(["Max"]);
    expect(parseMemoryDraft(answer, catalogue, EMOTIONS)).toEqual({
      memoryRefs: ["max:J-1.15"], rejectedRefs: ["max:J-9.99"], ambiance: true, emotions: ["désarroi"], onScreen: ["Max"],
      confidence: "sûr", basis: "contexte", reason: "Le contexte dit la perte.",
    });
  });

  it("defaults to uncertain and rejects an unreadable answer", () => {
    expect(parseMemoryDraft('{"memory_refs":[]}', catalogue, EMOTIONS)).toMatchObject({ confidence: "à vérifier", basis: "description IA", ambiance: false });
    expect(parseMemoryDraft("désolé", catalogue, EMOTIONS)).toBeNull();
    expect(parseMemoryDraft("{oops}", catalogue, EMOTIONS)).toBeNull();
  });
});

describe("describeCinematic", () => {
  const draft = (extra: Partial<NonNullable<ReturnType<typeof parseMemoryDraft>>>) => ({
    memoryRefs: [], rejectedRefs: [], ambiance: false, emotions: ["désarroi"], onScreen: [], confidence: "sûr" as const,
    basis: "contexte", reason: "", ...extra,
  });

  it("Max s'effondre: day and place come from the memory, surely", () => {
    const entry = describeCinematic(video("Max s'effondre fin du film", ["max"]), draft({ memoryRefs: ["max:J-1.15"] }), catalogue);
    expect(entry.memoryRefs).toMatchObject({ value: ["max:J-1.15"], check: false });
    expect(entry.day).toMatchObject({ value: "J-1", source: "jour du souvenir max:J-1.15", check: false });
    expect(entry.place).toMatchObject({ value: "devant le chalet", check: false });
    expect(entry.onScreen).toMatchObject({ value: ["Max"], source: "titre", check: false });
    expect(entry.kinds).toEqual(["souvenir"]);
  });

  it("thermos: several days give the earliest, flagged; several places are flagged", () => {
    const entry = describeCinematic(video("Max avec la voiture qui s'ouvre", ["max"]), draft({ memoryRefs: ["max:J-3.02", "max:J-4.10"] }), catalogue);
    expect(entry.day).toMatchObject({ value: "J-4", check: true });
    expect(entry.day.note).toContain("J-4, J-3");
    expect(entry.place.check).toBe(true);
  });

  it("an uncertain link marks memory, day and place to check; people added from the description too", () => {
    const entry = describeCinematic(video("Emma cherche reception avec brouillard", ["emma"]), draft({ memoryRefs: ["emma:J-3.01"], confidence: "à vérifier", onScreen: ["Emma", "Ava"] }), catalogue);
    expect([entry.memoryRefs.check, entry.day.check, entry.place.check]).toEqual([true, true, true]);
    expect(entry.onScreen).toMatchObject({ value: ["Emma", "Ava"], source: "titre, plus description IA", check: true });
  });

  it("a video testers spoke about is always re-read, even when the model is sure (Emma regard feu: 0 here, 5 there)", () => {
    const entry = describeCinematic(video("Emma regard feu avec Max", ["max", "emma"]), draft({ memoryRefs: ["max:J-1.15"] }), catalogue, { feedback: 2 });
    expect(entry.memoryRefs).toMatchObject({ check: true, note: "2 retour(s) de testeur sur cette vidéo : relire avec eux" });
    expect(entry.day.check).toBe(true);
    expect(describeCinematic(video("Emma a peur", ["emma"]), draft({ confidence: "à vérifier", basis: "titre" }), catalogue).memoryRefs.check).toBe(false);
    expect(describeCinematic(video("Emma a peur", ["emma"]), draft({}), catalogue, { feedback: 1 }).memoryRefs.check).toBe(true);
  });

  it("no memory is an abstract ambiance, with no day nor place", () => {
    const entry = describeCinematic(video("Biche arrive", ["all"]), draft({ basis: "description IA", onScreen: ["animal"] }), catalogue);
    expect(entry.kinds).toEqual(["ambiance"]);
    expect([entry.day.value, entry.place.value]).toEqual([null, null]);
    expect(entry.ambiance).toMatchObject({ value: true, check: false });
    expect(entry.memoryRefs.check).toBe(false);
  });

  it("a memory that may also be an ambiance is both, to confirm; no answer stays to fill by hand", () => {
    expect(describeCinematic(video("Max s'effondre fin du film", ["max"]), draft({ memoryRefs: ["max:J-1.15"], ambiance: true }), catalogue))
      .toMatchObject({ kinds: ["souvenir", "ambiance"], ambiance: { value: true, check: true } });
    const empty = describeCinematic(video("Jeune fille figée", ["all"]), null, catalogue);
    expect(empty.memoryRefs).toMatchObject({ value: [], check: true, source: "pas de réponse" });
    expect(empty.onScreen.check).toBe(true);
  });
});

describe("renderMemoryDraft", () => {
  it("orders by day of the story, flags what to check, and never claims a write", () => {
    const d = (refs: string[], extra: Record<string, unknown> = {}) => ({
      memoryRefs: refs, rejectedRefs: [], ambiance: false, emotions: ["peur"], onScreen: [], confidence: "sûr" as const, basis: "titre", reason: "Le titre le dit.", ...extra,
    });
    const entries = [
      describeCinematic(video("Biche arrive", ["all"]), d([], { onScreen: ["animal"] }), catalogue),
      describeCinematic(video("Max s'effondre fin du film", ["max"]), d(["max:J-1.15"]), catalogue),
      describeCinematic(video("Max avec la voiture qui s'ouvre", ["max"]), d(["max:J-4.10"], { rejectedRefs: ["max:J-9.9"] }), catalogue),
    ];
    const text = renderMemoryDraft({
      date: "2026-12-12T10:00:00Z", code: "abc", model: "m", costUsd: 0.01, emotions: EMOTIONS, entries,
      souvenirs: Object.fromEntries(catalogue.map((entry) => [entry.ref, entry.title])),
    });
    const order = ["Max avec la voiture", "Max s'effondre", "Biche arrive"].map((title) => text.indexOf(`| [${title}`));
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(order.every((index) => index > 0)).toBe(true);
    expect(text).toContain("Rien n'est écrit dans Notion");
    expect(text).toContain("3 cinématiques ; 2 reliées à au moins un souvenir, 1 sans souvenir");
    expect(text).toContain("`max:J-4.10` : Le thermos encore chaud");
    expect(text).toContain("Références inconnues écartées : max:J-9.9");
    expect(text).toContain("| (ambiance) |");
  });
});
