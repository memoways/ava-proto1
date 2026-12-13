// Schéma 3 : algorithmes vidéo. Regénérer : node docs/schemas/outils/schema_03.mjs
import fs from "node:fs";
import { render } from "./rendu.mjs";

const OUT = new URL("../", import.meta.url).pathname;
const footer = 'Vérifié le 13/12 sur main <code>054445fd</code> · source : <code>docs/schemas/</code> du dépôt ava-proto1';
// viewBox de 480 de large : aucun texte sous 11 px dans une colonne Notion de 510 px (pied compris).
const css = ".el{font-size:11px;pointer-events:none}footer,footer code{font-size:11px}";

// ── En clair : six questions à gauche, un appel réel à droite ───────────────
const Y = (i) => 20 + i * 66;
function recit({ title, appel, pas, exemples }) {
  const nodes = [];
  pas.forEach(([c, t, s, info], i) => nodes.push({ k: `q${i}`, c, x: 8, y: Y(i), w: 276, h: 52, t: `${i + 1}. ${t}`, s: [s], tip: s, info }));
  exemples.forEach(([s1, s2, info], i) => nodes.push({ k: `x${i}`, c: "data ex", x: 298, y: Y(i), w: 174, h: 52, t: s1, s: [s2], tip: `${s1} ${s2}`, info }));
  return {
    footer,
    css: css + ".n.ex text.t{font-size:12px;font-weight:600}.n.ex rect{stroke-dasharray:4 3}",
    title, niveau: "En clair", aide: "Cliquez une case", viewBox: "0 0 480 414", nodes,
    edges: pas.slice(1).map((_, i) => ({ a: `q${i}`, b: `q${i + 1}`, d: `M146 ${Y(i) + 52}V${Y(i + 1)}` }))
      .concat(exemples.map((_, i) => ({ a: `q${i}`, b: `x${i}`, d: `M284 ${Y(i) + 26}H298`, dash: 1 }))),
    notes: [{ x: 146, y: 13, t: "La question posée" }, { x: 385, y: 13, t: appel }],
  };
}

const clairCine = recit({
  title: "Comment Ava choisit une cinématique",
  appel: "Appel réel du 12/12 (test)",
  pas: [
    ["regle", "Est-ce le moment ?", "une règle compte les tours",
      "<p><b>Règle</b> : pas de cinématique au tout début, puis quelques tours sans vidéo entre deux. En production : à partir du 2e tour, puis au moins 3 tours d'écart. Ces nombres se règlent dans l'admin.</p>"],
    ["regle", "Quelles vidéos sont permises ?", "bon personnage, jamais deux fois",
      "<p><b>Règle</b> : la vidéo doit appartenir au personnage et ne pas avoir déjà été montrée.</p><p>En test (bacs à sable), une règle de plus : jamais une image d'un jour <b>plus tard</b> que celui que Max raconte.</p>"],
    ["ia", "Laquelle montre ce qu'il dit ?", "son souvenir, sinon une IA cherche",
      "<p>En test : si une vidéo porte le même souvenir que celui raconté, et que la réplique reprend un mot précis de sa description, <b>le code la choisit sans IA</b>.</p><p>Sinon (et toujours en production), une petite IA compare la réplique aux descriptions des vidéos permises.</p>"],
    ["regle", "Le lien est-il sûr ?", "dans le doute, pas de vidéo",
      "<p><b>Règle</b> : l'IA doit citer les mots de la réplique et ce que montre la vidéo. Un prénom seul ou un thème commun ne suffisent pas. Sans lien solide, rien ne s'affiche.</p>"],
    ["regle", "Est-elle prête à temps ?", "2,5 secondes pour démarrer",
      "<p><b>Règle</b> : si la vidéo n'est pas chargée 2,5 secondes après le choix, elle est abandonnée. Max continue comme si de rien n'était, et la vidéo reste disponible pour plus tard.</p>"],
    ["humain", "Elle joue, puis on la note", "par-dessus la voix, jusqu'au bout",
      "<p>La vidéo remplace l'image de Max pendant qu'il parle et va jusqu'à sa fin.</p><p><b>Humain</b> : en mode test, on la note de 0 à 5. La note sert à améliorer les vidéos, jamais à changer le choix.</p>"],
  ],
  exemples: [
    ["Tour 1 : trop tôt", "tours 3, 4 : trop près", "<p>Au tour 2 une vidéo est passée. Les tours 3 et 4 devaient rester libres (écart de 3 tours ce jour-là). Au tour 4, Ulrich signale une vidéo manquante.</p>"],
    ["Tour 5 : 7 écartées", "elles montrent plus tard", "<p>Max racontait un moment d'il y a quatre jours. Sept cinématiques montrant des jours plus tardifs ont été retirées du choix.</p>"],
    ["Tour 5 : sans IA", "même souvenir reconnu", "<p>« Max avec la voiture qui s'ouvre » porte le souvenir que Max racontait : le code la choisit seul.</p>"],
    ["Tour 9 : rien", "lien trop faible", "<p>L'IA a proposé une vidéo, mais aucun mot précis ne la reliait à la réplique. Elle a été refusée.</p>"],
    ["Tours 5, 10, 11", "pas prêtes : abandon", "<p>Trois vidéos choisies sur six n'étaient pas chargées à temps. Depuis, l'app les prépare pendant le choix (réglage actif en test, pas en production).</p>"],
    ["Tours 2, 6 : 5/5", "tour 12 : trop tard", "<p>Deux vidéos notées 5 sur 5. Au tour 12, Ulrich remarque que la vidéo arrive un tour trop tard : elle avait été abandonnée au tour précédent.</p>"],
  ],
});

