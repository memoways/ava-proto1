// Schéma 8 : IA, règles et écriture humaine. Regénérer : node docs/schemas/outils/schema_08.mjs
// Coûts et durées : lecture seule de llm_usage, du 07 au 13/12/2026 (médianes). Aucune parole de joueur recopiée.
import fs from "node:fs";
import { render, mmd } from "./rendu.mjs";

const OUT = new URL("../", import.meta.url).pathname;
const footer = "Vérifié le 13/12 sur main <code>ef3c9eb5</code>, résumé le 02/01 · source : <code>docs/schemas/</code>";
const css = ".el{font-size:11px;pointer-events:none}footer,footer code{font-size:11px}.n text.t{font-size:12px}.n text.s{font-size:11px}svg .grpt{font-size:11px}";
const n = (k, c, x, y, w, h, t, s, info) => ({ k, c, x, y, w, h, t, s, tip: s.join(" "), info });
const e = (a, b, d, extra = {}) => ({ a, b, d, ...extra });

// ── En clair : trois colonnes ───────────────────────────────────────────────
const X = [4, 164, 324];
const Y = (i) => 24 + i * 70;
const col = (c, x, cases) => cases.map(([k, t, s, info], i) => n(k, c, X[x], Y(i), 152, 60, t, s, info));
const clair = {
  footer, css,
  title: "Qui fait quoi : l'équipe, les règles, l'IA",
  niveau: "En clair",
  aide: "Cliquez une case",
  viewBox: "0 0 480 402",
  nodes: [
    ...col("humain", 0, [
      ["perso", "Les personnages", ["qui ils sont, leurs", "souvenirs"], "<p>Les fiches de Max et d'Emma et leurs souvenirs sont écrits par l'équipe dans Notion.</p>"],
      ["consignes", "Les consignes", ["ce qu'on demande", "à l'IA"], "<p>Les textes qui disent à l'IA comment répondre, et le cadre de l'expérience, viennent de l'équipe.</p>"],
      ["videos", "Les vidéos", ["validées une par", "une"], "<p>Une IA peut animer une image ; une personne juge le résultat et décide de le mettre en jeu.</p>"],
      ["juger", "Écouter, noter", ["puis corriger"], "<p>Seule une personne dit si un appel sonne juste. Ses notes servent à corriger consignes, règles et vidéos.</p>"],
      ["publier", "Publier", ["rien ne part", "tout seul"], "<p>Le site n'est mis en ligne que sur une publication autorisée.</p>"],
    ]),
    ...col("ia", 1, [
      ["ecouter", "Écrit vos mots", ["la voix devient", "du texte"], "<p>Un service de reconnaissance vocale.</p>"],
      ["chercher", "Trouve les", ["souvenirs proches", "de votre phrase"], "<p>Elle compare le sens de votre phrase à celui des souvenirs écrits par l'équipe. Elle n'en invente pas.</p>"],
      ["repondre", "Écrit la réplique", ["dans la peau du", "personnage"], "<p>À partir de la fiche, des souvenirs et de ce qui s'est dit. Elle peut se tromper : c'est pour cela qu'on écoute et qu'on note.</p>"],
      ["incarner", "Voix et visage", ["de synthèse"], "<p>La voix de chaque personnage, et pour Max un visage animé.</p>"],
      ["retenir", "Retient, conseille", ["sans parler"], "<p>Après chaque réponse, une IA (le « maître du jeu ») note ce qu'il faut retenir sur vous et conseille le personnage pour la suite. Personne ne le relit avant.</p>"],
    ]),
    ...col("regle", 2, [
      ["tour", "Quand répondre", ["un silence suffit"], "<p>La fin de votre phrase est décidée par une durée de silence, pas par une IA.</p>"],
      ["garde", "Longueur, identité", ["des limites fixes"], "<p>La longueur des répliques grandit avec la conversation, et l'identité du personnage est vérifiée.</p>"],
      ["quand", "Quand montrer", ["une vidéo"], "<p>Fréquence, déjà vu, ordre des jours du film : des règles décident ; une IA n'aide qu'à choisir parmi les vidéos permises.</p>"],
      ["nepas", "Ne jamais couper", ["ni le joueur,", "ni le personnage"], "<p>Une vidéo attend que la phrase soit finie.</p>"],
      ["garder", "Ce qu'on garde", ["et ce qu'on efface"], "<p>Ce qu'un appel enregistre est fixé par le code (voir la sous-page 6).</p>"],
    ]),
  ],
  edges: [],
  notes: [{ x: 80, y: 15, t: "L'équipe écrit et décide" }, { x: 240, y: 15, t: "L'IA fait" }, { x: 400, y: 15, t: "Des règles fixent" }],
};

