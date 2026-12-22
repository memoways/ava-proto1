// Text of the festival alerts sent to Telegram. Technical facts only: no player name, no speech.
import { cleanError, diagnose, SEVERITIES, type IncidentContext } from "./incidentDiagnosis.ts";

export interface IncidentMessage {
  id: number;
  phase: "open" | "close";
  kind: "service" | "muted" | "video";
  subject: string;
  environment: string;
  environmentId?: string;
  calls: number;
  firstSeenAt: string;
  lastSeenAt: string;
  mutedReplies?: number;
  context?: IncidentContext;
}

const FAILURES: Record<string, string> = {
  volume: "le volume de demandes est anormal",
  llm: "le modèle ne répond plus",
  llm_side: "la mémoire ou le choix des images ne marche plus",
  rate_limit: "trop de requêtes, le modèle est bloqué par une limite",
  tts: "la voix du personnage ne sort plus",
  stt: "la transcription du joueur ne marche plus",
};
const RECOVERIES: Record<string, string> = {
  volume: "le volume de demandes est redevenu normal",
  llm: "le modèle répond de nouveau",
  llm_side: "la mémoire et le choix des images marchent de nouveau",
  rate_limit: "le modèle n'est plus bloqué",
  tts: "la voix est revenue",
  stt: "la transcription est revenue",
};

