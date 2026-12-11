/**
 * Cinematics plan, lot 6: pure rules of the label draft (themes, emotions, stakes, on screen) proposed for each
 * cinematic and checked by a human before anything reaches Notion. Nothing here writes anywhere.
 *
 * Themes come from the published vocabulary only. « Vidéos AVA » has no Émotions, Enjeux or À l'écran property yet,
 * so those three lists are proposals (`PROPOSED_LABELS`), used only while the published list is empty and reported
 * apart as such.
 */
import { videoAvailableForCharacter } from "@/services/videoEligibility";
import { labelKey, type VideoLabelLists } from "@/services/videoLabelVocabulary";

export type LabelField = "themes" | "emotions" | "stakes" | "on_screen";

export const LABEL_FIELDS: readonly LabelField[] = ["themes", "emotions", "stakes", "on_screen"];

export const FIELD_TITLES: Record<LabelField, string> = {
  themes: "Thèmes", emotions: "Émotions", stakes: "Enjeux", on_screen: "À l'écran",
};

export const FIELD_LIMITS: Record<LabelField, number> = { themes: 4, emotions: 3, stakes: 2, on_screen: 5 };

export const PROPOSED_LABELS: Record<Exclude<LabelField, "themes">, readonly string[]> = {
  emotions: ["peur", "inquiétude", "sidération", "tristesse", "désarroi", "solitude", "culpabilité", "honte", "colère", "méfiance", "tendresse", "apaisement"],
  stakes: ["protéger les siens", "dire ou taire", "contamination", "perdre quelqu'un", "garder le lien", "passage à la violence", "assumer une mort", "chercher une trace", "joindre l'extérieur", "survivre dehors"],
  on_screen: ["Max", "Emma", "Ava", "Léo", "autre personne", "animal", "aucun personnage"],
};

export interface DraftVocabulary {
  lists: VideoLabelLists;
  /** Fields whose list is a proposal: the published one is empty. */
  proposed: LabelField[];
}

export function draftVocabulary(published: VideoLabelLists | null): DraftVocabulary {
  const proposed: LabelField[] = [];
  const pick = (field: LabelField): string[] => {
    const list = published?.[field] ?? [];
    if (list.length || field === "themes") return [...list];
    proposed.push(field);
    return [...PROPOSED_LABELS[field]];
  };
  const lists = { themes: pick("themes"), emotions: pick("emotions"), stakes: pick("stakes"), on_screen: pick("on_screen") };
  return { lists, proposed };
}

export interface DraftVideo {
  id: string;
  notionId: string | null;
  title: string;
  /** « Personnage » field: who may be on the call, not who is visible. */
  characters: string[];
  themes: string[];
  context: string;
  description: string;
  aiDescription: string;
}

export interface DraftFeedback {
  videoId: string;
  note: string;
}

export interface FeedbackNoteRow {
  id: string;
  video_id: string | null;
  kind: string;
  score: number | null;
  comment_text: string | null;
  user_excerpt: string | null;
  reply_excerpt: string | null;
}

const clip = (text: string | null | undefined, max = 220): string => {
  const flat = (text ?? "").replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max)}…` : flat;
};

/**
 * What the testers said about each video: scores and comments of its own rows, and the « missed » rows an
 * annotation points to it.
 */
export function feedbackNotes(
  rows: readonly FeedbackNoteRow[],
  annotations: Record<string, { expectedVideoIds?: string[] }>,
): DraftFeedback[] {
  return rows.flatMap((row) => {
    const moment = `joueur : « ${clip(row.user_excerpt, 160)} » ; réplique : « ${clip(row.reply_excerpt)} »`;
    if (row.video_id) {
      const said = row.kind === "rating" && row.score !== null ? `note ${row.score}/5` : row.comment_text ? `commentaire : ${clip(row.comment_text, 300)}` : null;
      return said ? [{ videoId: row.video_id, note: `${said} (${moment})` }] : [];
    }
    return (annotations[row.id]?.expectedVideoIds ?? []).map((videoId) => ({
      videoId, note: `réclamée ici par un testeur (${moment})`,
    }));
  });
}

export function buildLabelDraftMessages(video: DraftVideo, vocabulary: DraftVocabulary, notes: readonly string[]) {
  const system = [
    "Tu étiquettes une courte vidéo sans dialogue, montrée pendant une conversation avec un personnage du film AVA.",
    "Les étiquettes serviront à la choisir quand la conversation porte la même émotion ou le même enjeu.",
    "Choisis uniquement dans ces listes, en recopiant les valeurs :",
    ...LABEL_FIELDS.map((field) => `- ${field} (au plus ${FIELD_LIMITS[field]}) : ${vocabulary.lists[field].join(", ")}`),
    "Ne retiens que ce que les informations montrent ou disent ; une liste vide vaut mieux qu'une supposition.",
    "on_screen = qui se voit à l'image (le titre nomme souvent les personnes), pas qui parle.",
    "Si un terme important manque dans une liste, ne le mets pas dans cette liste : ajoute-le à « missing ».",
    'Réponds en JSON seul : {"themes":[],"emotions":[],"stakes":[],"on_screen":[],"missing":[{"field":"emotions","value":""}]}',
  ].join("\n");
  const user = [
    `Titre : ${video.title}`,
    video.aiDescription && `Description IA : ${video.aiDescription}`,
    video.description && `Description : ${video.description}`,
    video.context && `Contexte écrit par l'équipe : ${video.context}`,
    video.themes.length ? `Thèmes déjà posés par l'équipe : ${video.themes.join(", ")}` : "",
    notes.length ? `Retours de testeurs (une note 0 = contresens à ce moment) :\n${notes.map((note) => `- ${note}`).join("\n")}` : "",
  ].filter(Boolean).join("\n");
  return [{ role: "system" as const, content: system }, { role: "user" as const, content: user }];
}