// ── Technique 1 : pendant l'appel et après ──────────────────────────────────
const ligne = (y, k, c, t, s, info) => n(k, c, 8, y, 228, 52, t, s, info);
const droite = (y, k, c, t, s, info) => n(k, c, 244, y, 228, 52, t, s, info);
const enjeu = {
  footer, css,
  title: "Les appels à une IA pendant le jeu",
  niveau: "Technique 1/2",
  aide: "Médianes du 07 au 13/12",
  viewBox: "0 0 480 382",
  nodes: [
    ligne(4, "stt", "ia", "Voix → texte", ["Deepgram, en direct"],
      "<p>Façade <code>src/services/stt</code>, <code>proxy-stt</code>. Règle autour : fin de tour dans <code>handsFreeVoice.ts</code>. Sous-page 2.</p>"),
    droite(4, "rag", "ia", "Souvenirs", ["Voyage : vecteurs + rerank"],
      "<p>Fonction <code>query-rag</code>. Coût non compté dans <code>llm_usage</code>. Sous-pages 2 et 4.</p>"),
    ligne(62, "chat", "ia", "Réplique", ["0,46 ct · 1er mot 1,0 s"],
      "<p><code>prd4_chat</code>, <code>openai/gpt-5.6-luna</code> par <code>proxy-llm</code>. 651 appels. Règles : longueur (<code>speechPace.ts</code>), identité (<code>characterIdentityGuard.ts</code>). Sous-page 2.</p>"),
    droite(62, "tts", "ia", "Texte → voix, visage", ["ElevenLabs, Tavus"],
      "<p><code>proxy-tts</code>, <code>streaming-avatar-session</code>. Coût hors <code>llm_usage</code>. Sous-pages 2 et 4.</p>"),
    ligne(120, "cine", "ia", "Choix d'une cinématique", ["0,05 ct · 1,1 s"],
      "<p><code>prd4_overlay_video_selection</code>, 142 appels. Des règles filtrent avant et vérifient le lien après (<code>checkOverlayLink</code>) ; un souvenir lié peut choisir sans IA. Sous-page 3.</p>"),
    droite(120, "extrait", "ia", "Choix d'un extrait", ["0,06 ct · 1,2 s"],
      "<p><code>prd4_extract_selection</code>, 125 appels. Un mot concret partagé est exigé par le code (<code>extractSelection.ts</code>). Sous-page 3.</p>"),
    ligne(178, "gm", "ia", "Maître du jeu", ["0,26 ct · 4,6 s, après"],
      "<p><code>prd4_gm_post_turn</code>, 382 appels, après la réplique. Il propose mémoire, relation, consigne, passage à Emma, fin ; le code valide ce qui est permis (<code>experienceDirector.ts</code>). Sous-page 2.</p>"),
    droite(178, "resume", "ia", "Résumé", ["si appel très long"],
      "<p>Fonction <code>summarize-session</code> (<code>gpt-5.6-luna</code>), seulement quand l'appel dépasse 24 000 caractères. Coût non compté dans <code>llm_usage</code>. Sous-page 6.</p>"),
    ligne(236, "relance", "ia", "Questionnaire : relance", ["0,013 ct · 1,0 s"],
      "<p><code>questionnaire_follow_up</code>, 14 appels. Une relance au plus, rare. Sous-page 6.</p>"),
    droite(236, "note", "ia", "Note proposée", ["0,010 ct · 0,9 s"],
      "<p><code>questionnaire_score</code>, 14 appels. Toujours validée ou corrigée par le joueur ; la note de l'IA est gardée à part.</p>"),
    n("regle", "regle", 8, 308, 464, 52, "Sans IA : fin de tour, fréquence, gardes, sauvegarde", ["le code décide ce qui est permis ; l'IA propose ou rédige"],
      "<p>Les réglages sont modifiables dans l'admin ; les règles sont dans <code>src/services/</code>.</p><p>La réécriture de la question (<code>rewrite-query</code>) n'est pas utilisée en jeu : seulement dans le laboratoire RAG de l'admin.</p>"),
  ],
  edges: [],
};

