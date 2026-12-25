import { adminTabPath } from "@/services/adminNavigation";

/**
 * Menu of the new admin (docs/plan_admin_v2.md). Only the order and the names are new: each entry
 * points to a tab of `adminNavigation.ts`, whose address does not change, or to a page of its own (`OWN_PATHS`).
 * Kept apart from `adminNavigation.ts`, which the player downloads.
 */
export type AdminV2Group = "Expérience" | "Diffusion" | "Retours" | "Surveillance" | "Tests internes" | "Moteurs";

export interface AdminV2Page {
  /** Id in docs/inventaire_reglages_admin.json. */
  id: string;
  title: string;
  description: string;
  /** Absent: alone at the top of the menu. "Pied": bottom of the menu. "Hors menu": opened from the top bar. */
  group?: AdminV2Group | "Pied" | "Hors menu";
  /** Current tabs shown by the page, in order, and the pages of its own. */
  tabs: ReadonlyArray<{ id: string; label: string }>;
}

export const ADMIN_V2_GROUPS: readonly AdminV2Group[] = ["Expérience", "Diffusion", "Retours", "Surveillance", "Tests internes", "Moteurs"];
/** Folded until someone opens them. */
export const ADMIN_V2_FOLDED_GROUPS: readonly AdminV2Group[] = ["Tests internes", "Moteurs"];

export const ADMIN_V2_MENU: readonly AdminV2Page[] = [
  { id: "cockpit", title: "Cockpit", description: "L’état du jeu en ce moment.", tabs: [{ id: "cockpit", label: "Cockpit" }] },
  { id: "personnages", title: "Personnages", group: "Expérience", description: "Qui peut être appelé, sa voix, son caractère, sa vidéo et sa fiche.", tabs: [
    { id: "character-runtime", label: "Réglages" },
    { id: "character-attitude", label: "Attitude et parole" },
    { id: "character-editor", label: "Fiches" },
    { id: "character-lines", label: "Répliques" },
    { id: "character-ids", label: "Identifiants" },
    { id: "sync", label: "Synchro Notion" },
  ] },
  { id: "appel", title: "Appel & rythme", group: "Expérience", description: "Durée de l’appel, prise de parole et fin de partie.", tabs: [{ id: "gamemaster", label: "Appel" }] },
  { id: "gm", title: "Game Master", group: "Expérience", description: "Le directeur de jeu : il lit chaque échange, retient, conseille le personnage et peut lancer une vidéo.", tabs: [{ id: "gm-settings", label: "Game Master" }] },
  { id: "cinematiques", title: "Cinématiques & extraits", group: "Expérience", description: "Les images montrées pendant l’appel.", tabs: [
    { id: "video-triggers", label: "Cinématiques" },
    { id: "extracts", label: "Extraits" },
    { id: "videos", label: "Vidéos AVA" },
    { id: "video-import", label: "Importer" },
  ] },
  { id: "festival", title: "Festival & places", group: "Diffusion", description: "Combien de personnes jouent en même temps, et le budget.", tabs: [{ id: "festival", label: "Festival" }] },
  { id: "appareils", title: "Appareils", group: "Diffusion", description: "Vidéo ou voix, et quelle voix, sur chaque appareil.", tabs: [{ id: "devices", label: "Appareils" }] },
  { id: "langues", title: "Langues", group: "Diffusion", description: "Les langues proposées, leurs textes et leurs voix.", tabs: [{ id: "locales", label: "Langues" }] },
  { id: "acces", title: "Accès & invitations", group: "Diffusion", description: "Liens envoyés aux testeurs et mot de passe du site.", tabs: [{ id: "test-invitations", label: "Accès" }] },
  { id: "parties", title: "Parties", group: "Retours", description: "Relire les appels, phrase par phrase.", tabs: [{ id: "sessions", label: "Parties" }] },
  { id: "questionnaires", title: "Questionnaires", group: "Retours", description: "Réponses des joueurs et questions posées.", tabs: [{ id: "questionnaires", label: "Questionnaires" }] },
  { id: "decisions", title: "Décisions vidéo", group: "Retours", description: "Pourquoi une image a été montrée, ou non.", tabs: [{ id: "video-decisions", label: "Décisions" }] },
  { id: "alertes", title: "Alertes & latences", group: "Surveillance", description: "Ce qui a mal fonctionné et le temps de réponse.", tabs: [
    { id: "alerts", label: "Alertes" },
    { id: "latency", label: "Latence & blocage" },
    { id: "latency-internes", label: "Télémétrie interne" },
    { id: "latency-telemetry", label: "Latences PostHog" },
  ] },
  { id: "couts", title: "Coûts", group: "Surveillance", description: "Ce que coûtent les modèles, les voix et la vidéo.", tabs: [
    { id: "usage", label: "Modèles (LLM)" },
    { id: "voice-usage", label: "Voix" },
    { id: "avatar-usage", label: "Avatars vidéo" },
  ] },
  { id: "modes-test", title: "Modes de test", group: "Tests internes", description: "Interrupteurs réservés à l’équipe.", tabs: [{ id: "modes-test", label: "Modes de test" }] },
  { id: "essais", title: "Essais voix & mémoire", group: "Tests internes", description: "Écouter des voix et chercher un souvenir, sans lancer de partie.", tabs: [
    { id: "speech-workshop", label: "Voix" },
    { id: "max-test", label: "Mémoire" },
  ] },
  { id: "traces", title: "Traces & notation", group: "Tests internes", description: "Le détail d’une réponse, étape par étape.", tabs: [
    { id: "pipeline", label: "Traces" },
    { id: "eval-judge", label: "Notation" },
  ] },
  { id: "voix", title: "Voix & écoute", group: "Moteurs", description: "Les services qui parlent et ceux qui écoutent.", tabs: [
    { id: "voice", label: "Voix" },
    { id: "stt", label: "Écoute" },
  ] },
  { id: "avatars", title: "Avatars vidéo", group: "Moteurs", description: "Les services qui animent les visages.", tabs: [{ id: "streaming-avatar", label: "Avatars" }] },
  { id: "modeles", title: "Modèles & mémoire", group: "Moteurs", description: "Les modèles qui écrivent les réponses et retrouvent les souvenirs.", tabs: [
    { id: "llm", label: "Modèles" },
    { id: "rag", label: "Mémoire" },
    { id: "embeddings", label: "Fragments" },
  ] },
  { id: "aide", title: "Mode d’emploi", group: "Pied", description: "Comment travailler dans son bac à sable.", tabs: [
    { id: "sandbox-guide", label: "Guide" },
    { id: "architecture", label: "Schéma d’un appel" },
    { id: "validator", label: "Ancien validateur" },
    { id: "metrics", label: "Anciennes mesures" },
  ] },
  { id: "comparer", title: "Comparer les environnements", group: "Hors menu", description: "Les écarts entre la production et les bacs à sable.", tabs: [{ id: "compare-environments", label: "Comparer" }] },
];

