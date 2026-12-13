// Schéma 1 : production des cinématiques. Regénérer : node docs/schemas/outils/schema_01.mjs
import fs from "node:fs";
import { render } from "./rendu.mjs";

const OUT = new URL("../", import.meta.url).pathname;
const footer = 'Vérifié le 13/12 sur main <code>ef3c9eb5</code> · source : <code>docs/schemas/</code>';
// viewBox de 480 de large : aucun texte sous 11 px dans une colonne Notion de 510 px.
const css = ".n text.t{font-size:12.5px}.el{font-size:11px}.futur rect{stroke-dasharray:5 4}svg .grpt{font-size:11px}";
const base = { css, footer };

// ── En clair : la boucle, 10 étapes sur le pourtour d'une grille 3 × 4 ─────
const X = [8, 169, 330];
const Y = [6, 116, 226, 336];
const step = (k, c, col, row, t, s, info) => ({ k, c, x: X[col], y: Y[row], w: 142, h: 72, t, s, tip: s.join(" "), info });

const clair = {
  ...base,
  title: "Comment naît une cinématique",
  niveau: "En clair",
  aide: "Cliquez une étape",
  viewBox: "0 0 480 414",
  nodes: [
    step("image", "data", 0, 0, "1. Image du film", ["une des 302 images,", "rangée dans Notion"],
      "<p>Tout part d'une image du film. Les 302 images sont rangées dans Notion, dans l'ordre du film, avec ce qu'elles montrent : le jour, le lieu, les personnes, les souvenirs.</p><p>Ces descriptions sont un brouillon écrit par un agent ; une personne doit encore les relire.</p>"),
    step("plan", "data", 1, 0, "2. Le plan", ["ce qu'on veut voir,", "pour quel souvenir"],
      "<p>Un plan est une commande : quel souvenir, ce que le spectateur doit ressentir, ce qui bouge et ce qui ne bouge pas.</p><p>Il dit aussi ce qui est interdit : sourire, expression nouvelle, musique, paroles.</p>"),
    step("prompt", "humain", 2, 0, "3. Prompt validé", ["une personne lit la", "consigne et dit oui"],
      "<p>Le « prompt » est la consigne envoyée à l'IA qui fabrique la vidéo. Un agent la prépare.</p><p><b>Porte humaine</b> : rien ne part tant qu'Ulrich ou Romed n'a pas dit oui.</p>"),
    step("gen", "ia", 2, 1, "4. Génération", ["une IA anime", "l'image (6 à 8 s)"],
      "<p>Un service de génération vidéo anime l'image : vent, fumée, lente avancée de la caméra. Le résultat revient en quelques minutes.</p><p>Chaque envoi est un « essai », avec son prix. On en lance un à la fois.</p>"),
    step("essai", "humain", 2, 2, "5. Essai retenu", ["l'équipe regarde,", "écoute et note"],
      "<p><b>Porte humaine</b> : Ulrich ou Romed regarde et écoute la vidéo, la note de 0 à 5, puis la garde ou la refuse.</p><p>Refusée : on corrige la consigne et on recommence. Certains plans sont abandonnés.</p>"),
    step("gumlet", "ext", 2, 3, "6. Hébergeur vidéo", ["la vidéo retenue", "va chez Gumlet"],
      "<p>Gumlet est le service qui stocke les vidéos et les diffuse pendant l'appel.</p><p>L'app sait l'y déposer et créer sa fiche « à vérifier » dans Notion. Ce dépôt se lance à la demande : il n'y a pas encore de bouton dans l'admin.</p>"),
    step("test", "humain", 1, 3, "7. Mise en ligne", ["une personne la", "passe « En ligne »"],
      "<p><b>Porte humaine</b> : la vidéo n'entre en jeu que si une personne la passe « En ligne » dans Notion.</p><p>Il n'y a pas d'étape intermédiaire : une vidéo en ligne peut être jouée partout (choix d'Ulrich, 13 décembre).</p>"),
    step("jeu", "regle", 0, 3, "8. En jeu", ["l'app la choisit", "au bon moment"],
      "<p>Pendant l'appel, des règles choisissent la cinématique qui illustre le souvenir dont le personnage parle.</p><p>Le détail de ce choix est dans la page « 3. Algorithmes vidéo ».</p>"),
    step("notes", "humain", 0, 2, "9. Notes", ["et commentaires", "des testeurs"],
      "<p>En mode test, on note chaque cinématique de 0 à 5 pendant qu'elle joue, on dicte un commentaire ou on signale un moment sans vidéo. On peut aussi le faire après l'appel.</p>"),
    step("nouveau", "ia", 0, 1, "10. Nouveau prompt", ["à partir de ce qui", "n'allait pas"],
      "<p>Les retours disent quoi refaire ou quoi créer. L'agent réécrit la consigne, une personne la valide, et la boucle repart.</p><p>Dans l'admin, « Envoyer à la production » transforme un retour en plan, ou l'ajoute à un plan existant.</p>"),
  ],
  edges: [
    { a: "image", b: "plan", d: "M150 42H169" },
    { a: "plan", b: "prompt", d: "M311 42H330" },
    { a: "prompt", b: "gen", d: "M401 78V116" },
    { a: "gen", b: "essai", d: "M401 188V226" },
    { a: "essai", b: "gumlet", d: "M401 298V336", l: "oui", lx: 408, ly: 321 },
    { a: "gumlet", b: "test", d: "M330 372H311" },
    { a: "test", b: "jeu", d: "M169 372H150" },
    { a: "jeu", b: "notes", d: "M79 336V298" },
    { a: "notes", b: "nouveau", d: "M79 226V188" },
    { a: "nouveau", b: "plan", d: "M110 116C110 96 200 100 210 78" },
    { a: "essai", b: "nouveau", dash: 1, d: "M330 262H205C180 262 180 170 150 170", l: "non : on corrige", lx: 262, ly: 256, anchor: "middle" },
  ],
  notes: [
    { x: 240, y: 134, t: "Les cases orange sont" },
    { x: 240, y: 149, t: "des portes : sans un oui" },
    { x: 240, y: 164, t: "humain, rien n'avance." },
  ],
};

