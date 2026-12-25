// Schéma 5 : Notion et l'application. Regénérer : node docs/schemas/outils/schema_05.mjs
// Faits relus dans supabase/functions/ (sync-notion, sync-eval-items, sync-questionnaire, cinematic-plans, deposit-cinematic,
// update-notion-video, import-gumlet-videos ; sync-reference-lines le 25/12) et src/services/ (environmentContext, experienceSettings) le 13/12/2026.
import fs from "node:fs";
import { render, mmd } from "./rendu.mjs";

const OUT = new URL("../", import.meta.url).pathname;
const footer = "vérifié le 13/12 sur main <code>534d0921</code>, répliques de référence le 25/12";
const css = ".el{font-size:11px;pointer-events:none}footer,footer code{font-size:11px}.n text.t{font-size:12px}.n text.s{font-size:11px}";
const n = (k, c, x, y, w, h, t, s, tip, info) => ({ k, c, x, y, w, h, t, s, tip, info });
const e = (a, b, d, extra = {}) => ({ a, b, d, ...extra });

const clair = {
  footer, css,
  title: "Ce qui passe de Notion à l'app, et retour",
  niveau: "En clair",
  aide: "Cliquez une boîte",
  viewBox: "0 0 480 454",
  groups: [{ x: 2, y: 2, w: 476, h: 128, t: "Dans Notion : l'équipe écrit" }, { x: 2, y: 374, w: 476, h: 76, t: "Vers Notion" }],
  nodes: [
    n("car", "humain", 8, 22, 150, 46, "Fiches personnages", ["fiches « En cours »"], "Qui sont Max et Emma", "<p>La base « Base Caractères AVA » : qui sont Max et Emma, ce qu'ils savent, comment ils parlent, leurs souvenirs.</p><p>Seules les fiches à l'état <b>En cours</b> partent vers l'app.</p>"),
    n("vid", "humain", 165, 22, 150, 46, "Vidéos", ["état « En ligne »"], "Les vidéos que l'app peut montrer", "<p>La base « Vidéos AVA ». Seules les vidéos <b>En ligne</b> peuvent être montrées pendant un appel. Retirer cet état puis synchroniser les retire de l'app.</p>"),
    n("juge", "humain", 322, 22, 150, 46, "Réponses visées", ["pour noter l'IA"], "Le corpus de test", "<p>Des questions de joueurs et la bonne réponse attendue. Elles servent à noter les réponses de l'IA, pas à jouer.</p>"),
    n("rep", "humain", 322, 76, 150, 46, "Répliques dites", ["cochées par leur auteur"], "Comment Max et Emma le diraient", "<p>La base « Questions et répliques de référence » : les réponses que l'auteur des personnages dirait lui-même. Seules les lignes cochées <b>À synchroniser</b> partent, mot pour mot. Une ligne décochée ou vidée ne sert plus après la synchronisation suivante.</p><p>Elles servent d'exemples au personnage, en français, dans les environnements où le réglage est allumé. On les voit et on les corrige dans « Personnages › Répliques », où se trouve aussi leur bouton ; une correction faite là est remplacée à la synchronisation suivante.</p>"),
    n("sync", "regle", 8, 166, 290, 46, "Synchroniser (bouton de l'admin)", ["rien ne bouge tant qu'on ne clique pas"], "La copie est manuelle", "<p>Modifier Notion ne change pas le jeu tout de suite. Quelqu'un doit cliquer sur <b>Synchroniser</b> dans l'administration.</p><p>Un champ laissé vide dans Notion n'efface pas ce que l'app avait déjà. Pour vider un texte, il faut le faire dans l'éditeur de l'app.</p>"),
    n("base", "data", 8, 246, 290, 46, "La base de l'app", ["une copie, rangée pour le jeu"], "La copie utilisée en jeu", "<p>L'app garde sa propre copie, découpée et préparée pour chercher vite dans les souvenirs.</p>"),
    n("appel", "ia", 8, 322, 290, 44, "Un appel avec Max ou Emma", ["lit la copie, jamais Notion"], "Pendant l'appel, Notion n'est pas lu", "<p>Pendant un appel, l'app ne lit pas Notion. Si Notion est indisponible, le jeu continue.</p>"),
    n("regl", "humain", 322, 246, 150, 46, "Réglages", ["faits dans l'app"], "Pas dans Notion", "<p>Le Game Master, les voix, les seuils des vidéos, les délais : tout cela se règle dans l'administration de l'app, pas dans Notion. Chaque environnement (la version publique et les bacs à sable) peut avoir ses propres valeurs.</p>"),
    n("quest", "data", 8, 396, 228, 46, "Réponses du questionnaire", ["une ligne par partie"], "Copie dans Notion", "<p>Les réponses au questionnaire de fin sont écrites dans la base « Questionnaire AVA », pour que l'équipe les lise.</p>"),
    n("plans", "data", 244, 396, 228, 46, "Plans de vidéos à produire", ["avec les retours reçus"], "Du jeu vers la production", "<p>Depuis l'administration, un retour sur une vidéo peut être envoyé à la base « Plans cinématiques ». Une vidéo retenue est déposée dans « Vidéos AVA » à l'état <b>A vérifier</b> : un humain décide de la mettre en ligne.</p>"),
  ],
  edges: [
    e("car", "sync", "M83 68V166"),
    e("vid", "sync", "M240 68V166"),
    e("juge", "sync", "M322 45H318V178H298"),
    e("rep", "sync", "M397 122V195H298"),
    e("sync", "base", "M153 212V246", { l: "copie", lx: 160, ly: 234 }),
    e("base", "appel", "M153 292V322"),
    e("regl", "appel", "M397 292V344H298"),
    e("appel", "quest", "M122 366V396"),
    e("base", "plans", "M298 274H310V384H358V396"),
  ],
};

