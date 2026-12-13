// Pure rules of the cinematic deposit (battery lot 5): which « Essais cinématiques »
// row may go to Gumlet, and the « Vidéos AVA » page built from its plan.
// No Deno or browser API here so vitest covers every rule.
import { buildNotionPage, type GumletVideo, type ImportDefaults, IMPORT_CHARACTERS } from "./gumletImport.ts";
import { parseVideoMemoryRefs } from "./videoMetadata.ts";

export const ESSAIS_DATABASE_ID = "43462322e59581539d51c7c5035cf425";
export const PLANS_DATABASE_ID = "43462322e59581d4880ce3530c988597";
export const DEPOSIT_TAG = "cinematique-generee";

type Property = Record<string, unknown>;
export interface NotionRow {
  parent?: { database_id?: string };
  properties?: Record<string, unknown>;
}

export class DepositRefusal extends Error {
  constructor(readonly code: string, readonly status = 409) {
    super(code);
  }
}

const record = (value: unknown): Property =>
  value && typeof value === "object" && !Array.isArray(value) ? value as Property : {};
const list = (value: unknown): Property[] => (Array.isArray(value) ? value.map(record) : []);
const str = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const compact = (id: string) => id.replace(/-/g, "").toLowerCase();

const richText = (property: unknown) =>
  list(record(property).rich_text).map((part) => String(part.plain_text ?? "")).join("").trim();
const titleText = (property: unknown) =>
  list(record(property).title).map((part) => String(part.plain_text ?? "")).join("").trim();
const select = (property: unknown) => str(record(record(property).select).name);
const multiSelect = (property: unknown) => list(record(property).multi_select).map((o) => str(o.name)).filter(Boolean);

export function parseDepositRequest(body: unknown): string | null {
  const id = compact(str(record(body).essai_id));
  return /^[a-f0-9]{32}$/.test(id) ? id : null;
}

function requireDatabase(row: NotionRow, databaseId: string, code: string) {
  if (compact(row.parent?.database_id ?? "") !== databaseId) throw new DepositRefusal(code, 422);
}

export interface Essai {
  planId: string;
  /** Gumlet asset already recorded on the row: the deposit resumes without uploading. */
  assetId: string;
  videoUrl: string;
}

export function readEssai(row: NotionRow): Essai {
  requireDatabase(row, ESSAIS_DATABASE_ID, "not_an_essai");
  const props = row.properties ?? {};
  if (select(props["Verdict"]) !== "Retenu") throw new DepositRefusal("essai_not_retained");
  const plans = list(record(props["Plan"]).relation).map((entry) => str(entry.id)).filter(Boolean);
  if (plans.length !== 1) throw new DepositRefusal("essai_needs_one_plan");
  // A renamed or retyped property would let the same video be uploaded again.
  if (!Array.isArray(record(props["ID Gumlet"]).rich_text)) throw new DepositRefusal("essai_id_gumlet_missing");
  const assetId = richText(props["ID Gumlet"]).toLowerCase();
  if (assetId && !/^[a-f0-9]{24}$/.test(assetId)) throw new DepositRefusal("essai_id_gumlet_unreadable");
  const files = list(record(props["Vidéo"]).files);
  if (!assetId && files.length !== 1) throw new DepositRefusal("essai_needs_one_video");
  const file = files[0] ?? {};
  const videoUrl = str(record(file.file).url) || str(record(file.external).url);
  if (!assetId && !videoUrl.startsWith("https://")) throw new DepositRefusal("essai_video_unreadable");
  return { planId: plans[0], assetId, videoUrl };
}

export interface Plan {
  title: string;
  /** « Vidéo AVA » already filled: nothing may be created a second time. */
  videoPageUrl: string;
  timeline: string;
  characters: NonNullable<ImportDefaults["characters"]>;
  filmDay: string;
  place: string;
  onScreen: string[];
}

/** « max:J-1.08, emma:J-1.08 » → the « Timeline » lines read by sync-notion. */
function timelineFrom(souvenirs: string): string {
  const lines = souvenirs.split(/[,;\r\n]+/).map((part) => part.trim()).filter(Boolean).map((part) => {
    const [name, ...rest] = part.split(/[\s:]+/);
    return `${name.charAt(0).toUpperCase()}${name.slice(1).toLowerCase()} ${rest.join(" ")}`;
  });
  const { refs, unreadable } = parseVideoMemoryRefs(lines.join("\n"));
  if (unreadable.length || !refs.length) throw new DepositRefusal("plan_memories_unreadable");
  return lines.join("\n");
}

/** « Vidéos AVA » has no option for the secondary characters of the plans. */
const ON_SCREEN_OPTIONS = ["Max", "Emma", "Ava", "Léo", "Mona", "autre personne", "animal", "aucun personnage"];

export function readPlan(row: NotionRow): Plan {
  requireDatabase(row, PLANS_DATABASE_ID, "not_a_plan");
  const props = row.properties ?? {};
  const title = titleText(props["Titre"]);
  if (!title) throw new DepositRefusal("plan_title_missing");
  const video = record(props["Vidéo AVA"]);
  if (!("url" in video)) throw new DepositRefusal("plan_video_property_missing");
  const videoPageUrl = str(video.url);
  const timeline = videoPageUrl ? "" : timelineFrom(richText(props["Souvenirs"]));
  const named = timeline.split("\n").map((line) => line.split(" ")[0]);
  return {
    title,
    videoPageUrl,
    timeline,
    characters: IMPORT_CHARACTERS.filter((name) => named.includes(name)),
    filmDay: select(props["Jour du film"]),
    place: richText(props["Lieu"]),
    onScreen: [
      ...new Set(multiSelect(props["À l'écran"]).map((n) => (ON_SCREEN_OPTIONS.includes(n) ? n : "autre personne"))),
    ],
  };
}

/** The import page of the video, completed with what the plan knows. Status stays « A vérifier ». */
export function buildCinematicPage(
  video: GumletVideo,
  plan: Plan,
  schema: Record<string, { type?: string }>,
): { page: Record<string, unknown>; skipped: string[] } {
  const { page, skipped } = buildNotionPage({ ...video, title: plan.title }, schema, {
    nature: "Vidéo transformée",
    dialogue: "Silencieux",
    characters: plan.characters,
  });
  const properties = page.properties as Record<string, unknown>;
  const add = (name: string, type: string, value: unknown) => {
    if (value === null) return;
    if (schema[name]?.type === type) properties[name] = value;
    else skipped.push(name);
  };
  const text = (content: string) => ({ rich_text: [{ type: "text", text: { content } }] });
  add("Timeline", "rich_text", text(plan.timeline));
  add("Lieu", "rich_text", plan.place ? text(plan.place) : null);
  add("Jour du film", "select", plan.filmDay ? { select: { name: plan.filmDay } } : null);
  add("À l'écran", "multi_select", plan.onScreen.length
    ? { multi_select: plan.onScreen.map((name) => ({ name })) }
    : null);
  return { page, skipped };
}