const clairExtrait = recit({
  title: "Comment Ava choisit un extrait du film",
  appel: "Appel réel du 11/12 (test)",
  pas: [
    ["regle", "Le joueur a-t-il vu le film ?", "extraits seulement si non",
      "<p><b>Règle</b> : au début, le joueur dit s'il a vu le film. S'il l'a vu, aucun extrait : seulement des cinématiques.</p>"],
    ["regle", "Est-ce le moment ?", "les tours, et le type de question",
      "<p><b>Règle</b> : à partir du 2e tour, puis au moins un tour libre entre deux extraits.</p><p>Aucun extrait si la question porte seulement sur ce que Max ressent, ou sur qui est une personne.</p>"],
    ["ia", "Quel souvenir raconte-t-il ?", "une IA le reconnaît, ou aucun",
      "<p>C'est le <b>seul jugement confié à une IA</b>. Elle lit la réplique et les souvenirs donnés à Max pour ce tour. Elle ne voit pas les vidéos. Dans le doute, elle répond « aucun ».</p>"],
    ["regle", "A-t-on un extrait de lui ?", "même code de souvenir, rien d'autre",
      "<p><b>Règle</b> : chaque souvenir a un code, noté aussi sur les extraits par l'équipe. Le code de l'extrait doit être exactement celui du souvenir reconnu.</p>"],
    ["regle", "Quand le jouer ?", "s'il parle : après la réplique",
      "<p><b>Règle</b> : un extrait avec des paroles attend que Max ait fini et se joue avec son propre son. Un extrait muet passe par-dessus sa voix, à la phrase qu'il illustre.</p>"],
    ["regle", "Qui a la priorité ?", "l'extrait, avant la cinématique",
      "<p><b>Règle</b> : sur un même tour, si un extrait est retenu, la cinématique ne s'affiche pas.</p>"],
  ],
  exemples: [
    ["Joueur : pas vu", "les extraits sont permis", "<p>Appel avec Max, sur le bac à sable d'Ulrich. Aucune note n'a été donnée dans cet appel.</p>"],
    ["Tour 1 : trop tôt", "tour 3 : trop près", "<p>Premier tour sans extrait, puis un tour libre après celui du tour 2.</p>"],
    ["Tour 2 : reconnu", "en 1,2 seconde", "<p>L'IA reconnaît le souvenir raconté avec une confiance de 0,98.</p>"],
    ["Extrait trouvé", "même code de souvenir", "<p>Un extrait porte le code de ce souvenir (J-3.09).</p>"],
    ["Joué après", "il contient des paroles", "<p>Max finit sa réplique, puis l'extrait se joue. La suite de la conversation sait ce que le joueur a vu.</p>"],
    ["Tours 4, 6 : aucun", "tour 5 : panne", "<p>Aux tours 4 et 6, l'IA ne reconnaît aucun souvenir : rien. Au tour 5, l'appel au modèle a échoué : rien non plus, la conversation continue.</p>"],
  ],
});

