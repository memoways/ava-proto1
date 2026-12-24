import { displayNameForCharacter } from "@/services/characterRegistry";
import { messageCharacter } from "@/services/sessionCharacters";
import { accountLabel, autoSessionTitle } from "../sessionTitle";
import { sessionGmLog, sessionLog, turnViews, type ConversationItem, type TurnView } from "./conversation";
import type { SessionRow } from "./sessionTypes";
import type { TurnAlert, VoiceTurnReading } from "@/services/turnDetailReading";

const plain = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/’/g, "'").toLowerCase();
const texts = new WeakMap<SessionRow, string>();

/** Every word of the search is in the name, the note, the tester or the sentences of the session. */
export function matchesSearch(session: SessionRow, search: string): boolean {
  const words = plain(search).split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  let text = texts.get(session);
  if (text === undefined) {
    text = plain([session.id, session.name, autoSessionTitle(session), session.admin_note, session.tester_label, session.account_display_name, ...sessionLog(session).map((message) => message.content)].filter(Boolean).join("\n"));
    texts.set(session, text);
  }
  return words.every((word) => text.includes(word));
}

export const sessionName = (session: SessionRow): string => session.name || accountLabel(session);

/** The character really speaking, whatever the role written with the message. */
export const speakerName = (item: ConversationItem | null): string => {
  const key = item ? messageCharacter(item.msg) : null;
  return key ? displayNameForCharacter(key) : "Personnage";
};

const NO_VOICE: ReadonlyMap<number, VoiceTurnReading> = new Map();
export const namedTurns = (session: SessionRow, voice = NO_VOICE): TurnView[] => turnViews(sessionLog(session), sessionGmLog(session), voice, speakerName);

export interface SessionSummary { turns: number; alerts: TurnAlert[] }
const summaries = new WeakMap<SessionRow, SessionSummary>();

/** Read from the row alone, without the measures of the voice: most serious alert first. */
export function sessionSummary(session: SessionRow): SessionSummary {
  const known = summaries.get(session);
  if (known) return known;
  const rank = { error: 0, warning: 1, info: 2 } as const;
  const alerts = namedTurns(session).flatMap((view) => view.alerts).sort((a, b) => rank[a.tone] - rank[b.tone]);
  const summary = { turns: sessionLog(session).filter((message) => message.role === "user").length, alerts };
  summaries.set(session, summary);
  return summary;
}

export const SESSION_SORTS = [
  { value: "recentes", label: "Plus récentes" },
  { value: "anciennes", label: "Plus anciennes" },
  { value: "longues", label: "Plus longues" },
  { value: "tours", label: "Plus de tours" },
  { value: "alertes", label: "Plus d’alertes" },
  { value: "nom", label: "Par nom" },
] as const;
export type SessionSort = (typeof SESSION_SORTS)[number]["value"];

const alphabetical = (a: string, b: string) => a.localeCompare(b, "fr");

export function sortSessions(sessions: readonly SessionRow[], sort: SessionSort): SessionRow[] {
  const recent = (a: SessionRow, b: SessionRow) => (b.started_at ?? "").localeCompare(a.started_at ?? "");
  const by: Record<SessionSort, (a: SessionRow, b: SessionRow) => number> = {
    recentes: recent,
    anciennes: (a, b) => recent(b, a),
    longues: (a, b) => (b.duration_seconds ?? -1) - (a.duration_seconds ?? -1),
    tours: (a, b) => sessionSummary(b).turns - sessionSummary(a).turns,
    alertes: (a, b) => sessionSummary(b).alerts.length - sessionSummary(a).alerts.length,
    nom: (a, b) => alphabetical(sessionName(a), sessionName(b)),
  };
  return [...sessions].sort((a, b) => by[sort](a, b) || recent(a, b));
}
