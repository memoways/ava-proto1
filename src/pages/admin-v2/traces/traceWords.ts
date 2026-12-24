import { MEMORY_LISTS, memoryListSizes } from "@/components/admin/traces/traceFormat";

export interface Tag { text: string; tone?: "ok" | "watch" | "bad" }
export const tagClass = (tone?: Tag["tone"]) => (tone ? `adm2-tag adm2-tag-${tone}` : "adm2-tag");

const STEP_STATES: Record<string, Tag> = {
  complete: { text: "terminé" },
  uploaded: { text: "enregistrée" },
  syncing: { text: "synchronisation", tone: "watch" },
  pending: { text: "en attente", tone: "watch" },
  not_executed: { text: "non exécuté" },
  error: { text: "erreur", tone: "bad" },
};
export const stepState = (status: string): Tag => STEP_STATES[status] ?? { text: status, tone: "watch" };

export const TRACE_STATES: Record<string, Tag> = {
  complete: { text: "Complet", tone: "ok" },
  causal_complete: { text: "Réponse terminée, analyse en attente", tone: "watch" },
  error: { text: "Erreur", tone: "bad" },
};

export const SOURCES: Record<string, Tag> = {
  llm: { text: "Réponse du modèle", tone: "ok" },
  fallback: { text: "Réponse de secours", tone: "bad" },
  identity_guard: { text: "Garde d’identité", tone: "watch" },
};

/** Decision taken for one piece of the prompt, and why. */
export const DECISIONS: Record<string, Tag & { why?: string }> = {
  selected: { text: "retenu", tone: "ok" },
  duplicate_static: { text: "doublon de la fiche", why: "déjà dit dans la fiche du personnage" },
  duplicate_memory: { text: "doublon de la mémoire", why: "déjà dit dans la mémoire de la conversation" },
  lower_rank: { text: "moins bien classé", why: "redit un souvenir mieux classé" },
  budget: { text: "budget", tone: "watch", why: "plus de place sous le plafond" },
  empty: { text: "vide" },
};
export const decision = (status: string) => DECISIONS[status] ?? { text: status };

export const omission = (reason: string) => (reason === "budget_contexte_epuise" ? "retiré, plus de place sous le plafond" : reason === "section_vide" ? "vide" : `retiré : ${reason}`);

const LIST_NAMES: Record<(typeof MEMORY_LISTS)[number], string> = {
  userFacts: "faits", maxDisclosures: "révélations", commitments: "engagements", openThreads: "sujets ouverts", topics: "thèmes",
};
/** « faits 2, thèmes 1 », without the empty lists. */
export const memoryDetail = (memory: unknown): string => memoryListSizes(memory)
  .map((size, index) => (size ? `${LIST_NAMES[MEMORY_LISTS[index]]} ${size}` : "")).filter(Boolean).join(", ");

const REASONS: Record<string, string> = {
  consolidated_into_post_turn: "regroupé avec l’analyse après le tour",
  disabled_in_prd4_live: "coupé dans le jeu actuel",
};
export const notRunBecause = (step: unknown): string | null => {
  const { status, reason } = (step ?? {}) as { status?: string; reason?: string };
  return status === "not_executed" && reason ? REASONS[reason] ?? reason : null;
};

/** Title and explanation of a failed memory search; the raw message is shown apart. */
export function searchFailure(raw: string): { title: string; text: string } {
  const timeout = raw.match(/timed out after (\d+)\s*ms/i)?.[1];
  const http = raw.match(/^HTTP (\d{3})/)?.[1];
  return {
    title: timeout ? `Souvenirs interrompus après ${Number(timeout).toLocaleString("fr-CH")} ms` : http ? `Recherche de souvenirs en échec (erreur ${http})` : "Recherche de souvenirs en échec",
    text: `${timeout ? "La recherche était encore en cours. " : ""}Le tour a continué sans souvenirs.`,
  };
}
