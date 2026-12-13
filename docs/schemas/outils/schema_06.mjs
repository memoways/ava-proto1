// Schéma 6 : données, sessions et usages. Regénérer : node docs/schemas/outils/schema_06.mjs
// Comptages : lectures seules du 13/12/2026 (base de l'app ; PostHog « AVA prototype 1 », 30 jours). Aucune parole de joueur recopiée.
import fs from "node:fs";
import { render, mmd } from "./rendu.mjs";

const OUT = new URL("../", import.meta.url).pathname;
const footer = "Comptages du 13/12 · vérifié le 13/12 sur main <code>534d0921</code>";
const css = ".el{font-size:11px;pointer-events:none}footer,footer code{font-size:11px}.n text.t{font-size:12px}.n text.s{font-size:11px}";
const n = (k, c, x, y, w, h, t, s, tip, info) => ({ k, c, x, y, w, h, t, s, tip, info });
const e = (a, b, d, extra = {}) => ({ a, b, d, ...extra });

const clair = {
  footer, css,
  title: "Ce que l'app garde d'une partie",
  niveau: "En clair",
  aide: "Cliquez une boîte",
  viewBox: "0 0 480 400",
  groups: [{ x: 2, y: 68, w: 476, h: 150, t: "Base de l'app" }, { x: 2, y: 226, w: 476, h: 76, t: "Ailleurs" }],
  nodes: [
    n("partie", "ext", 120, 6, 240, 46, "Une partie", ["l'appel puis le questionnaire"], "Ce qui se passe", "<p>Un joueur entre, parle avec Max et Emma, puis répond à quelques questions.</p>"),
    n("ses", "data", 8, 90, 228, 58, "La fiche de la partie", ["la conversation écrite,", "les réponses au questionnaire"], "Contient des paroles de joueurs", "<p>Ce que le joueur et les personnages ont dit, les réponses au questionnaire, le type d'appareil, la langue, l'environnement. <b>C'est ici que sont les paroles.</b></p>"),
    n("mes", "data", 244, 90, 228, 58, "Les mesures", ["temps de réponse, coûts,", "pannes du micro"], "Pour régler et surveiller", "<p>Combien de temps chaque étape a pris, ce que les IA ont coûté, les erreurs.</p>"),
    n("jou", "data", 8, 154, 228, 58, "Le journal du jeu", ["vidéos montrées ou refusées,", "passages de Max à Emma"], "Ce qui s'est passé", "<p>Chaque vidéo proposée, jouée ou refusée (avec la raison), et chaque passage d'un personnage à l'autre.</p>"),
    n("ret", "humain", 244, 154, 228, 58, "Les retours de l'équipe", ["notes sur les vidéos,", "commentaires"], "Donnés pendant les tests", "<p>Les avis donnés par l'équipe sur les vidéos pendant un test.</p>"),
    n("ph", "ext", 8, 248, 228, 46, "Outils de statistiques", ["des événements, sans paroles"], "PostHog et Grain", "<p>PostHog (serveurs en Europe) et Grain reçoivent des événements (« un appel a commencé »), sans transcription ni réponses libres.</p>"),
    n("no", "ext", 244, 248, 228, 46, "Notion", ["copie du questionnaire"], "Lu par l'équipe", "<p>Les réponses au questionnaire sont aussi copiées dans Notion.</p>"),
    n("adm", "humain", 120, 330, 240, 46, "L'administration", ["lire, exporter, supprimer"], "Et la suppression ?", "<p>Supprimer une partie efface sa fiche, son journal et les retours liés. <b>Pas tout</b> : des mesures restent, sans lien avec une fiche, et la copie du questionnaire reste dans Notion.</p><p>Aucune suppression automatique après un certain temps n'a été trouvée.</p>"),
  ],
  edges: [
    e("partie", "ses", "M240 52V60H122V90"),
    e("partie", "mes", "M240 52V60H358V90"),
  ],
  notes: [{ x: 240, y: 318, t: "L'équipe consulte tout cela dans :" }],
};

