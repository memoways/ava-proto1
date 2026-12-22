// Reads the facts of an outage and says how bad it is, what it probably is and what to do.
// Fixed rules, no model call: it costs nothing and still works when the model is what is down.
import type { IncidentMessage } from "./incidentAlerts.ts";

export interface IncidentDetail {
  count: number;
  /** Model feature, voice, transcription or video provider; for a mute call, the step where the reply stopped. */
  source: string | null;
  model: string | null;
  code: string | null;
  message: string | null;
}

/** From `private.incident_context`. Absent while that migration is not online. */
export interface IncidentContext {
  errors: number;
  sessions: string[];
  details: IncidentDetail[];
  activeCalls: number;
  lastOkAt: string | null;
  otherOpen: string[];
}

export interface Diagnosis {
  severity: 1 | 2 | 3 | 4 | 5;
  /** What the players live through. */
  impact: string;
  /** Probable cause. A guess from the error, to be checked. */
  cause: string;
  /** What to do now, in order. */
  actions: string[];
  /** Lead for a lasting fix. */
  fix: string;
  /** Where Claude starts reading. */
  files: string[];
}

export const SEVERITIES = {
  1: "à suivre", 2: "gênant, l'appel continue", 3: "un appel est abîmé", 4: "des appels sont bloqués", 5: "plus aucun appel ne marche",
} as const;

const ADMIN = "https://ava-proto1.lovable.app/admin";
const STATUS: Record<string, string> = {
  openrouter: "https://status.openrouter.ai", elevenlabs: "https://status.elevenlabs.io", deepgram: "https://status.deepgram.com",
  gradium: "https://status.gradium.ai", tavus: "https://status.tavus.io", anam: "https://status.anam.ai",
};
const LLM_FILES = ["supabase/functions/proxy-llm/index.ts", "src/services/openRouterLLM.ts", "src/services/llmModelCapabilities.ts"];
const FILES: Record<string, string[]> = {
  llm: LLM_FILES, llm_side: LLM_FILES,
  rate_limit: ["supabase/functions/_shared/gameRequestGuard.ts", ...LLM_FILES.slice(0, 2)],
  tts: ["src/services/tts/queue.ts", "supabase/functions/proxy-tts/index.ts"],
  stt: ["src/services/stt/index.ts", "supabase/functions/proxy-stt-config"],
  video: ["src/services/streamingAvatar/registry.ts", "supabase/functions/streaming-avatar-session/index.ts"],
  muted: ["src/pages/IndexPRD4.tsx", "src/services/openRouterLLM.ts", "src/services/tts/queue.ts"],
};

/** One readable line: the provider's own sentence when there is one, without key, email nor account. */
export function cleanError(raw: string | null | undefined, limit = 220): string {
  const text = (raw ?? "").replace(/\\+n/g, " ").replace(/\\+"/g, '"').replace(/\s+/g, " ").trim();
  const sentences = [...new Set([...text.matchAll(/"message" ?: ?"([^"]+)/g)].map((match) => match[1].trim()))];
  const status = text.match(/^(?:HTTP|LLM error:?) \d{3}/)?.[0];
  const line = (sentences.length ? `${status ? `${status} : ` : ""}${sentences.join(" / ")}` : text)
    .replace(/"user_id" ?: ?"[^"]*"?/g, "")
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[masqué]")
    .replace(/\b(?:sk|pk|rk|bearer)[-_ ][\w.-]{6,}/gi, "[masqué]")
    .replace(/[\w-]{32,}/g, "[masqué]");
  return line.length > limit ? `${line.slice(0, limit - 1)}…` : line;
}

const sentence = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

type Cause = "gone" | "credit" | "key" | "own_limit" | "limit" | "slow" | "provider" | "network" | "unknown";

function causeOf(detail: IncidentDetail | undefined): Cause {
  const message = detail?.message ?? "";
  const code = Number(message.match(/^(?:HTTP|LLM error:?) (\d{3})/)?.[1] ?? detail?.code ?? 0);
  if (code === 402 || /quota|insufficient|credit/i.test(message)) return "credit";
  // Our own guard answers this exact sentence; the provider's refusal is wrapped in « OpenRouter error ».
  if (code === 429) return /openrouter error/i.test(message) ? "limit" : /rate limit exceeded/i.test(message) ? "own_limit" : "limit";
  if (code === 404) return "gone";
  if (code === 401 || code === 403) return "key";
  if (code === 408 || code === 504 || /timed? ?out/i.test(message)) return "slow";
  if (code >= 500) return "provider";
  if (/failed to fetch|load failed|networkerror|no response body|network/i.test(message)) return "network";
  return "unknown";
}

