/**
 * Cinematics-souvenirs plan, lot 2: pure rules of the description draft (memories, day of the film, place, people
 * on screen, emotions, ambiance) proposed for each cinematic and checked by Ulrich or Romed before they copy it into
 * « Vidéos AVA » themselves. Nothing here writes anywhere and nothing here changes which video is chosen.
 *
 * The model only picks memories from the characters' own list (their « ### SOUVENIR » headings) and emotions from
 * the proposed list. Day and place are never asked to the model: they are read from the chosen memories' headings.
 * Every value says where it comes from and is marked « à vérifier » when it is uncertain.
 */
import { foldCharacterName } from "@/services/characterRegistry";
import {
  cinematicKinds,
  compareFilmDays,
  memoryRefDay,
  parseVideoMemoryRefs,
  type CinematicKind,
} from "../../supabase/functions/_shared/videoMetadata";

export interface SouvenirEntry {
  /** `max:J-1.11` */
  ref: string;
  character: string;
  /** `J-1`, `aujourd'hui`; null for permanent memories and older periods without a day. */
  day: string | null;
  place: string | null;
  /** « jour », « nuit », « fin de journée ». */
  time: string | null;
  title: string;
}

const HEADING = /^(?:#+\s*)?SOUVENIR\s+\S+\s+\S+\s*(.*)$/iu;

/**
 * Reads « SOUVENIR MAX J-1.11 / devant le chalet / jour — Les boîtes de conserve… ».
 * Null when the heading names no memory reference.
 */
export function parseSouvenirHeading(heading: string): SouvenirEntry | null {
  const line = heading.trim();
  const [ref] = parseVideoMemoryRefs(line).refs;
  const rest = ` ${HEADING.exec(line)?.[1] ?? ""}`;
  if (!ref) return null;
  const dash = rest.search(/\s[—–]\s/);
  const head = dash >= 0 ? rest.slice(0, dash) : rest;
  const title = (dash >= 0 ? rest.slice(dash).replace(/^\s[—–]\s/, "") : "").trim();
  const [place, time] = head.split("/").map((part) => part.trim()).filter(Boolean);
  const plain = head.includes("/") ? "" : head.trim();
  return {
    ref,
    character: ref.slice(0, ref.indexOf(":")),
    day: memoryRefDay(ref),
    place: (head.includes("/") && place) || null,
    time: (head.includes("/") && time) || null,
    title: title || plain,
  };
}

/** One entry per reference, from the souvenir titles of the RAG index (`loadMemoryTexts`), in story order per character. */
export function souvenirCatalogue(titles: Iterable<string>): SouvenirEntry[] {
  const byRef = new Map<string, SouvenirEntry>();
  for (const title of titles) {
    const entry = parseSouvenirHeading(title);
    if (entry && !byRef.has(entry.ref)) byRef.set(entry.ref, entry);
  }
  // Permanent memories (no day) first: they are the background of the story.
  return [...byRef.values()].sort((a, b) =>
    a.character.localeCompare(b.character)
    || (a.day && b.day ? compareFilmDays(a.day, b.day) : Number(Boolean(a.day)) - Number(Boolean(b.day)))
    || a.ref.localeCompare(b.ref, undefined, { numeric: true }));
}

export const ON_SCREEN_NAMES = ["Max", "Emma", "Ava", "Léo", "Mona", "autre personne", "animal", "aucun personnage"] as const;

const NAME_IN_TITLE: Array<[RegExp, string]> = [
  [/\bmax\b/i, "Max"], [/\bemma\b/i, "Emma"], [/\bava\b/i, "Ava"], [/\bl[ée]o\b/i, "Léo"], [/\bmona\b/i, "Mona"],
  [/\b(biche|cerf|faon|chevreuil)\b/i, "animal"],
];

/** People (or an animal) the title names: the team wrote them, so they are the surest « à l'écran » source. */
export function namesInTitle(title: string): string[] {
  return NAME_IN_TITLE.filter(([pattern]) => pattern.test(title)).map(([, name]) => name);
}

export interface MemoryDraftVideo {
  id: string;
  notionId: string | null;
  title: string;
  /** « Personnages »: who may be on the call, not who is visible. */
  characters: string[];
  context: string;
  description: string;
  aiDescription: string;
}

/** Memories of the characters the video belongs to; Ava, Léo or « Tous » → Max and Emma both. */
export function souvenirsForVideo(video: Pick<MemoryDraftVideo, "characters" | "title">, catalogue: readonly SouvenirEntry[]): SouvenirEntry[] {
  const known = new Set(catalogue.map((entry) => entry.character));
  const wanted = new Set([...video.characters, ...namesInTitle(video.title).map(foldCharacterName)].filter((key) => known.has(key)));
  return wanted.size ? catalogue.filter((entry) => wanted.has(entry.character)) : [...catalogue];
}

const souvenirLine = (entry: SouvenirEntry) =>
  `${entry.ref} | ${entry.day ?? "sans jour"} | ${entry.place ?? "—"} | ${entry.time ?? "—"} | ${entry.title}`;

export function buildMemoryDraftMessages(
  video: MemoryDraftVideo,
  souvenirs: readonly SouvenirEntry[],
  emotions: readonly string[],
  notes: readonly string[],
) {
  const system = [
    "Tu décris une courte vidéo sans dialogue (une « cinématique », image onirique) du film AVA.",
    "Elle sera montrée pendant qu'un personnage raconte un souvenir : il faut savoir quel moment de l'histoire elle montre.",
    "1. memory_refs : les souvenirs que la vidéo illustre, recopiés exactement depuis la liste (0 à 4). Seulement si",
    "   la vidéo montre ce moment-là : mêmes personnes, même lieu, même action. Les souvenirs de Max et d'Emma sur un",
    "   même moment portent souvent le même titre : donne les deux quand les deux sont dans la liste.",
    "   Un visage pensif, un animal, du brouillard ou de la fumée sans action datée = aucun souvenir.",
    "2. ambiance : true si la vidéo peut aussi servir d'échappée abstraite dans la tête du personnage, sans",
    "   ancrage dans le temps ni le lieu (une vidéo sans souvenir est toujours une ambiance).",
    `3. emotions (au plus 3), seulement dans : ${emotions.join(", ")}.`,
    `4. on_screen : qui se voit à l'image, seulement dans : ${ON_SCREEN_NAMES.join(", ")}. Le titre nomme souvent`,
    "   les personnes ; la description IA ne connaît pas les noms (« un homme barbu » est souvent Max).",
    "5. confidence : « sûr » si le titre, le contexte ou un retour désigne clairement ce moment, sinon « à vérifier ».",
    "6. basis : la source principale, parmi « titre », « contexte », « description IA », « retour de testeur ».",
    "7. reason : une phrase courte en français simple, qui cite ce qui t'a décidé.",
    "Une liste vide vaut mieux qu'une supposition : une mauvaise vidéo est pire qu'aucune.",
    'Réponds en JSON seul : {"memory_refs":[],"ambiance":false,"emotions":[],"on_screen":[],"confidence":"à vérifier","basis":"titre","reason":""}',
  ].join("\n");
  const user = [
    `Titre : ${video.title}`,
    video.context && `Contexte écrit par l'équipe : ${video.context}`,
    video.aiDescription && `Description IA : ${video.aiDescription}`,
    video.description && `Description : ${video.description}`,
    notes.length ? `Retours de testeurs :\n${notes.map((note) => `- ${note}`).join("\n")}` : "",
    "Souvenirs (référence | jour | lieu | moment | titre) :",
    ...souvenirs.map(souvenirLine),
  ].filter(Boolean).join("\n");
  return [{ role: "system" as const, content: system }, { role: "user" as const, content: user }];
}

export type DraftConfidence = "sûr" | "à vérifier";
export const BASES = ["titre", "contexte", "description IA", "retour de testeur"] as const;

export interface MemoryDraft {
  memoryRefs: string[];
  /** References the model wrote that are not in the characters' list: dropped and shown. */
  rejectedRefs: string[];
  ambiance: boolean;
  emotions: string[];
  onScreen: string[];
  confidence: DraftConfidence;
  basis: string;
  reason: string;
}

const fold = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

/** Keeps listed values only. Null when the answer is not readable. */
export function parseMemoryDraft(answer: string, souvenirs: readonly SouvenirEntry[], emotions: readonly string[]): MemoryDraft | null {
  const body = /\{[\s\S]*\}/.exec(answer)?.[0];
  if (!body) return null;
  let raw: Record<string, unknown>;
  try { raw = JSON.parse(body); } catch { return null; }
  const strings = (value: unknown): string[] => Array.isArray(value) ? value.filter((item): item is string => typeof item === "string" && item.trim() !== "") : [];
  const known = new Map(souvenirs.map((entry) => [entry.ref.toLowerCase(), entry.ref]));
  const memoryRefs: string[] = [];
  const rejectedRefs: string[] = [];
  for (const value of strings(raw.memory_refs)) {
    // The model sometimes copies the whole list line: only its first field is the reference.
    const ref = known.get(value.split(/[|\s]/)[0].trim().toLowerCase().replace("’", "'"));
    if (!ref) rejectedRefs.push(value.split("|")[0].trim());
    else if (!memoryRefs.includes(ref) && memoryRefs.length < 4) memoryRefs.push(ref);
  }
  const pick = (value: unknown, list: readonly string[], max: number) => [...new Set(strings(value)
    .map((item) => list.find((entry) => fold(entry) === fold(item)))
    .filter((item): item is string => Boolean(item)))].slice(0, max);
  const basis = BASES.find((entry) => fold(entry) === fold(String(raw.basis ?? ""))) ?? "description IA";
  return {
    memoryRefs,
    rejectedRefs,
    ambiance: raw.ambiance === true,
    emotions: pick(raw.emotions, emotions, 3),
    onScreen: pick(raw.on_screen, ON_SCREEN_NAMES, 5),
    confidence: fold(String(raw.confidence ?? "")) === "sur" ? "sûr" : "à vérifier",
    basis,
    reason: typeof raw.reason === "string" ? raw.reason.replace(/\s+/g, " ").trim().slice(0, 300) : "",
  };
}

export interface Proposal<T> {
  value: T;
  /** Where the value comes from, in plain words. */
  source: string;
  check: boolean;
  /** Why it must be checked, when it must. */
  note?: string;
}

export interface CinematicDescriptionEntry {
  video: Pick<MemoryDraftVideo, "id" | "notionId" | "title" | "characters">;
  /** Null when the model gave no readable answer: the row stays to be filled by hand. */
  draft: MemoryDraft | null;
  memoryRefs: Proposal<string[]>;
  day: Proposal<string | null>;
  place: Proposal<string | null>;
  onScreen: Proposal<string[]>;
  emotions: Proposal<string[]>;
  ambiance: Proposal<boolean>;
  kinds: CinematicKind[];
  reason: string;
}

const counted = (values: readonly string[]) => {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1]);
};