// ── Technique : dix étapes, et à droite la sortie « pas de vidéo » ──────────
const Z = (i) => 4 + i * 41;
function arbre({ title, niveau, prefixe, etapes }) {
  const nodes = etapes.map(([c, t, s, , info], i) => ({ k: `e${i}`, c, x: 6, y: Z(i), w: 296, h: 36, t: `${i + 1}. ${t}`, s: [s], tip: s, info }));
  const raw = etapes.map(([, , , sorties], i) => sorties.map((r, j) =>
    `<text class="el" x="320" y="${Z(i) + (sorties.length > 1 ? 15 + j * 15 : 22)}">${r}</text>`).join("")
    + (sorties.length ? `<path class="e" data-a="e${i}" data-b="e${i}" d="M302 ${Z(i) + 18}H316" marker-end="url(#fl)" stroke-dasharray="4 3"/>` : "")).join("\n");
  return {
    footer,
    css: css + ".n text.t{font-size:12px;transform:translateY(-4px)}.n text.s{font-size:11px;transform:translateY(-5px)}",
    title, niveau, aide: `Sans vidéo : ${prefixe}…`, viewBox: "0 0 480 414", nodes, raw,
    edges: etapes.slice(1).map((_, i) => ({ a: `e${i}`, b: `e${i + 1}`, d: `M154 ${Z(i) + 36}V${Z(i + 1)}` })),
  };
}

const techCine = arbre({
  title: "Cinématique : l'arbre de décision",
  niveau: "Technique 1/2",
  prefixe: "overlay_",
  etapes: [
    ["regle", "Réplique écrite, voix en route", "rien d'autre ne doit jouer", ["_cinematic_playing"],
      "<p><code>IndexPRD4.tsx</code>, présentation <code>overlay</code> (réglage de tous les environnements le 13/12). Le choix part dès que le texte existe.</p><p>En présentation <code>interrupt</code> (non utilisée), c'est le maître du jeu qui propose la vidéo après la réplique.</p>"],
    ["regle", "Gardes : fréquence, droits", "tour, écart, maximum, déjà vue", ["_no_allowed_video"],
      "<p><code>experienceDirector.ts</code> et <code>videoEligibility.ts</code> : version publiée qui autorise les cinématiques, média présent, pas <code>extract</code> ni <code>intro</code>, personnage, jamais deux fois.</p><ul><li><code>MIN_TURNS_BEFORE_FIRST</code> : 2 (prod et bacs à sable)</li><li><code>MIN_TURNS_BETWEEN</code> : 3 en prod, 2 chez Romed et Benoît, 1 chez Ulrich</li><li><code>MAX_PER_SESSION</code> : 0 (illimité)</li><li><code>RECOUNT_SPACING</code> : écart raccourci tant que le récit continue (éteint en prod)</li></ul>"],
    ["regle", "Souvenirs et chronologie", "seulement si MEMORY_LINK", ["refus notés :", "later_than_told"],
      "<p><code>cinematicMemoryLink.ts</code>. Jamais une vidéo ancrée à un jour plus tardif que celui du souvenir le mieux classé. Ambiance permise si le joueur demande ce que le personnage ressent, ou si la réplique exprime une émotion présente.</p><p><code>MEMORY_LINK</code> : allumé chez Ulrich, Romed et Benoît, éteint en production.</p>"],
    ["regle", "Assez de réplique à venir ?", "au moins 2,9 s estimées", ["_reply_too_short", "_reply_over"],
      "<p>Estimation d'après le texte : 15 caractères par seconde (<code>cinematicTransition.ts</code>). Il faut 2,5 s de parole plus 0,4 s de fondu.</p>"],
    ["regle", "Préparer les vidéos (PRELOAD)", "3 au plus, sans rien jouer", [],
      "<p><code>cinematicPrewarm.ts</code> : télécharge les listes et le début des flux, des souvenirs donnés au personnage puis des meilleures candidates. Allumé chez Ulrich, Romed et Benoît, éteint en production.</p>"],
    ["regle", "Niveau « souvenir » (MEMORY_LINK)", "même code + mot rare partagé : choisi", ["pas d'écho :", "niveau suivant"],
      "<p>La cinématique porte le code d'un souvenir envoyé (ex. <code>max:J-4.10</code>) et la réplique reprend un mot concret et rare de son titre, contexte ou description. Aucun appel au modèle : on saute à l'étape 9.</p>"],
    ["ia", "Sélecteur IA", "16 vidéos au plus, 120 jetons", ["_selection_none", "_selection_timeout"],
      "<p><code>overlayVideoSelector.ts</code>, modèle du maître du jeu (<code>LLM_MODEL_GM</code>), température 0. Candidates triées par priorité puis mots partagés. Délai : parole restante moins 2,9 s, borné entre 1,2 et 5 s.</p>"],
    ["regle", "Contrôle du lien", "confiance ≥ 0,7, mot concret partagé", ["_low_confidence", "_weak_link"],
      "<p>Le mot cité doit être dans la réplique et ne pas être un prénom ; l'indice vidéo doit être dans ses textes. Sans mot commun, il faut 0,85. Lien d'ambiance : 0,8 et une étiquette de la vidéo.</p>"],
    ["regle", "Extrait prioritaire, réplique là", "on revérifie tout avant d'afficher", ["_extract_priority", "_reply_over"],
      "<p>Attend la décision de l'extrait (<code>videoTurnPriority.ts</code>), puis revérifie la réplique, la place libre et les gardes.</p>"],
    ["regle", "Phrase repère, puis démarrage", "média et voix prêts en 2,5 s", ["overlay_start_", "deadline"],
      "<p><code>OVERLAY_CUE_ALIGNED</code> (allumé) : départ à la phrase illustrée. Si la vidéo ou la voix manque après 2,5 s, abandon (<code>startMissing</code> dit ce qui manquait) et l'écart est rendu. Une fois visible, elle joue jusqu'au bout.</p>"],
  ],
});