const bases = {
  footer, css,
  title: "De Notion vers les tables",
  niveau: "Technique",
  aide: "Cliquez une boîte",
  viewBox: "0 0 480 456",
  nodes: [
    n("bc", "humain", 4, 62, 132, 46, "Base Caractères", ["État = En cours"], "Base Notion des personnages", "<p>Ignorées : les entrées « Game Master » et « Identité &amp; présentation ». L'app lit la base, elle n'y écrit jamais.</p>"),
    n("bv", "humain", 4, 168, 132, 46, "Vidéos AVA", ["État = En ligne"], "Base Notion des vidéos", "<p>Titre, type, thèmes, URL Gumlet, priorité, transition, contexte, descriptions, transcription, personnages, champs du film (jour, lieu, émotions, enjeux, à l'écran), « Timeline », « Après la réplique », « Ambiance ».</p>"),
    n("bj", "humain", 4, 346, 132, 46, "LLM-as-judge", ["corpus Max"], "Base Notion d'évaluation", "<p>Question, réponse visée, « Must include », « Must not », ton, longueur. L'identifiant de la base est un réglage par environnement (<code>ava_eval_notion_database_id</code>).</p>"),
    n("sn", "regle", 166, 62, 152, 152, "sync-notion", ["admin seulement", "tout, champs seuls", "ou mémoire seule"], "Fonction Edge sync-notion", "<p>Appelée depuis Sync Notion, Vidéos et l'éditeur de personnage. Entrées : bases, mode (<code>full</code>, <code>fields_only</code>, <code>rag_only</code>), environnement, une seule fiche si besoin.</p><p><b>Ne jamais effacer</b> : un champ Notion vide garde la valeur en base (avec un avertissement). Exception : « Timeline » présente mais vide vide <code>memory_refs</code>.</p><p>Lignes vidéo sorties de « En ligne » : supprimées seulement si aucune écriture n'a échoué. Lignes personnages : jamais supprimées.</p>"),
    n("se", "regle", 166, 346, 152, 46, "sync-eval-items", ["admin seulement"], "Fonction Edge sync-eval-items", "<p>Écrit ou met à jour <code>eval_items</code> ; une ligne disparue de Notion passe à <code>active = false</code>.</p>"),
    n("tc", "data", 340, 8, 136, 46, "characters", ["commune à tous"], "Table characters", "<p>Nom, archétype, branche (d'après « Genre ») ; <code>backstory</code> = corps de la page. Partagée entre tous les environnements.</p>"),
    n("tp", "data", 340, 60, 136, 46, "character_prompts", ["par environnement"], "Table character_prompts", "<p>Un jeu de champs par couple (personnage, environnement) : situation actuelle (recopiée mot pour mot), identité, qui tu es, interdits, qui t'appelle, dynamique, sujets sensibles, références, timeline, manière de parler, et « ce que tu sais aujourd'hui » s'il est rempli.</p>"),
    n("te", "data", 340, 112, 136, 46, "embeddings", ["mémoire (RAG)"], "Table embeddings", "<p>Le corps de chaque page est découpé (<code>chunkNotionPage</code>), vectorisé par le profil actif (Voyage ou OpenAI) et remplacé d'un bloc par <code>replace_character_embeddings</code>. Page vide ou blocs illisibles : arrêt, l'ancien contenu reste. Commune à tous les environnements.</p>"),
    n("tv", "data", 340, 168, 136, 46, "video_triggers", ["commune à tous"], "Table video_triggers", "<p>Une ligne par vidéo en ligne, plus un instantané du vocabulaire des étiquettes (<code>video_label_vocabulary</code>).</p>"),
    n("tj", "data", 340, 346, 136, 46, "eval_items", ["corpus de test"], "Table eval_items", "<p>Lue par Admin › LLM as judge.</p>"),
    n("br", "humain", 4, 398, 132, 46, "Répliques", ["À synchroniser = oui"], "Base Notion des répliques de référence", "<p>« Questions et répliques de référence (Ava) » : question du joueur, personnage, réplique. L'app lit la base, elle n'y écrit jamais.</p>"),
    n("sr", "regle", 166, 398, 152, 46, "sync-reference-lines", ["admin seulement"], "Fonction Edge sync-reference-lines", "<p>Lignes cochées et remplies, texte tel quel, dans l'environnement demandé seulement. Une ligne décochée, vidée ou disparue est retirée de la table. Une ligne incompréhensible est retenue tant que son texte n'est pas corrigé (<code>HELD_LINES</code>). Lecture Notion ratée ou colonne manquante : rien ne change.</p>"),
    n("tr", "data", 340, 398, 136, 46, "Table des répliques", ["par environnement"], "Table character_reference_lines", "<p><code>character_reference_lines</code>, lue au début d'un appel si <code>ava_reference_lines</code> est allumé et la partie en français. Aucun repli d'un bac à sable vers la production. Mêmes lecteurs que <code>character_prompts</code>. L'admin peut corriger <code>reply</code> seulement, jusqu'à la synchronisation suivante.</p>"),
    n("uv", "regle", 166, 236, 152, 46, "update-notion-video", ["vidéo éditée en admin"], "Édition d'une vidéo depuis l'app", "<p>Modifie la fiche Notion (titre, contexte, description, priorité, thèmes, type, transition, URL) puis la ligne <code>video_triggers</code>.</p>"),
    n("ig", "regle", 166, 288, 152, 46, "import-gumlet-videos", ["nouvelles vidéos"], "Import depuis Gumlet", "<p>Crée dans « Vidéos AVA » la fiche des vidéos présentes chez Gumlet (Admin › Importation vidéo).</p>"),
  ],
  edges: [
    e("bc", "sn", "M136 85H166"),
    e("bv", "sn", "M136 191H166"),
    e("sn", "tc", "M318 80H328V31H340"),
    e("sn", "tp", "M318 83H340"),
    e("sn", "te", "M318 135H340"),
    e("sn", "tv", "M318 191H340"),
    e("bj", "se", "M136 369H166"),
    e("se", "tj", "M318 369H340"),
    e("br", "sr", "M136 421H166"),
    e("sr", "tr", "M318 421H340"),
    e("uv", "bv", "M166 259H100V214"),
    e("uv", "tv", "M318 259H330V205H340", { dash: true }),
    e("ig", "bv", "M166 311H56V214"),
  ],
};