/** Pages with something to show today. */
export const SHOWN_ADMIN_V2_PAGES = ADMIN_V2_MENU.filter((page) => page.tabs.length > 0);

/** Pages the current admin does not have: it opens its first page at these addresses. */
const OWN_PATHS: Readonly<Record<string, string>> = {
  cockpit: "/admin/cockpit",
  "character-attitude": "/admin/personnages/attitude",
  "character-lines": "/admin/personnages/repliques",
  "modes-test": "/admin/tests/modes",
  "latency-internes": "/admin/surveillance/telemetrie-interne",
};
export const OWN_ADMIN_V2_TABS: readonly string[] = Object.keys(OWN_PATHS);

/** The new admin opens on the Cockpit. */
export function ownAdminV2Tab(pathname: string): string | null {
  const path = pathname.replace(/\/+$/, "");
  if (path === "/admin") return "cockpit";
  return OWN_ADMIN_V2_TABS.find((tab) => OWN_PATHS[tab] === path) ?? null;
}

export function adminV2TabPath(tabId: string): string {
  return OWN_PATHS[tabId] ?? adminTabPath(tabId);
}

export function adminV2PageOf(tabId: string): AdminV2Page {
  const page = ADMIN_V2_MENU.find((candidate) => candidate.tabs.some((tab) => tab.id === tabId));
  if (!page) throw new Error(`Onglet absent du menu du nouvel admin : ${tabId}`);
  return page;
}
