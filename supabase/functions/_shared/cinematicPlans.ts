// Pure rules of « Envoyer à la production » (battery lot 7): a feedback of the
// « Retours cinématiques » page becomes a row of « Plans cinématiques », or is added
// to one. Shared by the cinematic-plans edge function and the admin page; no Deno or
// browser API here so vitest covers every rule.
import { PLANS_DATABASE_ID } from "./cinematicDeposit.ts";

export const PLAN_ACTIONS = ["Créer", "Refaire"] as const;
export type PlanAction = (typeof PLAN_ACTIONS)[number];

export const PLAN_FIRST_STATE = "À préparer";
export const PLAN_ORIGIN = "Retour de conversation";
/** Longest text Notion accepts in one rich text segment. */
const SEGMENT = 2000;

export interface CinematicPlan {
  id: string;
  url: string;
  title: string;
  state: string;
  /** « Retours de conversation »: where a moment's reference is found again. */
  feedback: string;
  /** « Vidéo AVA » page, without dashes; empty while no video was deposited. */
  videoPageId: string;
  videoPageUrl: string;
}

export interface SendRequest {
  /** Existing plan to complete; null creates a new one. */
  planId: string | null;
  action: PlanAction;
  ref: string;
  testers: string[];
  texts: string[];
  /** Shown video, for the title of a « Refaire ». */
  videoTitle: string;
  /** « Vidéos AVA » page of the shown video (« Remplace »). */
  replacesPageId: string;
}

type Property = Record<string, unknown>;

const record = (value: unknown): Property =>
  value && typeof value === "object" && !Array.isArray(value) ? value as Property : {};
const list = (value: unknown): Property[] => (Array.isArray(value) ? value.map(record) : []);
const str = (value: unknown) => (typeof value === "string" ? value.trim() : "");
export const compactId = (id: string) => id.replace(/-/g, "").toLowerCase();
const pageId = (value: string) => compactId(value).match(/[a-f0-9]{32}(?=$|[?#])/)?.[0] ?? "";
const clip = (text: string, max: number) => (text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`);
const oneLine = (value: unknown) => str(value).replace(/\s+/g, " ");

/** Where the feedback was given: « 6c80fb87 t4 » (call and turn), as the plans already write it. */
export function momentRef(sessionId: string, turnIndex: number | null, feedbackId: string): string {
  return `${sessionId.slice(0, 8)} ${turnIndex == null ? `r${feedbackId.slice(0, 8)}` : `t${turnIndex}`}`;
}

export function mentionsMoment(feedback: string, ref: string): boolean {
  return /^[a-z0-9]{8} [tr][a-z0-9]+$/i.test(ref) && new RegExp(`(?<![a-z0-9])${ref}(?![a-z0-9])`, "i").test(feedback);
}

export function readPlanRow(row: unknown): CinematicPlan {
  const page = record(row);
  const props = record(page.properties);
  const plain = (value: unknown) => list(value).map((part) => String(part.plain_text ?? "")).join("").trim();
  const videoPageUrl = str(record(props["Vidéo AVA"]).url);
  return {
    id: compactId(str(page.id)),
    url: str(page.url),
    title: plain(record(props["Titre"]).title),
    state: str(record(record(props["État"]).status).name),
    feedback: plain(record(props["Retours de conversation"]).rich_text),
    videoPageId: pageId(videoPageUrl),
    videoPageUrl,
  };
}

export function isPlanPage(row: unknown): boolean {
  const page = record(row);
  return compactId(str(record(page.parent).database_id)) === PLANS_DATABASE_ID && page.archived !== true;
}

export function parseSendRequest(body: unknown): SendRequest | null {
  const input = record(body);
  const ref = oneLine(input.ref);
  const action = PLAN_ACTIONS.find((name) => name === input.action);
  const texts = (Array.isArray(input.texts) ? input.texts : []).map(oneLine).filter(Boolean).slice(0, 20);
  const rawPlan = str(input.plan_id);
  const planId = compactId(rawPlan);
  if (!action || !mentionsMoment(ref, ref) || (rawPlan && !/^[a-f0-9]{32}$/.test(planId))) return null;
  const replaces = compactId(str(input.replaces_page_id));
  return {
    planId: rawPlan ? planId : null,
    action,
    ref,
    testers: (Array.isArray(input.testers) ? input.testers : []).map(oneLine).filter(Boolean).slice(0, 10),
    texts,
    videoTitle: clip(oneLine(input.video_title), 120),
    replacesPageId: /^[a-f0-9]{32}$/.test(replaces) ? replaces : "",
  };
}

export function feedbackLine(request: Pick<SendRequest, "ref" | "testers" | "texts">): string {
  const who = request.testers.join(", ") || "testeur inconnu";
  const said = request.texts.length
    ? request.texts.map((text) => `« ${text} »`).join(" ")
    : "moment signalé sans commentaire";
  return clip(`${request.ref} — ${who} : ${said}`, SEGMENT - 1);
}

export function newPlanTitle(request: Pick<SendRequest, "action" | "texts" | "videoTitle" | "ref">): string {
  if (request.action === "Refaire" && request.videoTitle) return `Refaire — ${request.videoTitle}`;
  return `${request.action} — ${clip(request.texts[0] ?? `moment ${request.ref}`, 80)}`;
}

const segment = (content: string) => ({ type: "text", text: { content } });

/** A new plan: only what the feedback says, nothing invented. */
export function buildNewPlan(request: SendRequest): Record<string, unknown> {
  const properties: Record<string, unknown> = {
    "Titre": { title: [segment(newPlanTitle(request))] },
    "Action": { select: { name: request.action } },
    "État": { status: { name: PLAN_FIRST_STATE } },
    "Fiche d'origine": { rich_text: [segment(PLAN_ORIGIN)] },
    "Retours de conversation": { rich_text: [segment(feedbackLine(request))] },
  };
  if (request.action === "Refaire" && request.replacesPageId) {
    properties["Remplace"] = { url: `https://www.notion.so/${request.replacesPageId}` };
  }
  return { parent: { database_id: PLANS_DATABASE_ID }, properties };
}

/** « Retours de conversation » with one more line; what was there is sent back as it was. */
export function appendFeedback(row: unknown, line: string): Record<string, unknown> {
  const existing = list(record(record(record(row).properties)["Retours de conversation"]).rich_text)
    .map(({ plain_text: _plain, href: _href, ...part }) => part);
  return { "Retours de conversation": { rich_text: [...existing, segment(existing.length ? `\n${line}` : line)] } };
}