export interface LabelDraft {
  labels: Record<LabelField, string[]>;
  missing: Array<{ field: LabelField; value: string }>;
}

/**
 * Keeps listed values only (spelled as in the list); anything else goes to `missing`. Themes already set by the
 * team are always kept. Null when the answer is not readable.
 */
export function parseLabelDraft(answer: string, vocabulary: DraftVocabulary, existingThemes: readonly string[]): LabelDraft | null {
  const body = /\{[\s\S]*\}/.exec(answer)?.[0];
  if (!body) return null;
  let raw: Record<string, unknown>;
  try { raw = JSON.parse(body); } catch { return null; }
  const strings = (value: unknown): string[] => Array.isArray(value) ? value.filter((item): item is string => typeof item === "string" && item.trim() !== "") : [];
  const missing = new Map<string, { field: LabelField; value: string }>();
  const report = (field: LabelField, value: string) => {
    if (!vocabulary.lists[field].some((item) => labelKey(item) === labelKey(value))) {
      missing.set(`${field}|${labelKey(value)}`, { field, value: value.trim() });
    }
  };
  const labels = {} as Record<LabelField, string[]>;
  for (const field of LABEL_FIELDS) {
    const kept = new Set<string>(field === "themes" ? existingThemes : []);
    for (const value of strings(raw[field])) {
      const listed = vocabulary.lists[field].find((item) => labelKey(item) === labelKey(value));
      if (!listed) { report(field, value); continue; }
      if (kept.size < FIELD_LIMITS[field]) kept.add(listed);
    }
    labels[field] = [...kept];
  }
  for (const item of Array.isArray(raw.missing) ? raw.missing : []) {
    const { field, value } = (item ?? {}) as { field?: LabelField; value?: unknown };
    if (field && LABEL_FIELDS.includes(field) && typeof value === "string" && value.trim()) report(field, value);
  }
  return { labels, missing: [...missing.values()] };
}

export interface CharacterBlock {
  videoId: string;
  characters: string[];
  /** Character of the call where a tester wanted the video. */
  caller: string;
  turns: string[];
}

/** Videos a tester asked for (rated 4-5 or named as missing) that the « Personnage » field keeps out of that call. */
export function characterBlocks(
  cases: ReadonlyArray<{ id: string; character: string; expected: string[]; missed: { expectedVideoIds?: string[] } | null }>,
  videos: ReadonlyArray<{ id: string; characters: string[] }>,
): CharacterBlock[] {
  const blocks = new Map<string, CharacterBlock>();
  for (const item of cases) {
    for (const videoId of [...item.expected, ...(item.missed?.expectedVideoIds ?? [])]) {
      const video = videos.find((entry) => entry.id === videoId);
      if (!video || videoAvailableForCharacter(video, item.character)) continue;
      const key = `${videoId}|${item.character}`;
      const block = blocks.get(key) ?? { videoId, characters: video.characters, caller: item.character, turns: [] };
      block.turns.push(item.id);
      blocks.set(key, block);
    }
  }
  return [...blocks.values()];
}

export interface DraftEntry {
  video: Pick<DraftVideo, "id" | "notionId" | "title" | "characters" | "themes">;
  /** Null when the model gave no readable answer: the row stays to be filled by hand. */
  draft: LabelDraft | null;
}

export interface DraftReport {
  date: string;
  code: string | null;
  model: string;
  costUsd: number;
  vocabulary: DraftVocabulary;
  entries: DraftEntry[];
  blocks: CharacterBlock[];
}

const cell = (text: string): string => text.replace(/\|/g, "/").replace(/\s+/g, " ").trim();
const CHARACTER_NAMES: Record<string, string> = { max: "Max", emma: "Emma", ava: "Ava", leo: "Léo", all: "Tous" };
const names = (keys: readonly string[]): string => keys.map((key) => CHARACTER_NAMES[key] ?? key).join(", ") || "Tous";