/** Turns a model draft into checked proposals; day and place come from the memories' own headings. */
export function describeCinematic(
  video: MemoryDraftVideo,
  draft: MemoryDraft | null,
  catalogue: readonly SouvenirEntry[],
  /** Testers rated or asked for this video: their words decide, so the draft is always re-read by a human. */
  options: { feedback?: number } = {},
): CinematicDescriptionEntry {
  const { id, notionId, title, characters } = video;
  const refs = draft?.memoryRefs ?? [];
  const entries = refs.map((ref) => catalogue.find((entry) => entry.ref === ref)).filter((entry): entry is SouvenirEntry => Boolean(entry));
  const basis = draft?.basis ?? "—";
  const feedback = options.feedback ?? 0;
  const unsure = !draft || draft.confidence !== "sûr" || feedback > 0;

  const days = [...new Set(entries.map((entry) => entry.day).filter((day): day is string => Boolean(day)))].sort(compareFilmDays);
  const places = counted(entries.map((entry) => entry.place).filter((place): place is string => Boolean(place)));

  const memoryRefs: Proposal<string[]> = refs.length
    ? {
      value: refs, source: `souvenir du personnage, choisi d'après : ${basis}`, check: unsure,
      ...(unsure ? { note: feedback ? `${feedback} retour(s) de testeur sur cette vidéo : relire avec eux` : "lien incertain" } : {}),
    }
    : {
      value: [], source: draft ? "aucun souvenir précis reconnu" : "pas de réponse",
      // An ambiance is the normal case for a face or a landscape: only flagged when a tester spoke about it,
      // when the model wrote an unknown reference, or when there was no answer.
      check: !draft || feedback > 0 || draft.rejectedRefs.length > 0,
      ...(feedback ? { note: `${feedback} retour(s) de testeur sur cette vidéo` } : {}),
    };

  const day: Proposal<string | null> = days.length
    ? {
      value: days[0], source: `jour du souvenir ${entries.find((entry) => entry.day === days[0])!.ref}`,
      check: unsure || days.length > 1,
      ...(days.length > 1 ? { note: `plusieurs jours : ${days.join(", ")} ; le plus ancien est proposé, les autres sont des récits de ce moment` } : unsure ? { note: "suit le souvenir" } : {}),
    }
    : { value: null, source: "aucun souvenir daté", check: false };

  const place: Proposal<string | null> = places.length
    ? {
      value: places[0][0], source: "lieu du souvenir",
      check: unsure || places.length > 1,
      ...(places.length > 1 ? { note: `plusieurs lieux : ${places.map(([name]) => name).join(", ")}` } : unsure ? { note: "suit le souvenir" } : {}),
    }
    : { value: null, source: "aucun souvenir", check: false };

  const titled = namesInTitle(title);
  const named = [...new Set([...titled, ...(draft?.onScreen ?? [])])];
  const seen = named.length > 1 ? named.filter((name) => name !== "aucun personnage") : named;
  const added = seen.filter((name) => !titled.includes(name));
  const onScreen: Proposal<string[]> = {
    value: seen,
    source: added.length ? (titled.length ? "titre, plus description IA" : "description IA") : "titre",
    // The images were not watched: only names the team wrote in the title are sure.
    check: added.length > 0 || seen.length === 0,
    ...(added.length ? { note: `ajouté d'après la description IA : ${added.join(", ")} (images non regardées)` } : seen.length ? {} : { note: "personne reconnue" }),
  };

  const emotions: Proposal<string[]> = {
    value: draft?.emotions ?? [],
    source: video.context ? "contexte et description IA" : "description IA",
    check: true,
    note: "lecture d'une description, pas des images",
  };

  const anchored = refs.length > 0;
  const ambianceValue = anchored ? draft?.ambiance === true : true;
  const ambiance: Proposal<boolean> = anchored
    ? { value: ambianceValue, source: "modèle", check: ambianceValue, ...(ambianceValue ? { note: "souvenir et ambiance : à confirmer" } : {}) }
    : { value: true, source: "aucun souvenir : ambiance abstraite (case inutile)", check: false };

  return {
    video: { id, notionId, title, characters },
    draft,
    memoryRefs, day, place, onScreen, emotions, ambiance,
    kinds: cinematicKinds({ memory_refs: refs, ambiance: ambianceValue }),
    reason: draft?.reason ?? "",
  };
}