const retour = {
  footer, css,
  title: "De l'app vers Notion",
  niveau: "Technique",
  aide: "Cliquez une boîte",
  viewBox: "0 0 480 368",
  nodes: [
    n("q", "ext", 4, 16, 132, 46, "Fin de partie", ["le joueur répond"], "Questionnaire du joueur", "<p><code>sessionService.ts</code>, <code>prd4Questionnaire.ts</code>. Chemin ouvert au joueur, protégé par <code>enforceGameRequest</code>.</p>"),
    n("tr", "humain", 4, 74, 132, 46, "Admin : lecture", ["française"], "Réponses écrites en une autre langue", "<p>Action <code>french_reading</code> : ajoute la lecture française des réponses non françaises.</p>"),
    n("fb", "humain", 4, 160, 132, 46, "Admin : retour", ["« à la production »"], "Retour sur une vidéo", "<p><code>cinematicPlansService.ts</code>, bouton « Envoyer à la production ».</p>"),
    n("es", "ext", 4, 260, 132, 46, "Essai « Retenu »", ["agent de production"], "Un essai de vidéo choisi", "<p>Ligne de la base « Essais » à l'état Retenu. Aucun bouton de l'app n'appelle ce dépôt : il est lancé par les agents ou un administrateur.</p>"),
    n("sq", "regle", 170, 45, 136, 46, "sync-questionnaire", ["une ligne par partie"], "Fonction Edge sync-questionnaire", "<p>Écrit et complète la ligne de la partie ; une ligne « Complété » n'est jamais rouverte (questionnaire conversationnel).</p>"),
    n("cp", "regle", 170, 160, 136, 46, "cinematic-plans", ["admin seulement"], "Fonction Edge cinematic-plans", "<p>Lit les plans ; crée un plan, ou ajoute « Retours de conversation » à un plan existant sans toucher au reste.</p>"),
    n("dc", "regle", 170, 260, 136, 46, "deposit-cinematic", ["envoi et dépôt"], "Fonction Edge deposit-cinematic", "<p>Envoie le fichier à Gumlet, crée la fiche « Vidéos AVA », note « ID Gumlet » et « Vidéo AVA » sur l'essai.</p>"),
    n("nq", "data", 340, 45, 136, 46, "Questionnaire AVA", ["base Notion"], "Base Notion des réponses", "<p>Contient les réponses des joueurs. Supprimer une partie dans l'app ne supprime pas cette ligne.</p>"),
    n("np", "data", 340, 160, 136, 46, "Plans", ["cinématiques"], "Base Notion des plans", "<p>Voir la sous-page 1 (Production des cinématiques).</p>"),
    n("nv", "data", 340, 236, 136, 46, "Vidéos AVA", ["État = A vérifier"], "Nouvelle fiche à relire", "<p>La fiche reste hors du jeu tant qu'un humain ne l'a pas passée « En ligne » puis synchronisée.</p>"),
    n("gu", "ext", 340, 294, 136, 46, "Gumlet", ["hébergement vidéo"], "Service d'hébergement", "<p>Héberge et diffuse les fichiers vidéo.</p>"),
  ],
  edges: [
    e("q", "sq", "M136 39H152V60H170"),
    e("tr", "sq", "M136 97H152V76H170"),
    e("sq", "nq", "M306 68H340"),
    e("fb", "cp", "M136 183H170"),
    e("cp", "np", "M306 183H340"),
    e("es", "dc", "M136 283H170"),
    e("dc", "nv", "M306 276H322V259H340"),
    e("dc", "gu", "M306 292H322V317H340"),
  ],
};

