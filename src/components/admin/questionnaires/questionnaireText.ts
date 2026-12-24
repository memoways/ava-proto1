import type { SessionRow } from "@/components/admin/SessionsTab";
import { DEVICE_LABELS } from "@/services/conversationalQuestionnaireAggregate";
import { isLocale, LOCALE_ADMIN_NAMES } from "@/services/locale/locales";
import { conversationalData } from "@/services/questionnaireAdminList";
import type { SessionFacts } from "@/services/questionnaireSessionIssues";
import { workedShare } from "@/services/questionnaireVideoQuestions";

/** Words of the questionnaires, the same in the two admins. */
export const fmt = (d: string | null) => d ? new Date(d).toLocaleString("fr-CH", { dateStyle: "short", timeStyle: "short" }) : "—";
export const ms = (value: number | null | undefined) => (value == null ? "—" : `${(value / 1000).toFixed(1).replace(".", ",")} s`);
export const time = (iso: string | null) => (iso ? new Date(iso).toLocaleTimeString("fr-CH", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "session");
export const CALL_MODE_LABELS = { streaming_avatar: "Avatar vidéo", tts: "Voix seule" } as const;
export const FILM_LABELS = { vu: "Vu avant", pas_vu: "Pas vu", rappel: "Rappel vidéo" } as const;

export function localeLabel(locale: string | null): string {
  if (!locale) return "—";
  return isLocale(locale) ? LOCALE_ADMIN_NAMES[locale] : locale;
}

export function deviceLabel(device: string | null): string {
  if (!device) return "—";
  return DEVICE_LABELS[device as keyof typeof DEVICE_LABELS] ?? device;
}

export function legacyNote(session: SessionRow): string {
  const rating = session.questionnaire_responses?.experience_rating;
  return typeof rating === "number" ? `${rating}/10` : "—";
}

/** What the session itself says of its bugs, added to the traces. */
export function sessionFacts(session: SessionRow): SessionFacts {
  const data = conversationalData(session);
  const context = data?.session_context;
  const gmFallbacks = (session.conversation_log ?? []).flatMap((message, index) =>
    message.gmFallback ? [{ ...message.gmFallback, turn: index }] : []);
  return {
    sessionId: session.id,
    micErrors: context?.mic_errors ?? null,
    avatarFallback: context?.avatar_fallback ?? null,
    gmFallbacks: gmFallbacks as SessionFacts["gmFallbacks"],
  };
}

/** What the chosen number adds to the questionnaire, in the author's words. */
export function videoQuestionsEffect(count: number): string {
  if (count === 0) return "Aucune question sur une vidéo précise. La relance habituelle reste.";
  if (count === 1) return "1 question, sur la vidéo la plus douteuse. Elle prend la place de la relance : au plus une question en plus, comme avant.";
  const worked = workedShare(count);
  const doubtful = count - worked;
  return `${count} questions au plus : ${doubtful} sur ${doubtful > 1 ? "les vidéos les plus douteuses" : "la vidéo la plus douteuse"}, ${worked} sur ${worked > 1 ? "celles qui semblent" : "celle qui semble"} avoir le mieux marché. Jusqu'à ${count - 1} question${count > 2 ? "s" : ""} de plus qu'avec une seule.`;
}