export interface MemoryDraftReport {
  date: string;
  code: string | null;
  model: string;
  costUsd: number;
  emotions: string[];
  entries: CinematicDescriptionEntry[];
  /** Titles of every memory a proposal names, for the reader. */
  souvenirs: Record<string, string>;
}

const cell = (text: string): string => text.replace(/\|/g, "/").replace(/\s+/g, " ").trim();
const CHARACTER_NAMES: Record<string, string> = { max: "Max", emma: "Emma", ava: "Ava", leo: "Léo", all: "Tous" };
const names = (keys: readonly string[]): string => keys.map((key) => CHARACTER_NAMES[key] ?? key).join(", ") || "Tous";
const mark = <T>(proposal: Proposal<T>, text: string) => (proposal.check ? `${text} ⚠` : text);

/** Story order: anchored videos by day, then ambiances; title inside each group. */
function storyOrder(a: CinematicDescriptionEntry, b: CinematicDescriptionEntry): number {
  const dayA = a.day.value;
  const dayB = b.day.value;
  if (dayA && dayB && dayA !== dayB) return compareFilmDays(dayA, dayB);
  if (Boolean(dayA) !== Boolean(dayB)) return dayA ? -1 : 1;
  return a.video.title.localeCompare(b.video.title, "fr") || a.video.id.localeCompare(b.video.id);
}