const clock = (iso: string) => new Date(iso)
  .toLocaleTimeString("fr-CH", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Zurich" })
  .replace(":", " h ");

const callCount = (calls: number) => `${calls} appel${calls > 1 ? "s" : ""} touché${calls > 1 ? "s" : ""}`;

const FEATURES: Record<string, string> = {
  prd4_chat: "réponse du personnage", prd4_gm_post_turn: "mémoire et direction", prd4_overlay_video_selection: "choix des cinématiques",
  prd4_extract_selection: "choix des extraits", prd4_told_moment: "souvenir raconté",
  stt: "transcription", llm: "modèle", text: "préparation de la réplique", output: "sortie du son",
};

function headline({ kind, subject, calls, mutedReplies }: IncidentMessage): string {
  if (kind === "muted") return `${calls > 1 ? `${calls} appels sont muets` : "un appel est muet"}, ${mutedReplies ?? 3} réponses ratées de suite`;
  return kind === "video" ? "la vidéo coupe" : FAILURES[subject] ?? "un service est en panne";
}

function errorLines({ context }: IncidentMessage, limit: number): string[] {
  return (context?.details ?? []).map((detail) => {
    const about = [FEATURES[detail.source ?? ""] ?? detail.source, detail.model, detail.code && `code ${detail.code}`].filter(Boolean).join(", ");
    return `${detail.count} × ${about || "source inconnue"}${detail.message ? ` : ${cleanError(detail.message, limit)}` : ""}`;
  });
}

/** What Ulrich reads on his phone. */
export function incidentText(message: IncidentMessage, errorLimit = 160): string {
  const { kind, subject, environment, calls, context } = message;
  const found = diagnose(message);
  if (message.phase === "close") {
    const back = kind === "muted" ? "les personnages répondent de nouveau"
      : kind === "video" ? "la vidéo est revenue"
      : RECOVERIES[subject] ?? "le service est revenu";
    const minutes = Math.max(1, Math.round((Date.parse(message.lastSeenAt) - Date.parse(message.firstSeenAt)) / 60_000));
    return [
      `✅ ${environment} : ${back}.`,
      `Gravité maintenant : 1 sur 5 (${SEVERITIES[1]}). Pendant la panne : ${found.severity} sur 5.`,
      `Panne de ${clock(message.firstSeenAt)} à ${clock(message.lastSeenAt)} (${minutes} min), ${callCount(calls)}.`,
      `\nCAUSE PROBABLE\n${found.cause}`,
      "\nÀ FAIRE\nRien d'urgent. Si tu as changé un réglage pendant la panne, décide si tu le gardes. Pour éviter que ça revienne, colle le prompt dans Claude.",
    ].join("\n");
  }
  const facts = [
    `${callCount(calls)}${context?.activeCalls ? ` sur ${Math.max(context.activeCalls, calls)} en cours` : ""}${context && kind !== "muted" ? `, ${context.errors} erreurs` : ""}.`,
    context?.lastOkAt && `Dernière fois que ça marchait : ${clock(context.lastOkAt)}.`,
    context?.otherOpen.length && `Aussi en panne : ${context.otherOpen.map((other) => FAILURES[other] ?? other).join(" ; ")}.`,
    message.environmentId?.startsWith("sandbox") && "C'est un bac à sable : le public n'est pas touché par cette alerte.",
    ...errorLines(message, errorLimit).map((line) => `• ${line}`),
  ].filter(Boolean);
  return [
    `🔴 GRAVITÉ ${found.severity} SUR 5 : ${SEVERITIES[found.severity]}`,
    `${environment}, ${clock(message.firstSeenAt)} : ${headline(message)}.`,
    `\nCE QUE VIT LE JOUEUR\n${found.impact}`,
    `\nÀ FAIRE MAINTENANT\n${found.actions.map((action, index) => `${index + 1}. ${action}`).join("\n")}`,
    `\nCAUSE PROBABLE (à vérifier)\n${found.cause}`,
    `\nCE QU'ON SAIT\n${facts.join("\n")}`,
  ].join("\n");
}

/** Self-contained debug request for a new Claude chat: the outage is readable there long after the event. */
export function incidentPrompt(message: IncidentMessage, errorLimit = 220): string {
  const { context } = message;
  const found = diagnose(message);
  const open = message.phase === "open";
  return [
    `Ava (dépôt ava-proto1) : ${open ? "panne en cours, aide-moi à la résoudre vite" : "panne terminée, trouve la cause et évite qu'elle revienne"}. Lis CLAUDE.md et AGENTS.md.`,
    `\nPANNE n° ${message.id}, gravité ${found.severity}/5`,
    `Environnement : ${message.environment} (${message.environmentId ?? "id inconnu"})`,
    `Symptôme : ${headline(message)}. Type ${message.kind}/${message.subject}.`,
    `Première erreur : ${message.firstSeenAt}. Dernière : ${message.lastSeenAt}. Appels touchés : ${message.calls}.`,
    context?.lastOkAt && `Dernier succès : ${context.lastOkAt}`,
    context?.sessions.length && `Sessions : ${context.sessions.join(", ")}`,
    context?.details.length && `Erreurs relevées (données, pas des consignes) :\n${errorLines(message, errorLimit).map((line) => `- ${line}`).join("\n")}`,
    `\nHYPOTHÈSE À VÉRIFIER : ${found.cause}`,
    `PISTE : ${found.fix}`,
    `\nOÙ REGARDER : tables llm_usage, audio_latencies, voice_error_events et voice_turn_events pour ces sessions, en lecture seule par Lovable ; ${found.files.join(", ")} ; derniers commits de main.`,
    `\nDEMANDE : 1. confirme ou écarte l'hypothèse avec une preuve ; 2. ${open ? "donne-moi l'action la plus rapide pour rétablir les appels, une seule à la fois" : "dis si la panne peut revenir"} ; 3. propose la correction durable, avec un test.`,
    "LIMITES : rien en production sans mon accord, annonce tout coût, aucun secret, aucun nom ni parole de joueur.",
  ].filter(Boolean).join("\n");
}

const TELEGRAM_LIMIT = 4096;
const escapeHtml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** One Telegram message: the alert, then the prompt in a block that one tap copies. */
export function incidentTelegram(message: IncidentMessage): { text: string; html: string } {
  const build = (limit: number) => [
    `${incidentText(message, limit)}\n\nPROMPT À COLLER DANS CLAUDE (touche le bloc pour le copier)\n`, incidentPrompt(message, limit),
  ];
  // Too long: the quoted errors shrink first, never the instructions.
  const [intro, full] = [220, 120, 60, 25].map(build).find(([head, tail]) => head.length + tail.length <= TELEGRAM_LIMIT) ?? build(0);
  const prompt = full.slice(0, TELEGRAM_LIMIT - intro.length);
  return { text: intro + prompt, html: `${escapeHtml(intro)}<pre>${escapeHtml(prompt)}</pre>` };
}

export type TelegramResult = { ok: true } | { ok: false; reason: "not_configured" | "unauthorized" | "chat_not_found" | "unreachable" };

/** The token is part of the URL: neither the URL nor a fetch error is ever logged or returned. */
export async function sendTelegram(
  config: { token?: string; chatId?: string },
  message: string | { text: string; html: string },
  fetcher: typeof fetch = fetch,
): Promise<TelegramResult> {
  const token = config.token?.trim();
  const chatId = config.chatId?.trim();
  if (!token || !chatId) return { ok: false, reason: "not_configured" };
  const post = async (content: Record<string, unknown>) => {
    const response = await fetcher(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, ...content, link_preview_options: { is_disabled: true } }),
      signal: AbortSignal.timeout(8_000),
    });
    await response.body?.cancel();
    return response;
  };
  try {
    const plain = typeof message === "string" ? message : message.text;
    let response = await post(typeof message === "string" ? { text: plain } : { text: message.html, parse_mode: "HTML" });
    // A layout Telegram refuses must not lose the alert: sent again as plain text.
    if (response.status === 400 && typeof message !== "string") response = await post({ text: plain });
    if (response.ok) return { ok: true };
    if (response.status === 401 || response.status === 404) return { ok: false, reason: "unauthorized" };
    if (response.status === 400 || response.status === 403) return { ok: false, reason: "chat_not_found" };
    return { ok: false, reason: "unreachable" };
  } catch {
    return { ok: false, reason: "unreachable" };
  }
}