const techExtrait = arbre({
  title: "Extrait du film : l'arbre de décision",
  niveau: "Technique 2/2",
  prefixe: "extract_",
  etapes: [
    ["regle", "Film pas vu, extraits activés", "en parallèle de la cinématique", ["extracts_disabled"],
      "<p><code>extractSelection.ts</code>, réglages <code>ava_extract_settings</code>. Chemin <code>unseen</code> seulement ; « film vu » ne laisse aucune ligne dans le journal.</p>"],
    ["regle", "Fréquence des extraits", "tour ≥ 2, écart ≥ 2, sans maximum", ["_first_turn", "_spacing"],
      "<p>Compteurs propres aux extraits : <code>MIN_TURNS_BEFORE_FIRST</code> 2, <code>MIN_TURNS_BETWEEN</code> 2, <code>MAX_PER_SESSION</code> 0 (mêmes valeurs partout le 13/12).</p>"],
    ["regle", "Type de question", "ressenti ou « qui est X ? » : non", ["_feeling_question", "_identity_question"],
      "<p>Expressions du lexique, avant tout appel au modèle. Une question qui demande aussi de raconter garde les extraits.</p>"],
    ["regle", "Extraits utilisables", "média, personnage, jamais montré", ["_no_usable_", "candidate"],
      "<p>Transcription fiable : muet, ou parlé avec transcription vérifiée par une personne (<code>REQUIRE_VERIFIED_TRANSCRIPT</code>, allumé sauf chez Ulrich).</p>"],
    ["regle", "Liés à un souvenir envoyé", "code exact, souvenirs de ce tour", ["_no_linked_", "candidate"],
      "<p>Colonne <code>video_triggers.memory_refs</code> (« Timeline » dans Notion). Aucun mot partagé ni paraphrase ne remplace le code. Si aucune candidate : pas d'appel au modèle.</p>"],
    ["regle", "La place est libre", "aucune vidéo, réplique en cours", ["_video_overlap", "_reply_over"],
      "<p>Une vidéo déjà à l'écran ou en attente bloque le tour.</p>"],
    ["ia", "IA : quel souvenir est raconté ?", "elle ne voit aucune vidéo", ["_selection_none", "_selection_timeout"],
      "<p>Modèle du maître du jeu, température 0, 400 jetons. Elle reçoit les souvenirs numérotés, sans code ni vidéo. Délai : parole restante, entre 1,5 et 5 s (3,5 s si inconnue).</p>"],
    ["regle", "Contrôle de la réponse", "confiance ≥ 0,7, citation exacte", ["_low_confidence", "_weak_link"],
      "<p>La citation doit faire au moins 8 caractères et figurer dans la réplique.</p>"],
    ["regle", "Choix de la vidéo", "priorité, puis ordre du catalogue", ["_no_extract_", "for_memory"],
      "<p>Code seul : parmi les candidates portant ce souvenir, le plus petit numéro de priorité.</p>"],
    ["regle", "Encore valable ? Puis jouer", "parlé : après ; muet : par-dessus", ["_other_turn,", "_reply_too_short"],
      "<p>Même tour, même personnage, réplique en cours. Parlé ou case « Après la réplique » : après la voix. Muet : par-dessus, à la phrase repère (<code>PLACEMENT: cue</code>), média prêt en 4 s.</p>"],
  ],
});

fs.writeFileSync(OUT + "03_algorithmes_video_en_clair.html", render(clairCine));
fs.writeFileSync(OUT + "03_algorithmes_video_en_clair_extraits.html", render(clairExtrait));
fs.writeFileSync(OUT + "03_algorithmes_video_technique.html", render(techCine));
fs.writeFileSync(OUT + "03_algorithmes_video_technique_extraits.html", render(techExtrait));