// ── Technique, vue 1 : la chaîne des données ───────────────────────────────
const R = [6, 92, 178, 264, 350];
const box = (k, c, col, row, t, s, info) => ({ k, c, x: X[col], y: R[row], w: 142, h: 60, t, s, tip: s.join(" "), info });

const chaine = {
  ...base,
  title: "Production des cinématiques : la chaîne",
  niveau: "Technique 1/2",
  aide: "Cliquez une boîte",
  viewBox: "0 0 480 416",
  nodes: [
    box("sources", "data", 0, 0, "Notion · Sources", ["images, extraits", "302 lignes"],
      "<p>Base <code>43462322e5958194bd4bf432cb1e62e9</code>. Une ligne par image ou extrait : Fichier, Numéro, Jour, Lieu, À l'écran, Souvenirs, Description IA, Relu.</p><p>Relations : « Plans » ↔ Plans « Sources » ; « Image liée » vers Sources.</p>"),
    box("plans", "data", 1, 0, "Notion · Plans", ["1 cinématique voulue", "prompt, État"],
      "<p>Base <code>43462322e59581d4880ce3530c988597</code>. Intention, Direction, Prompt, Interdits, Image de départ, Modèle choisi, Validation, État.</p><p>Relations : « Sources » ↔ Sources ; « Essais » ↔ Essais « Plan ». « Remplace » et « Vidéo AVA » sont de simples liens URL.</p>"),
    box("essais", "data", 2, 0, "Notion · Essais", ["1 envoi payé", "vidéo, notes, verdict"],
      "<p>Base <code>43462322e59581539d51c7c5035cf425</code>. Prompt envoyé (figé), Service, Modèle, Coût, Vidéo, Note Ulrich, Note Romed, Verdict.</p><p>« Commentaire agent » est à l'agent ; « Commentaire humain » est à Ulrich et Romed.</p><p>« Source image » et « Extrait de référence » pointent vers Sources (sens unique).</p>"),
    box("agent", "ia", 0, 1, "Agent (Claude)", ["connecteurs Notion", "et Higgsfield"],
      "<p>Aucun code de l'app n'envoie de génération : un agent suit le circuit (<code>docs/plan_batterie_cinematiques.md</code>, § 6 bis), un essai à la fois.</p><ul><li>prépare l'image 16:9 et le prompt ;</li><li>envoie sur le tableau Higgsfield après le « Prompt validé » ;</li><li>contrôle la vidéo (<code>scripts/inspect_generated_video.swift</code>) et la dépose dans Essais.</li></ul><p>Le dépôt de l'image sur le tableau reste un geste humain.</p>"),
    box("services", "ext", 2, 1, "Génération vidéo", ["Higgsfield et", "Magnific"],
      "<p>Utilisé à ce jour : <b>Higgsfield</b> (modèles Seedance 2.0, Grok, Kling 3.0).</p><p><b>Magnific</b> : aussi utilisé, en passant par son site. <b>Runway</b> et <b>Grok en direct</b> : options de la base, pas de connecteur.</p><p>L'envoi automatique depuis Notion est le lot 8, non fait.</p>"),
    box("gumlet", "ext", 2, 2, "Gumlet", ["deposit-cinematic", "sans bouton"],
      "<p>La fonction <code>deposit-cinematic</code> (admins) envoie un essai « Retenu » à Gumlet, crée la page « Vidéos AVA » en « A vérifier » et la relie au plan. Elle se lance à la demande ; pas de bouton dans l'admin.</p>"),
    box("import", "regle", 1, 2, "Import vidéo", ["import-gumlet-videos", "au clic, admin"],
      "<p>Fonction <code>supabase/functions/import-gumlet-videos</code> (admin seulement), lancée depuis Admin › Importation vidéo.</p><p>Crée dans « Vidéos AVA » la page des vidéos Gumlet absentes, État « A vérifier ». Ne modifie jamais une page existante.</p>"),
    box("videos", "data", 0, 2, "Notion · Vidéos AVA", ["fiche de jeu", "État « En ligne »"],
      "<p>Base <code>478685a5b31e45b5bc534bcf905b9124</code>. Fiche lue par le jeu : Timeline, Jour du film, Lieu, À l'écran, Émotions, Enjeux, Personnages, Durée, Ambiance.</p><p>États : A vérifier, En ligne, Archivé. Un humain complète la fiche (la description n'est jamais inventée) et la passe « En ligne ».</p>"),
    box("sync", "regle", 0, 3, "sync-notion", ["lancée à la main", "« En ligne » seul"],
      "<p>Fonction <code>supabase/functions/sync-notion</code>. Ne recopie que les pages « En ligne » dans <code>video_triggers</code> ; les autres sont retirées après une passe sans erreur d'écriture.</p><p>Une cinématique est une page dont « Nature » n'est pas « Extrait du film ».</p>"),
    box("triggers", "data", 1, 3, "video_triggers", ["table Supabase", "(catalogue)"],
      "<p>Table lue par <code>src/services/videoTriggerService.ts</code> (cache de 30 s). Champs de choix : <code>memory_refs</code>, <code>film_day</code>, <code>place</code>, <code>on_screen</code>, <code>emotions</code>, <code>stakes</code>, <code>characters</code>, <code>ambiance</code>.</p>"),
    box("jeu", "regle", 2, 3, "Le jeu", ["choisit et joue", "la cinématique"],
      "<p>La sélection suit des règles (page « 3. Algorithmes vidéo »). Le « Mode test cinématiques » (<code>LIVE_TEST_MODE</code>, éteint par défaut) ajoute les notes pendant la lecture.</p>"),
    box("feedback", "data", 2, 4, "Retours notés", ["cinematic_feedback", "notes, commentaires"],
      "<p>Table <code>cinematic_feedback</code> : lignes <code>rating</code>, <code>comment</code>, <code>missed</code>, avec la session, le tour et la vidéo.</p><p>Écrite en appel, après l'appel et depuis l'admin. Rien n'y est modifié : chaque changement ajoute une ligne.</p>"),
    box("retours", "humain", 1, 4, "Admin · Retours", ["Décisions vidéo", "Refaire / Créer"],
      "<p>Admin › Décisions vidéo (<code>CinematicFeedbackPanel.tsx</code>) : une carte par moment, avec une action : Algorithme, Décrire, Refaire, Créer.</p><p>« Envoyer à la production » (fonction <code>cinematic-plans</code>) crée un plan « À préparer » ou ajoute le retour à un plan. La carte montre le plan et la version à retester.</p>"),
  ],
  edges: [
    { a: "sources", b: "plans", both: 1, d: "M150 36H169" },
    { a: "plans", b: "essais", both: 1, d: "M311 36H330" },
    { a: "plans", b: "agent", both: 1, d: "M200 66C200 110 175 122 150 122" },
    { a: "agent", b: "services", both: 1, d: "M150 140H330", l: "envoi · vidéo rendue", lx: 240, ly: 135, anchor: "middle" },
    { a: "services", b: "essais", d: "M401 92V66" },
    { a: "essais", b: "gumlet", d: "M472 36H477V208H472", l: "essai retenu", lx: 468, ly: 170, anchor: "end" },
    { a: "gumlet", b: "import", d: "M330 208H311" },
    { a: "import", b: "videos", d: "M169 208H150" },
    { a: "videos", b: "sync", d: "M79 238V264" },
    { a: "sync", b: "triggers", d: "M150 294H169" },
    { a: "triggers", b: "jeu", d: "M311 294H330" },
    { a: "jeu", b: "feedback", d: "M401 324V350" },
    { a: "feedback", b: "retours", d: "M330 380H311" },
    { a: "retours", b: "plans", d: "M169 380H160V80H215V66", l: "à la demande", lx: 220, ly: 82 },
  ],
};