export function renderMemoryDraft(report: MemoryDraftReport): string {
  const entries = [...report.entries].sort(storyOrder);
  const link = (video: CinematicDescriptionEntry["video"]) => video.notionId
    ? `[${cell(video.title)}](https://app.notion.com/p/${video.notionId.replace(/-/g, "")})`
    : `${cell(video.title)} (${video.id.slice(0, 8)})`;
  const toCheck = entries.filter((entry) => [entry.memoryRefs, entry.day, entry.place, entry.onScreen, entry.ambiance].some((proposal) => proposal.check));
  const memories = entries.filter((entry) => entry.memoryRefs.value.length);
  const both = entries.filter((entry) => entry.kinds.length === 2);
  const unread = entries.filter((entry) => !entry.draft);
  const rows = entries.map((entry, index) => {
    const values = [
      mark(entry.memoryRefs, entry.memoryRefs.value.join("<br>") || "—"),
      mark(entry.day, entry.day.value ?? "—"),
      mark(entry.place, entry.place.value ?? "—"),
      mark(entry.onScreen, entry.onScreen.value.join(", ") || "—"),
      entry.emotions.value.join(", ") || "—",
      mark(entry.ambiance, entry.memoryRefs.value.length ? (entry.ambiance.value ? "oui" : "non") : "(ambiance)"),
    ].map(cell);
    return `| ${index + 1} | ${link(entry.video)}${entry.draft ? "" : " **(sans réponse)**"} | ${names(entry.video.characters)} | ${values.join(" | ")} | |`;
  });
  const details = entries.map((entry, index) => {
    const lines = [`**${index + 1}. ${cell(entry.video.title)}**${entry.kinds.length ? ` — ${entry.kinds.join(" et ")}` : ""}`];
    if (entry.reason) lines.push(`- Pourquoi : ${cell(entry.reason)} (source : ${entry.draft?.basis ?? "—"}, ${entry.draft?.confidence ?? "sans réponse"})`);
    for (const ref of entry.memoryRefs.value) lines.push(`- \`${ref}\` : ${cell(report.souvenirs[ref] ?? "?")}`);
    for (const [label, proposal] of [["Souvenirs", entry.memoryRefs], ["Jour", entry.day], ["Lieu", entry.place], ["À l'écran", entry.onScreen], ["Ambiance", entry.ambiance]] as Array<[string, Proposal<unknown>]>) {
      if (proposal.check) lines.push(`- ⚠ ${label} : ${proposal.note ?? "à vérifier"} (${proposal.source})`);
    }
    if (entry.draft?.rejectedRefs.length) lines.push(`- Références inconnues écartées : ${entry.draft.rejectedRefs.map(cell).join(", ")}`);
    return lines.join("\n");
  });
  return [
    "# Cinématiques : description des souvenirs, brouillon à valider",
    "",
    `Lot 2 du [plan cinématiques-souvenirs](../plan_cinematiques_souvenirs.md). Proposé par \`${report.model}\` le ${report.date.slice(0, 10)}`,
    `(code \`${report.code ?? "?"}\`, ${report.costUsd.toFixed(3)} $) à partir du titre, du contexte, de la description IA, des retours`,
    "de testeurs et de la liste des souvenirs de Max et d'Emma (Base Caractères, lue par l'index, jamais modifiée).",
    "**Rien n'est écrit dans Notion ni dans la base** : Ulrich ou Romed corrigent, puis reportent eux-mêmes dans « Vidéos AVA ».",
    "",
    "## En bref",
    "",
    `- ${entries.length} cinématiques ; ${memories.length} reliées à au moins un souvenir, ${entries.length - memories.length} sans souvenir (ambiance abstraite) ;`,
    `  ${both.length} proposées « souvenir et ambiance ».`,
    `- ${toCheck.length} lignes portent au moins un ⚠ (à vérifier) ; ${unread.length} sans réponse du modèle.`,
    "- Le jour et le lieu ne sont jamais devinés : ils viennent du titre du souvenir choisi. Sans souvenir, ils restent vides.",
    "- « À l'écran » : sûr seulement quand le titre nomme la personne ; **les images n'ont pas été regardées**.",
    "",
    "## Comment reporter",
    "",
    "1. **Timeline** (existe déjà) : une référence par ligne, par exemple `SOUVENIR MAX J-1.15`. C'est le champ le plus important.",
    "2. Propriétés à créer une fois dans « Vidéos AVA », avec exactement ces noms :",
    "   « Jour du film » (sélection : J-7, J-5, J-4, J-3, J-2, J-1, aujourd'hui) ; « Lieu » (sélection ou texte) ;",
    "   « Ambiance » (case à cocher : la vidéo sert aussi d'échappée abstraite) ; « Émotions » et « À l'écran »",
    "   (choix multiples, déjà proposées au lot 6). « Jour du film » peut rester vide quand la Timeline est remplie :",
    "   le jeu prendra le jour du souvenir le plus ancien.",
    "3. Une cinématique sans souvenir ni jour est une ambiance : ne rien cocher. « Ambiance » ne sert qu'aux vidéos",
    "   qui montrent un moment précis **et** peuvent aussi servir d'échappée.",
    "4. Synchroniser les vidéos dans l'admin. Le jour, le lieu et la case ne seront lus qu'après la migration et le",
    "   redéploiement de `sync-notion` (accord d'Ulrich). La sélection des vidéos ne change pas avant le lot 3.",
    "",
    "## Tableau",
    "",
    "Ordre de l'histoire (J-5 = arrivée au chalet, J-1 = dernier jour), puis les ambiances. ⚠ = à vérifier.",
    "Dernière colonne libre pour la correction.",
    "",
    "| # | Cinématique | Personnages | Souvenirs (Timeline) | Jour | Lieu | À l'écran | Émotions | Aussi ambiance | Correction |",
    "|---|---|---|---|---|---|---|---|---|---|",
    ...rows,
    "",
    "## Détail : souvenirs proposés et points à vérifier",
    "",
    details.join("\n\n"),
    "",
  ].join("\n");
}