// ── Technique 2 : pour l'équipe ─────────────────────────────────────────────
const equipe = {
  footer, css,
  title: "Les appels à une IA pour préparer et vérifier",
  niveau: "Technique 2/2",
  aide: "Cliquez une boîte",
  viewBox: "0 0 480 356",
  groups: [{ x: 2, y: 2, w: 234, h: 340, t: "L'IA propose ou produit" }, { x: 244, y: 2, w: 234, h: 340, t: "Ce que l'humain fait ensuite" }],
  nodes: [
    ligne(24, "video", "ia", "Vidéos générées", ["Seedance, Grok, Kling"],
      "<p>Par un agent, sur Higgsfield ou Magnific, un essai à la fois, prix donné avant. Sous-page 1.</p>"),
    droite(24, "hvideo", "humain", "Juge et met en ligne", ["avant toute diffusion"],
      "<p>Prompt validé, essai retenu puis « En ligne » : trois décisions humaines.</p>"),
    ligne(88, "desc", "ia", "Décrire, transcrire", ["Gemini 2.5 flash lite"],
      "<p><code>describe-video</code> et <code>transcribe-video</code>, lancés depuis l'admin. Elles écrivent directement dans la fiche vidéo de Notion (champ « Description IA », transcription).</p>"),
    droite(88, "hdesc", "humain", "Relit dans Notion", ["après écriture"],
      "<p>Pas de porte avant écriture : la relecture se fait après, dans la fiche.</p>"),
    ligne(152, "trad", "ia", "Brouillons de langue", ["0,12 ct · 6,9 s"],
      "<p><code>translation_draft</code> (<code>gpt-5.6-luna</code>).</p>"),
    droite(152, "htrad", "humain", "Valide la traduction", ["avant publication"],
      "<p>La publication d'une langue passe par un contrôle des traductions validées.</p>"),
    ligne(216, "retour", "ia", "Range un commentaire", ["brouillon, à la demande"],
      "<p><code>cinematic_feedback_structuring</code> : transforme une dictée en retour rangé. La dictée d'origine est gardée.</p>"),
    droite(216, "hretour", "humain", "Valide ou corrige", ["sinon rien n'est gardé"],
      "<p>Sans validation, le brouillon n'est pas écrit.</p>"),
    ligne(280, "juge", "ia", "Juge et rejeux", ["Claude Sonnet 5.5 : 0,85 ct"],
      "<p><code>llm_as_judge</code> et les bancs <code>eval:*</code>. 428 jugements à 0,85 ct médian et 3,4 s sur la semaine. Sous-page 7.</p>"),
    droite(280, "hjuge", "humain", "Lit et écoute", ["le juge ne décide pas"],
      "<p>Un score aide à comparer ; il ne remplace ni l'écoute ni la décision.</p>"),
  ],
  edges: ["video", "desc", "trad", "retour", "juge"].map((k, i) => e(k, `h${k}`, `M236 ${50 + i * 64}H244`)),
};

for (const [name, s] of [["en_clair", clair], ["technique", enjeu], ["technique_equipe", equipe]]) {
  fs.writeFileSync(`${OUT}08_ia_humain_${name}.html`, render(s));
  fs.writeFileSync(`${OUT}08_ia_humain_${name}.mmd`, mmd(s));
}