// ── Technique, vue 2 : les états ───────────────────────────────────────────
const PY = (i) => 6 + i * 51;
const plan = (k, c, i, t, qui, info) => ({ k, c, x: 8, y: PY(i), w: 180, h: 42, t, s: [qui], tip: qui, info });
const st = (k, c, x, y, w, t, s, info) => ({ k, c, x, y, w, h: 42, t, s: s ? [s] : [], tip: s || t, info });

const etats = {
  ...base,
  title: "Les états : Plans et Essais",
  niveau: "Technique 2/2",
  aide: "Cliquez un état",
  viewBox: "0 0 480 414",
  nodes: [
    plan("p1", "data", 0, "À préparer", "plan commandé", "<p>La ligne existe avec « Modèle choisi » et « Validation » (vides : Seedance 2.0, chaque étape).</p>"),
    plan("p2", "ia", 1, "Prompt à relire", "écrit par l'agent", "<p>L'agent a préparé l'image et écrit le prompt à partir du gabarit, de la Direction et des Interdits.</p>"),
    plan("p3", "humain", 2, "Prompt validé", "oui humain", "<p>Seul un humain (Ulrich ou Romed) fait passer ici. Condition de tout envoi.</p><p>« Validation : Automatique » est prévu plus tard, non actif.</p>"),
    plan("p4", "ia", 3, "En génération", "envoyé par l'agent", "<p>Une ligne d'Essais est créée avec le prompt figé, puis l'envoi part.</p>"),
    plan("p5", "ia", 4, "À juger", "vidéo reçue", "<p>La vidéo est contrôlée et déposée dans le champ « Vidéo » de l'essai.</p>"),
    plan("p6", "humain", 5, "Retenu", "verdict humain", "<p>Un essai est retenu par Ulrich ou Romed.</p>"),
    { ...plan("p7", "regle futur", 6, "En test", "non utilisé", "<p>L'option existe encore dans Plans, mais l'étape a été abandonnée le 13 décembre : une vidéo passe de « A vérifier » à « En ligne ».</p>") },
    plan("p8", "humain", 7, "En ligne", "jouable partout", "<p>Un humain passe la vidéo « En ligne » dans « Vidéos AVA » et archive celle qu'elle remplace. L'état du plan suit à la main.</p>"),
    st("aband", "humain", 214, PY(6), 92, "Abandonné", "tout état", "<p>Depuis n'importe quel état, quand le plan n'a pas de sens ou ne vaut pas la dépense.</p>"),
    st("e1", "data", 322, PY(0), 150, "À envoyer", "Essai, champ État", "<p>Valeur par défaut d'un essai.</p>"),
    st("e2", "ia", 322, PY(1), 150, "En cours", "chez le service", "<p>L'identifiant de tâche du service est noté.</p>"),
    st("e3", "data", 322, PY(2), 150, "Reçu", "vidéo déposée", "<p>Copie de la vidéo dans Notion : les liens des services expirent.</p>"),
    st("echec", "ext", 214, PY(1), 92, "Échec", "erreur", "<p>Le service n'a rien rendu d'utilisable.</p>"),
    st("v0", "data", 322, 224, 150, "À juger", "", "<p>Champ « Verdict », distinct de l'État. Écrit « À juger » par l'agent à la réception.</p>"),
    st("v1", "humain", 322, 292, 71, "Retenu", "", "<p>Verdict humain : <code>deposit-cinematic</code> peut alors envoyer l'essai à Gumlet.</p>"),
    st("v2", "humain", 401, 292, 71, "À refaire", "", "<p>Verdict humain : le « Commentaire humain » nourrit le prompt suivant ; « Essai précédent » garde le fil.</p>"),
    st("v3", "humain", 361, 360, 73, "Écarté", "", "<p>Verdict humain : essai refusé.</p>"),
  ],
  groups: [{ x: 314, y: 202, w: 164, h: 208, t: "Verdict (humain)" }],
  edges: [
    ...[0, 1, 2, 3, 4].map((i) => ({ a: `p${i + 1}`, b: `p${i + 2}`, d: `M98 ${PY(i) + 42}V${PY(i + 1)}` })),
    { a: "p6", b: "p8", d: `M8 ${PY(5) + 21}H3V${PY(7) + 21}H8` },
    { a: "e1", b: "e2", d: "M397 48V57" },
    { a: "e2", b: "e3", d: "M397 99V108" },
    { a: "e2", b: "echec", d: "M322 78H306" },
    { a: "e3", b: "v0", d: "M397 150V224" },
    { a: "v0", b: "v1", d: "M358 266V292" },
    { a: "v0", b: "v2", d: "M436 266V292" },
    { a: "v0", b: "v3", d: "M397 266V360" },
  ],
};

fs.writeFileSync(OUT + "01_production_cinematiques_en_clair.html", render(clair));
fs.writeFileSync(OUT + "01_production_cinematiques_technique.html", render(chaine));
fs.writeFileSync(OUT + "01_production_cinematiques_technique_etats.html", render(etats));
