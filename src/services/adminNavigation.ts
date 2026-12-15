export interface AdminTabGroup {
  id: string;
  label: string;
  path: string;
  /** Shown on hover. */
  description: string;
  tabs: Array<{ id: string; label: string; path: string; description: string }>;
}

export const TAB_GROUPS: AdminTabGroup[] = [
  { id: "account", path: "mon-compte", label: "👤 Mon compte", description: "Mode d'emploi, invitations et présentation de l'expérience.", tabs: [
    { id: "sandbox-guide", path: "mode-emploi", label: "Mode d'emploi", description: "Comment travailler dans son bac à sable." },
    { id: "test-invitations", path: "invitations-de-test", label: "Invitations de test", description: "Créer et suivre les liens envoyés aux testeurs." },
    { id: "architecture", path: "fonctionnement", label: "Comment ça marche", description: "Schéma du déroulement d'un appel." },
  ] },
  { id: "data", path: "donnees", label: "📊 Données", description: "Ce que les joueurs ont fait et répondu.", tabs: [
    { id: "sessions", path: "sessions", label: "Sessions", description: "Historique des appels, tour par tour." },
    { id: "questionnaires", path: "questionnaires", label: "Questionnaires", description: "Questions posées et réponses reçues." },
  ] },
  { id: "content", path: "contenu", label: "📚 Contenu Notion", description: "Ce qui vient de Notion.", tabs: [
    { id: "sync", path: "synchronisation-notion", label: "Sync Notion", description: "Rapatrier les personnages et leurs pages depuis Notion." },
    { id: "videos", path: "videos", label: "Vidéos", description: "Liste des vidéos connues de l'application." },
    { id: "embeddings", path: "embeddings", label: "Embeddings", description: "Fragments indexés pour la recherche de souvenirs." },
  ] },
  { id: "characters", path: "personnages", label: "🎭 Personnages", description: "Fiches des personnages.", tabs: [
    { id: "character-editor", path: "editeur", label: "Éditeur personnage", description: "Lire et modifier la fiche d'un personnage." },
    { id: "character-ids", path: "identifiants", label: "Identifiants", description: "Face, avatar, agent, persona et voix de chaque personnage, saisis une seule fois pour tous les environnements." },
  ] },
  { id: "conversation", path: "conversation", label: "💬 Conversation", description: "Comment le personnage parle et se conduit.", tabs: [
    { id: "gamemaster", path: "orchestration", label: "Orchestration", description: "Configuration du directeur qui analyse chaque tour." },
    { id: "character-runtime", path: "reglages-personnages", label: "Réglages personnages", description: "Voix, tempérament, vidéo et état de chaque personnage." },
    { id: "gm-settings", path: "reglages-game-master", label: "Réglages GM", description: "Ce que le Game Master fait entre deux tours." },
    { id: "speech-workshop", path: "atelier-de-parole", label: "Réglages des voix", description: "Tester à l'écoute les services texte vers voix." },
  ] },
  { id: "video", path: "video", label: "🎬 Vidéo", description: "Les images montrées pendant l'appel.", tabs: [
    { id: "video-triggers", path: "cinematiques", label: "Cinématiques", description: "Quand une cinématique part, et lesquelles." },
    { id: "extracts", path: "extraits", label: "Extraits", description: "Quand un extrait de souvenir s'affiche, et lesquels." },
    { id: "video-decisions", path: "decisions-video", label: "Décisions vidéo", description: "Pourquoi une vidéo a été jouée ou non, et les retours." },
    { id: "video-import", path: "importation-video", label: "Importation vidéo", description: "Ajouter de nouvelles vidéos au catalogue." },
  ] },
  { id: "diffusion", path: "diffusion", label: "📡 Diffusion", description: "Sur quels appareils, en quelles langues, dans quel environnement.", tabs: [
    { id: "devices", path: "appareils", label: "Appareils", description: "Moteur et voix joués sur chaque appareil." },
    { id: "festival", path: "festival", label: "Festival", description: "Places, consommation, budget et coupe-circuit vidéo." },
    { id: "locales", path: "langues", label: "Langues", description: "Langues proposées, traductions et publication." },
    { id: "compare-environments", path: "comparer-environnements", label: "Comparer les environnements", description: "Écarts entre bacs à sable et production, en lecture seule." },
  ] },
  { id: "quality", path: "qualite", label: "📈 Qualité", description: "Mesurer les réponses et les délais.", tabs: [
    { id: "alerts", path: "alertes", label: "Alertes", description: "Anomalies à regarder." },
    { id: "latency", path: "latence-et-blocages", label: "Latence & blocage", description: "Délais de réponse et tours bloqués." },
    { id: "latency-telemetry", path: "latences-posthog", label: "Latences PostHog", description: "Délais mesurés par PostHog." },
    { id: "max-test", path: "laboratoire-rag", label: "Laboratoire RAG", description: "Essayer la recherche de souvenirs." },
    { id: "eval-judge", path: "llm-as-judge", label: "LLM as judge", description: "Faire noter des réponses par un modèle." },
    { id: "pipeline", path: "traces-max", label: "Traces Max", description: "Détail des étapes d'un tour." },
  ] },
  { id: "tech", path: "technique", label: "🔧 Technique avancée", description: "Moteurs, modèles et consommation.", tabs: [
    { id: "stt", path: "configuration-stt", label: "STT Config", description: "Reconnaissance de la voix du joueur." },
    { id: "rag", path: "configuration-rag", label: "RAG Config", description: "Index et recherche de souvenirs." },
    { id: "llm", path: "configuration-llm", label: "LLM Config", description: "Modèles de langage par usage." },
    { id: "voice", path: "configuration-tts", label: "TTS Config", description: "Voix de synthèse des personnages." },
    { id: "streaming-avatar", path: "configuration-avatar", label: "Streaming Avatar Config", description: "Avatars vidéo des personnages." },
    { id: "usage", path: "consommation-llm", label: "Consommation LLM", description: "Jetons et coûts des modèles." },
    { id: "voice-usage", path: "consommation-voix", label: "Consommation Voix", description: "Coûts de la synthèse et de la reconnaissance." },
    { id: "avatar-usage", path: "consommation-avatar", label: "Consommation Streaming Avatar", description: "Minutes et coûts des avatars vidéo." },
  ] },
];