/** The service behind the error, as a name to show and its status page. */
function serviceOf(message: IncidentMessage, detail: IncidentDetail | undefined): { name: string; status: string | null } {
  if (message.kind === "service" && message.subject !== "tts" && message.subject !== "stt") return { name: "OpenRouter", status: STATUS.openrouter };
  const source = detail?.source ?? "";
  const key = Object.keys(STATUS).find((name) => source.toLowerCase().includes(name));
  return { name: source ? sentence(source) : "Le service", status: key ? STATUS[key] : null };
}

export function diagnose(message: IncidentMessage): Diagnosis {
  const { kind, subject, calls, environment } = message;
  const context = message.context;
  const detail = context?.details[0];
  const cause = causeOf(detail);
  const service = serviceOf(message, detail);
  const files = FILES[kind === "service" ? subject : kind] ?? LLM_FILES;
  // Alone in the room, one blocked call is every call.
  const everyone = calls >= Math.max(context?.activeCalls ?? 0, 1);
  const model = detail?.model ? `« ${detail.model} »` : "utilisé";
  const pick = `choisis l'environnement « ${environment} » en haut de la page`;
  const llmConfig = `${ADMIN}/technique/configuration-llm`;
  const statusStep = service.status ? [`Regarde si la panne est connue : ${service.status}`] : [];

  if (kind === "video") {
    return {
      severity: 2, impact: "L'image du personnage disparaît. L'appel continue avec la voix seule.", files,
      cause: `${service.name} coupe la vidéo pendant l'appel, dans plusieurs appels à la fois. C'est donc plutôt le service vidéo que l'ordinateur d'un joueur.`,
      actions: [
        ...statusStep,
        `Si ça continue, passe tout en voix : ${ADMIN}/diffusion/festival, ${pick}, puis allume « Voix partout (coupe-circuit) ».`,
        "Quand tout est revenu, éteins ce réglage.",
      ],
      fix: "Comparer la raison de coupure des appels touchés : même raison partout = fournisseur ou quota de minutes, raisons différentes = réseau ou notre code.",
    };
  }

  if (subject === "volume") {
    return {
      severity: 3, files: ["supabase/functions/_shared/gameRequestGuard.ts", "supabase/migrations/20261222200000_edge_rate_caps.sql"],
      impact: "Une limite globale ou par adresse est à moitié consommée, ou dépassée. Au-delà, des demandes sont refusées.",
      cause: "Beaucoup plus de demandes que d'habitude : un test de charge, une salle pleine derrière la même adresse, ou un script.",
      actions: [
        "Si tu attends du monde (salle, test), demande à Claude de relever le plafond.",
        "Sinon, colle le prompt ci-dessous dans Claude.",
      ],
      fix: "Lire private.edge_rate_counters et private.edge_address_identities, comparer à private.edge_rate_caps.",
    };
  }

  if (kind === "muted") {
    const steps: Record<string, string> = {
      stt: "La parole du joueur n'arrive pas en texte : la transcription ne rend rien.",
      llm: "Le texte du joueur est bien arrivé, mais le modèle n'a rien répondu.",
      text: "Le modèle a répondu, mais sa réplique n'a jamais été envoyée à la voix.",
      output: `La réplique a été envoyée${detail?.model ? ` (sortie « ${detail.model} »)` : ""}, mais aucun son n'est sorti.`,
    };
    return {
      severity: calls < 2 ? 3 : everyone ? 5 : 4, files,
      impact: calls < 2 ? "Une personne parle, et le personnage ne lui répond plus." : `Dans ${calls} appels, le personnage ne répond plus.`,
      cause: steps[detail?.source ?? ""] ?? "Le personnage rate plusieurs réponses de suite. L'étape en cause n'est pas connue.",
      actions: [
        "Demande à la personne de raccrocher et de rappeler.",
        ...(calls > 1 && detail?.source === "output"
          ? [`Plusieurs appels muets : passe tout en voix. ${ADMIN}/diffusion/festival, ${pick}, allume « Voix partout (coupe-circuit) ».`] : []),
        "Si c'est encore muet, colle le prompt ci-dessous dans Claude.",
      ],
      fix: "Lire le déroulé des tours ratés et trouver la première étape sans heure : c'est elle qui bloque.",
    };
  }

  const side = subject === "llm_side"
    || (subject === "rate_limit" && !!context?.details.length && context.details.every((item) => item.source !== "prd4_chat"));
  const severity = side ? 2 : subject === "rate_limit" && cause === "own_limit" && calls < 2 ? 3 : everyone ? 5 : 4;
  const impact = side ? "Le personnage parle toujours. Sa mémoire, la direction de l'appel ou le choix des images ne suivent plus."
    : subject === "tts" ? "Le personnage a une réponse, mais elle n'est pas dite."
    : subject === "stt" ? "Le joueur parle, mais le personnage ne reçoit pas ses paroles."
    : "Le personnage ne peut plus répondre.";
  const isModel = subject !== "tts" && subject !== "stt";
  const change = isModel
    ? `change de modèle : ${llmConfig}, ${pick}, choisis un autre modèle dans la partie « ${side ? "Game Master" : "Agent Max (conversation)"} » et enregistre. Puis refais un appel.`
    : subject === "tts"
      ? `change de service de voix : ${ADMIN}/technique/configuration-tts, ${pick}, enregistre, puis refais un appel.`
      : `change de service de transcription : ${ADMIN}/technique/configuration-stt, ${pick}, enregistre, puis refais un appel.`;

  const byCause: Record<Cause, Pick<Diagnosis, "cause" | "actions" | "fix">> = {
    gone: {
      cause: isModel ? `Le modèle ${model} n'existe plus ou n'est plus proposé par ${service.name}.` : `${service.name} ne trouve plus la voix ou le modèle demandé.`,
      actions: [`Attendre ne sert à rien : ${change}`], fix: "Remplacer ce modèle partout où il est encore choisi, et prévoir un modèle de secours automatique.",
    },
    credit: {
      cause: `Le crédit ou le quota du compte ${service.name} est sans doute épuisé.`,
      actions: [isModel ? "Attendre ne sert à rien. Recharge le compte OpenRouter : https://openrouter.ai/settings/credits" : `Ouvre ton compte ${service.name}, vérifie le crédit et recharge.`, "Refais un appel."],
      fix: "Ajouter une alerte avant l'épuisement du crédit.",
    },
    key: {
      cause: `${service.name} refuse notre clé d'accès : clé changée, expirée, ou sans le bon droit.`,
      actions: [`Vérifie la clé dans ton compte ${service.name}, puis son secret dans Lovable. Ne colle jamais la clé dans un chat.`, "Refais un appel."],
      fix: "Vérifier quel secret la fonction lit, et quel droit manque à la clé.",
    },
    own_limit: {
      cause: "C'est notre propre limite qui bloque : 60 demandes au modèle par minute et par joueur. Le fournisseur n'est pas en cause.",
      actions: ["Attends une minute : la limite se lève toute seule.", "Arrête les tests ou les bancs d'essai lancés avec le même compte.", "Si c'est un seul joueur normal, colle le prompt ci-dessous dans Claude."],
      fix: "Compter les demandes par tour : soit un appel en fait trop, soit la limite est trop basse pour un appel normal.",
    },
    limit: {
      cause: `${service.name} reçoit trop de demandes et nous freine.`,
      actions: ["Attends deux minutes.", ...statusStep, `Si ça continue, ${change}`],
      fix: "Vérifier la limite du compte et prévoir un second modèle ou service quand le premier freine.",
    },
    slow: {
      cause: `${service.name} met trop de temps à répondre. Il est sans doute surchargé.`,
      actions: [...statusStep, `Si ça dure plus de cinq minutes, ${change}`],
      fix: "Comparer les délais avant et pendant la panne, puis prévoir une bascule automatique après un délai dépassé.",
    },
    provider: {
      cause: `La panne est probablement chez ${service.name}, ou chez l'hébergeur derrière lui. Notre code n'est pas le premier suspect.`,
      actions: [...statusStep, `Si ça dure plus de cinq minutes, ${change}`],
      fix: "Prévoir une bascule automatique vers un second modèle ou service.",
    },
    network: {
      cause: calls > 1 ? "Les demandes ne partent pas ou n'aboutissent pas, dans plusieurs appels : réseau du lieu, ou notre fonction serveur arrêtée."
        : "Les demandes d'un seul appel n'aboutissent pas : c'est sans doute la connexion de ce joueur.",
      actions: ["Vérifie le wifi du lieu en ouvrant un autre site.", "Regarde si notre hébergement est en panne : https://status.lovable.dev", "Recharge la page et refais un appel."],
      fix: "Regarder si la fonction serveur a reçu ces demandes : si oui, notre code ; sinon, le réseau.",
    },
    unknown: {
      cause: `L'erreur ne correspond à aucun cas connu. Je ne sais pas encore si elle vient de ${service.name} ou de notre code.`,
      actions: ["Refais un appel pour voir si ça dure.", ...statusStep, "Colle le prompt ci-dessous dans Claude."],
      fix: "Identifier l'erreur exacte, puis l'ajouter aux cas connus de cette alerte.",
    },
  };
  return { severity, impact, files, ...byCause[cause] };
}