const tables = {
  footer, css,
  title: "Les tables d'une partie",
  niveau: "Technique",
  aide: "Cliquez une table",
  viewBox: "0 0 480 402",
  groups: [
    { x: 2, y: 2, w: 234, h: 344, t: "Partent avec la partie" },
    { x: 244, y: 2, w: 234, h: 344, t: "Restent après suppression" },
  ],
  nodes: [
    n("s", "data", 8, 24, 222, 46, "sessions", ["315 lignes depuis le 08/03"], "La fiche de la partie", "<p><code>conversation_log</code> (paroles), <code>questionnaire_responses</code>, posture, mémoire de conversation, note admin, environnement, contexte (public, test, bac à sable, interne), appareil, langue, temps de l'avatar. 41 lignes sur les 7 derniers jours ; en prod 89, la dernière du 26/10.</p>"),
    n("ev", "data", 8, 78, 222, 46, "experience_events", ["2852 événements depuis le 09/08"], "Journal du jeu", "<p>Cinématiques bloquées, recommandées, jouées, finies, passées ; passages Max / Emma proposés, préparés, validés, exécutés ; appels ouverts et fermés. Écrit par <code>experienceDirector.ts</code>.</p>"),
    n("cf", "data", 8, 132, 222, 46, "cinematic_feedback", ["37 retours depuis le 10/12"], "Avis sur les vidéos", "<p>Note, extrait de la réplique et de la phrase du joueur, commentaire, auteur. Contient des paroles.</p>"),
    n("tt", "data", 8, 186, 222, 46, "conversation_turn_traces", ["120 : diagnostic demandé"], "Trace détaillée d'un tour", "<p>Écrite seulement quand un admin demande la trace (<code>diagnostic_trace_enabled</code>). Lue par « Traces Max ».</p>"),
    n("qr", "data", 8, 240, 222, 46, "questionnaire_french_readings", ["lectures françaises"], "Traductions de lecture", "<p>Aucune ligne au 13/12.</p>"),
    n("rl", "data", 8, 294, 222, 46, "rag_lab_pinned_questions", ["questions épinglées"], "Laboratoire RAG", "<p>Questions tirées de parties et gardées pour les essais de recherche.</p>"),
    n("vt", "data", 250, 24, 222, 46, "voice_turn_events", ["10 210 étapes de voix"], "Jalons de la voix", "<p>Écrits par <code>voiceTelemetry.ts</code>. Lus par « Alertes » et « Sessions ».</p>"),
    n("al", "data", 250, 78, 222, 46, "audio_latencies", ["9656 temps mesurés"], "Temps de la voix", "<p>Avec <code>turn_latencies</code> (94 lignes), écrites par <code>latencyTelemetry.ts</code>.</p>"),
    n("lu", "data", 250, 132, 222, 46, "llm_usage", ["22 009 appels aux IA"], "Coûts", "<p>Fonction, modèle, jetons, coût, durée. Le lien vers la partie est vidé à la suppression.</p>"),
    n("oc", "data", 250, 186, 222, 46, "openrouter_cost_error_logs", ["5388 relevés en échec"], "Erreurs de relevé de coût", "<p>Journal technique.</p>"),
    n("ssu", "data", 250, 240, 222, 46, "session_summaries", ["267 résumés"], "Résumés de partie", "<p>Résumé de la conversation (<code>sessionMemoryService.ts</code>, fonction <code>summarize-session</code>). Contient donc la trace de ce qui a été dit.</p>"),
    n("ve", "data", 250, 294, 222, 46, "voice_error_events", ["33 erreurs"], "Pannes de voix", "<p>Erreurs du micro et de la voix.</p>"),
    n("nq", "ext", 250, 354, 222, 46, "Notion « Questionnaire AVA »", ["la copie reste aussi"], "Hors de la base de l'app", "<p>La ligne écrite par <code>sync-questionnaire</code> n'est pas supprimée avec la partie.</p>"),
    n("sup", "humain", 8, 354, 222, 46, "Supprimer (Sessions)", ["une partie ou plusieurs"], "Suppression depuis l'admin", "<p>Cascade sur les tables de gauche. <code>llm_usage.session_id</code> est vidé. Les autres tables de droite n'ont pas de lien qui les efface. Aucune tâche de purge automatique trouvée dans le dépôt, et pas de planificateur dans la base.</p>"),
  ],
  edges: [],
};