export const LEGACY_GROUP: AdminTabGroup = {
  id: "legacy",
  path: "legacy",
  label: "🗄️ Legacy",
  description: "Anciennes vues, conservées pour consultation.",
  tabs: [{ id: "validator", path: "validateur", label: "Validateur", description: "Ancien validateur anti-hallucination." }, { id: "metrics", path: "metriques-hallucinations", label: "Métriques hallu.", description: "Statistiques de l'ancien validateur." }],
};

export interface AdminLocation {
  group: string;
  tab: string;
  sessionId: string | null;
}

export const DEFAULT_ADMIN_TAB = "sessions";

/** Pages that moved: their old address still opens them. */
export const MOVED_ADMIN_PATHS: Readonly<Record<string, string>> = {
  "/admin/experience/atelier-de-parole": "/admin/conversation/atelier-de-parole",
  "/admin/experience/orchestration": "/admin/conversation/orchestration",
  "/admin/experience/reglages-game-master": "/admin/conversation/reglages-game-master",
  "/admin/experience/reglages-personnages": "/admin/conversation/reglages-personnages",
  "/admin/experience/cinematiques": "/admin/video/cinematiques",
  "/admin/experience/extraits": "/admin/video/extraits",
  "/admin/experience/decisions-video": "/admin/video/decisions-video",
  "/admin/experience/importation-video": "/admin/video/importation-video",
  "/admin/experience/appareils": "/admin/diffusion/appareils",
  "/admin/experience/langues": "/admin/diffusion/langues",
  "/admin/experience/comparer-environnements": "/admin/diffusion/comparer-environnements",
  "/admin/mon-compte/comparer-environnements": "/admin/diffusion/comparer-environnements",
  "/admin/experience/fonctionnement": "/admin/mon-compte/fonctionnement",
};

export function findAdminTab(tabId: string) {
  for (const group of [...TAB_GROUPS, LEGACY_GROUP]) {
    const tab = group.tabs.find((candidate) => candidate.id === tabId);
    if (tab) return { group, tab };
  }
  return null;
}

export function adminTabPath(tabId: string): string {
  const location = findAdminTab(tabId);
  if (!location) return "/admin/donnees/sessions";
  return `/admin/${location.group.path}/${location.tab.path}`;
}

export function adminSessionPath(sessionId: string): string {
  return `${adminTabPath("sessions")}/${encodeURIComponent(sessionId)}`;
}

/** New address of a moved page, or null. */
export function movedAdminPath(pathname: string): string | null {
  return MOVED_ADMIN_PATHS[pathname.replace(/\/+$/, "")] ?? null;
}

export function resolveAdminPath(pathname: string): AdminLocation | null {
  const segments = pathname.split("/").filter(Boolean);
  if (segments[0] !== "admin" || segments.length < 3) return null;
  const group = [...TAB_GROUPS, LEGACY_GROUP].find((candidate) => candidate.path === segments[1]);
  const tab = group?.tabs.find((candidate) => candidate.path === segments[2]);
  if (!group || !tab) return null;

  let sessionId: string | null = null;
  if (tab.id === "sessions" && segments[3]) {
    try {
      sessionId = decodeURIComponent(segments[3]);
    } catch {
      return null;
    }
  }
  if (segments.length > (sessionId ? 4 : 3)) return null;
  return { group: group.id, tab: tab.id, sessionId };
}