export function renderLabelDraft(report: DraftReport): string {
  const { vocabulary, entries, blocks } = report;
  const entryOf = (id: string) => entries.find((entry) => entry.video.id === id);
  const link = (video: DraftEntry["video"]) => video.notionId
    ? `[${cell(video.title)}](https://app.notion.com/p/${video.notionId.replace(/-/g, "")})`
    : `${cell(video.title)} (${video.id.slice(0, 8)})`;
  const rows = [...entries]
    .sort((a, b) => a.video.title.localeCompare(b.video.title, "fr") || a.video.id.localeCompare(b.video.id))
    .map(({ video, draft }, index) => {
      const themes = (draft?.labels.themes ?? video.themes).map((theme) => video.themes.includes(theme) ? theme : `+ ${theme}`);
      const values = [themes, draft?.labels.emotions ?? [], draft?.labels.stakes ?? [], draft?.labels.on_screen ?? []]
        .map((list) => cell(list.join(", ")) || "—");
      return `| ${index + 1} | ${link(video)}${draft ? "" : " **(sans réponse)**"} | ${names(video.characters)} | ${values.join(" | ")} | |`;
    });
  const used = (field: LabelField) => vocabulary.lists[field].map((value) => {
    const count = entries.filter((entry) => entry.draft?.labels[field].includes(value)).length;
    return `${value} (${count})`;
  }).join(", ");
  const asked = new Map<string, { field: LabelField; value: string; titles: Set<string> }>();
  for (const entry of entries) {
    for (const { field, value } of entry.draft?.missing ?? []) {
      const key = `${field}|${labelKey(value)}`;
      const item = asked.get(key) ?? { field, value, titles: new Set<string>() };
      item.titles.add(entry.video.title);
      asked.set(key, item);
    }
  }
  const askedLines = [...asked.values()]
    .sort((a, b) => b.titles.size - a.titles.size || a.field.localeCompare(b.field) || a.value.localeCompare(b.value, "fr"))
    .map((item) => `- ${FIELD_TITLES[item.field]} : « ${cell(item.value)} » (${item.titles.size} : ${[...item.titles].slice(0, 3).map(cell).join(" ; ")}${item.titles.size > 3 ? "…" : ""})`);
  return [
    "# Cinématiques : brouillon des étiquettes, à valider",
    "",
    `Lot 6 du [plan](../plan_cinematiques_justesse_notation.md). Proposé par \`${report.model}\` le ${report.date.slice(0, 10)}`,
    `(code \`${report.code ?? "?"}\`, ${report.costUsd.toFixed(3)} $) à partir de la description IA, du titre, du contexte et des retours.`,
    "**Rien n'est écrit dans Notion ni dans la base** : c'est à Ulrich ou Romed de corriger puis de reporter.",
    "",
    "## Comment valider",
    "",
    "1. Dans « Vidéos AVA », créer les propriétés à choix multiples manquantes avec exactement ces noms : " +
      `${vocabulary.proposed.map((field) => `« ${FIELD_TITLES[field]} »`).join(", ") || "aucune"} (valeurs : section suivante).`,
    "2. Corriger le tableau (dernière colonne libre), puis reporter dans les fiches ; le titre ouvre la fiche.",
    "3. Synchroniser les vidéos dans l'admin.",
    "",
    "**Effet à connaître** : une fois synchronisées, les listes d'émotions et d'enjeux sont ajoutées à la consigne du Game",
    "Master après la réplique (étiquettes du tour, vues dans l'admin). La sélection des vidéos ne les lit pas encore (lot 7).",
    "",
    "`+` = thème ajouté par le brouillon ; sans signe = déjà dans la fiche. « À l'écran » vient du texte seul,",
    "**les images n'ont pas été regardées**.",
    "",
    "## Vocabulaire",
    "",
    "Entre parenthèses : nombre de vidéos du brouillon.",
    "",
    ...LABEL_FIELDS.map((field) => `- **${FIELD_TITLES[field]}** ${vocabulary.proposed.includes(field) ? "(**proposé**, absent de Notion)" : "(liste Notion)"} : ${used(field)}`),
    "",
    "## Termes manquants signalés",
    "",
    ...(askedLines.length ? askedLines : ["Aucun."]),
    "",
    "## « Personnage » qui bloque une vidéo réclamée",
    "",
    ...(blocks.length ? blocks.map((block) => {
      const entry = entryOf(block.videoId);
      return `- ${entry ? link(entry.video) : block.videoId} : fiche réservée à ${names(block.characters)}, réclamée en appel avec ${names([block.caller])} (tours ${block.turns.join(", ")}).`;
    }) : ["Aucune."]),
    "",
    "Le champ « Personnages » dit à qui on doit parler pour que la vidéo soit proposée, pas qui se voit. L'élargir est",
    "une décision éditoriale ; rien n'est changé ici.",
    "",
    "## Tableau",
    "",
    `${entries.length} cinématiques.`,
    "",
    "| # | Vidéo | Personnages (fiche) | Thèmes | Émotions | Enjeux | À l'écran | Correction |",
    "|---|---|---|---|---|---|---|---|",
    ...rows,
    "",
  ].join("\n");
}
