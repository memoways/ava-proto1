/** Lists of the sandbox guide, shared by the two admins. */
export interface GuideItem { name: string; text: string }

export const ISOLATED_SETTINGS: readonly string[] = [
  "Modèle LLM, température, tokens max",
  "Voix TTS (ElevenLabs, Gradium) et paramètres de voix",
  "Provider STT (Deepgram, Gradium, Whisper…) et dictionnaire custom",
  "Réglages du Game Master, de l'orchestration et des personnages",
  "Paramètres RAG (top-k, rerank, etc.)",
  "Configuration de l'avatar streaming",
];

export const SHARED_DATA: readonly GuideItem[] = [
  { name: "Fiches Notion", text: " (personnages, règles, récit) : la synchronisation écrit dans le référentiel commun." },
  { name: "Vidéos / Cinématiques", text: " : seules les vidéos marquées « En ligne » dans Notion sont synchronisées, et elles sont visibles en Production immédiatement." },
  { name: "RAG et embeddings", text: " : le corpus vectoriel est unique. Un rebuild ou un changement de profil d'embeddings agit sur tout le monde." },
  { name: "Secrets et fournisseurs", text: " : il n'y a qu'une seule clé OpenRouter, Voyage, Deepgram, etc. pour tout le projet." },
];

export const GOOD_HABITS: readonly GuideItem[] = [
  { name: "Regarde l'environnement actif", text: " avant chaque modification. Le bandeau en haut te le rappelle." },
  { name: "Ne clique pas sur « Sync Notion » ou « Rebuild RAG »", text: " à la légère : cela touche au contenu partagé." },
  { name: "Synchronise les vidéos", text: " depuis l'onglet Cinématiques uniquement si les vidéos Notion sont prêtes à être en ligne." },
  { name: "Les tests consomment du crédit fournisseur", text: " (OpenRouter, ElevenLabs, etc.) comme du trafic réel, même en sandbox." },
  { name: "En cas de doute", text: ", reviens sur cette page ou demande à Ulrich de vérifier l'environnement actif." },
];
