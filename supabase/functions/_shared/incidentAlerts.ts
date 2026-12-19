// Text of the festival alerts sent to Telegram. Technical facts only: no player name, no speech.

export interface IncidentMessage {
  id: number;
  phase: "open" | "close";
  kind: "service" | "muted" | "video";
  subject: string;
  environment: string;
  calls: number;
  firstSeenAt: string;
  lastSeenAt: string;
  mutedReplies?: number;
}

const FAILURES: Record<string, string> = {
  llm: "le modèle ne répond plus",
  rate_limit: "trop de requêtes, le modèle est bloqué par une limite",
  tts: "la voix du personnage ne sort plus",
  stt: "la transcription du joueur ne marche plus",
};
const RECOVERIES: Record<string, string> = {
  llm: "le modèle répond de nouveau",
  rate_limit: "le modèle n'est plus bloqué",
  tts: "la voix est revenue",
  stt: "la transcription est revenue",
};

const clock = (iso: string) => new Date(iso)
  .toLocaleTimeString("fr-CH", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Zurich" })
  .replace(":", " h ");

const callCount = (calls: number) => `${calls} appel${calls > 1 ? "s" : ""} touché${calls > 1 ? "s" : ""}`;

export function incidentText(message: IncidentMessage): string {
  const { kind, subject, environment, calls } = message;
  if (message.phase === "close") {
    const back = kind === "muted" ? "les personnages répondent de nouveau"
      : kind === "video" ? "la vidéo est revenue"
      : RECOVERIES[subject] ?? "le service est revenu";
    return `✅ ${environment} : ${back}.\nPanne de ${clock(message.firstSeenAt)} à ${clock(message.lastSeenAt)}, ${callCount(calls)}.`;
  }
  const what = kind === "muted"
    ? `${calls > 1 ? `${calls} appels sont muets` : "un appel est muet"}, ${message.mutedReplies ?? 3} réponses ratées de suite`
    : kind === "video" ? "la vidéo coupe. Les appels continuent en voix"
    : FAILURES[subject] ?? "un service est en panne";
  const tail = kind === "muted" ? "" : `\n${callCount(calls)}.`;
  return `🔴 ${environment}, ${clock(message.firstSeenAt)} : ${what}.${tail}`;
}

export type TelegramResult = { ok: true } | { ok: false; reason: "not_configured" | "unauthorized" | "chat_not_found" | "unreachable" };

/** The token is part of the URL: neither the URL nor a fetch error is ever logged or returned. */
export async function sendTelegram(
  config: { token?: string; chatId?: string },
  text: string,
  fetcher: typeof fetch = fetch,
): Promise<TelegramResult> {
  const token = config.token?.trim();
  const chatId = config.chatId?.trim();
  if (!token || !chatId) return { ok: false, reason: "not_configured" };
  try {
    const response = await fetcher(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text }),
      signal: AbortSignal.timeout(8_000),
    });
    await response.body?.cancel();
    if (response.ok) return { ok: true };
    if (response.status === 401 || response.status === 404) return { ok: false, reason: "unauthorized" };
    if (response.status === 400 || response.status === 403) return { ok: false, reason: "chat_not_found" };
    return { ok: false, reason: "unreachable" };
  } catch {
    return { ok: false, reason: "unreachable" };
  }
}
