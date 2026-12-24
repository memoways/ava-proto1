/** Pages with settings of their own in each environment (checked against `settingSources.json`). */
export const PAGES_WITH_GAPS: readonly string[] = [
  "personnages", "appel", "gm", "cinematiques", "festival", "appareils", "langues", "questionnaires", "alertes",
  "modes-test", "essais", "traces", "voix", "avatars", "modeles", "aide",
];

/** Tabs of these pages that only read: nothing to compare there. */
export const TABS_WITHOUT_SETTINGS: readonly string[] = ["latency", "latency-internes", "latency-telemetry", "pipeline", "max-test", "embeddings"];