const reglages = {
  footer, css,
  title: "Réglages par environnement : deux lectures",
  niveau: "Technique",
  aide: "Cliquez une boîte",
  viewBox: "0 0 480 394",
  nodes: [
    n("a1", "regle", 4, 26, 228, 46, "1. Défauts du code", ["la base de départ"], "Valeurs écrites dans le code", "<p>Valent quand aucune ligne n'existe en base.</p>"),
    n("a2", "data", 4, 96, 228, 46, "2. puis la ligne « prod »", ["base commune à tous"], "admin_settings, environnement prod", "<p>Table <code>admin_settings</code>, clé (<code>key</code>, <code>environment_id</code>). La ligne prod sert aussi de base aux bacs à sable.</p>"),
    n("a3", "data", 4, 166, 228, 46, "3. puis le bac à sable", ["seulement ce qu'il change"], "Ligne sandbox", "<p>Bacs à sable : ulrich, romed, benoit, julien. Seul le compte d'Ulrich peut changer d'environnement.</p>"),
    n("a4", "regle", 4, 252, 228, 46, "Résultat : champ par champ", ["environmentContext.ts"], "resolveSettingRows", "<p>Fusion des trois niveaux champ par champ (premier niveau de l'objet). Si la base ne répond pas : copie du navigateur, puis défauts du code. Un enregistrement refusé lève une erreur.</p>"),
    n("b1", "data", 248, 26, 228, 46, "Ligne du bac à sable ?", ["si oui : elle seule"], "Ligne entière du bac à sable", "<p>Pour chaque clé, la ligne du bac à sable gagne en entier.</p>"),
    n("b2", "data", 248, 96, 228, 46, "Sinon la ligne « prod »", ["en entier"], "Ligne prod", "<p>Pas de ligne propre : la clé est héritée de prod.</p>"),
    n("b3", "regle", 248, 166, 228, 46, "Sinon les défauts du code", ["aucune copie ancienne gardée"], "Ni l'une ni l'autre", "<p>La copie du navigateur est effacée pour ne pas rejouer une vieille valeur.</p>"),
    n("b4", "regle", 248, 252, 228, 46, "Puis les champs manquants", ["pris dans le code, pas dans prod"], "experienceSettings.ts", "<p><code>hydrateExperienceSettings</code> charge les clés de jeu avant le premier appel (2,5 s d'attente au plus). Chaque lecteur complète ensuite les champs absents avec les défauts du code.</p>"),
    n("ec", "humain", 4, 334, 472, 46, "Effet : l'écran admin peut afficher la valeur prod", ["et l'appel d'un bac à sable jouer le défaut du code"], "Un champ absent d'une ligne sandbox", "<p>Cas concret : un réglage ajouté au code après le dernier enregistrement d'un bac à sable. L'écran « Comparer les environnements » signale cet écart.</p><p>Relevé du 13/12 : la ligne prod des seuils vidéo (du 08/12) n'a pas les champs les plus récents ; en production ce sont les défauts du code qui valent pour eux.</p>"),
  ],
  edges: [
    e("a1", "a2", "M118 72V96"),
    e("a2", "a3", "M118 142V166"),
    e("a3", "a4", "M118 212V252"),
    e("b1", "b2", "M362 72V96", { l: "non", lx: 370, ly: 88 }),
    e("b2", "b3", "M362 142V166", { l: "non", lx: 370, ly: 158 }),
    e("b3", "b4", "M362 212V252"),
    e("a4", "ec", "M118 298V334"),
    e("b4", "ec", "M362 298V334"),
  ],
  notes: [{ x: 118, y: 14, t: "Écran de l'admin" }, { x: 362, y: 14, t: "Appel d'un joueur" }],
};

for (const [name, s, dir] of [["en_clair", clair], ["technique", bases, "LR"], ["technique_retour", retour, "LR"], ["technique_reglages", reglages]]) {
  fs.writeFileSync(`${OUT}05_notion_app_${name}.html`, render(s));
  fs.writeFileSync(`${OUT}05_notion_app_${name}.mmd`, mmd(s, dir));
}