const usages = {
  footer, css,
  title: "Événements de statistiques (30 jours)",
  niveau: "Technique",
  aide: "Cliquez une famille",
  viewBox: "0 0 480 388",
  nodes: [
    n("ph", "regle", 90, 6, 300, 46, "posthogService.ts : ce qui part", ["sans enregistrement d'écran ni clics auto"], "Filtre avant envoi", "<p>PostHog Cloud EU, projet « AVA prototype 1 ». Pas d'autocapture, pas d'enregistrement de session, mémoire seulement, aucun profil de personne. Les champs de texte (<code>content</code>, <code>text</code>, <code>transcript</code>, <code>response</code>, posture…) sont retirés. Ajoutés : environnement, contexte, campagne, testeur, appareil, langue.</p><p>Grain (<code>grainAnalytics.ts</code>) est le second outil. Le bandeau de consentement est éteint pendant les tests internes : les deux sont actifs.</p>"),
    n("lat", "ext", 8, 84, 228, 62, "Temps de réponse", ["ava_latency_segment 3012", "audio_latency 2411"], "Latence", "<p>Aussi <code>ava_turn_latency_summary</code> 794. Lus par « Latences PostHog » (voir la sous-page 4).</p>"),
    n("tour", "ext", 244, 84, 228, 62, "Tours de parole", ["voice_turn_finished 1442", "voice_turn_started 1142"], "Le micro et la réponse", "<p><code>voice_turn_gm</code> 813, <code>voice_turn_completed</code> 794, <code>prd4_turn_completed</code> 794, <code>prd4_barge_in</code> (coupures de parole) 604.</p>"),
    n("par", "ext", 8, 158, 228, 62, "Parcours", ["prd4_phase_changed 2468", "prd4_onboarding_started 409"], "Les étapes d'une partie", "<p><code>prd4_session_started</code> 69, <code>prd4_session_ended</code> 34, <code>conversational_questionnaire_submitted</code> 20. Aucun démarrage en prod sur 30 jours : les 69 viennent des bacs à sable.</p>"),
    n("vid", "ext", 244, 158, 228, 62, "Vidéos et extraits", ["prd4_cinematic_blocked 467", "prd4_video_recommended 129"], "Ce qui est montré", "<p><code>prd4_film_answered</code> 409, <code>_video_announced</code> 127, <code>_completed</code> 121, <code>prd4_extract_blocked</code> 117, <code>_video_triggered</code> 108.</p>"),
    n("av", "ext", 8, 232, 228, 62, "Visage et voix", ["…_streaming_avatar_media 1767", "prd4_tts_performance 710"], "Avatar et synthèse vocale", "<p><code>prd4_streaming_avatar_fallback</code> (repli en voix seule) 68, <code>prd4_persistence_result</code> 564.</p>"),
    n("web", "ext", 244, 232, 228, 62, "Pages et pannes", ["$pageview 1723, $pageleave 1087", "voice_error 33"], "Web et erreurs", "<p>Aussi <code>$web_vitals</code> 309.</p>"),
    n("lus", "humain", 90, 320, 300, 60, "Qui lit ?", ["Admin › Latences PostHog,", "et l'équipe dans PostHog"], "Usage des chiffres", "<p>Les agents lisent aussi la base par le serveur MCP de l'app (liste des parties, usage, coûts, temps de voix).</p>"),
  ],
  edges: [e("ph", "lat", "M240 52V68H122V84"), e("ph", "tour", "M240 52V68H358V84")],
};

const admin = {
  footer, css,
  title: "Le plan de l'administration",
  niveau: "Technique",
  aide: "Cliquez un groupe",
  viewBox: "0 0 480 396",
  nodes: [
    ["moi", "humain", "Mon compte", ["Mode d'emploi, invitations,", "Comment ça marche"], "<p>Mode d'emploi · Invitations de test · Comment ça marche.</p>"],
    ["don", "data", "Données", ["Sessions, Questionnaires"], "<p>Sessions (lire, exporter en Markdown, supprimer) · Questionnaires.</p>"],
    ["not", "regle", "Contenu Notion", ["Sync, Vidéos, Embeddings"], "<p>Sync Notion · Vidéos · Embeddings (voir la sous-page 5).</p>"],
    ["per", "regle", "Personnages", ["Éditeur de personnage"], "<p>Éditeur personnage.</p>"],
    ["conv", "regle", "Conversation", ["Orchestration, réglages", "des personnages, GM, voix"], "<p>Orchestration · Réglages personnages · Réglages GM · Réglages des voix.</p>"],
    ["vid", "regle", "Vidéo", ["Cinématiques, Extraits,", "Décisions, Importation"], "<p>Cinématiques · Extraits · Décisions vidéo · Importation vidéo.</p>"],
    ["dif", "regle", "Diffusion", ["Appareils, Langues,", "Comparer les environnements"], "<p>Appareils · Langues · Comparer les environnements.</p>"],
    ["qua", "ia", "Qualité", ["Alertes, latences, RAG,", "juge IA, Traces Max"], "<p>Alertes · Latence &amp; blocage · Latences PostHog · Laboratoire RAG · LLM as judge · Traces Max.</p>"],
    ["tech", "regle", "Technique avancée", ["STT, RAG, LLM, TTS, avatar,", "consommations"], "<p>Configs STT, RAG, LLM, TTS et Streaming Avatar · Consommation LLM, Voix, Streaming Avatar.</p>"],
    ["leg", "ext", "Legacy", ["anciens écrans"], "<p>Gardés pour référence.</p>"],
  ].map(([k, c, t, s, info], i) => n(k, c, i % 2 ? 244 : 8, 8 + Math.floor(i / 2) * 78, 228, 66, t, s, s.join(" "), info)),
  edges: [],
};

for (const [name, s] of [["en_clair", clair], ["technique", tables], ["technique_usages", usages], ["technique_admin", admin]]) {
  fs.writeFileSync(`${OUT}06_donnees_${name}.html`, render(s));
  fs.writeFileSync(`${OUT}06_donnees_${name}.mmd`, mmd(s));
}
