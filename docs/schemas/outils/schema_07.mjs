// Schéma 7 : qualité et livraison. Regénérer : node docs/schemas/outils/schema_07.mjs
import fs from "node:fs";
import { render, mmd } from "./rendu.mjs";

const OUT = new URL("../", import.meta.url).pathname;
const footer = "Vérifié le 13/12 sur main <code>ef3c9eb5</code> · source : <code>docs/schemas/</code>";
const css = ".el{font-size:11px;pointer-events:none}footer,footer code{font-size:11px}.n text.t{font-size:12px}.n text.s{font-size:11px}svg .grpt{font-size:11px}";
const n = (k, c, x, y, w, h, t, s, info) => ({ k, c, x, y, w, h, t, s, tip: s.join(" "), info });
const e = (a, b, d, extra = {}) => ({ a, b, d, ...extra });

// ── En clair : d'une demande à ce que jouent les testeurs ───────────────────
const Y = (i) => 4 + i * 56;
const pas = (i, k, c, t, s, info) => n(k, c, 8, Y(i), 284, 46, `${i + 1}. ${t}`, [s], info);
const cote = (k, c, i, t, s, info) => n(k, c, 318, Y(i), 154, 46, t, [s], info);
const clair = {
  footer, css,
  title: "Comment une modification arrive chez les testeurs",
  niveau: "En clair",
  aide: "Cliquez une étape",
  viewBox: "0 0 480 390",
  nodes: [
    pas(0, "demande", "humain", "Quelqu'un demande", "un défaut vu, une idée, un essai",
      "<p>Une remarque après un appel, une idée, une tâche. Elle vient d'Ulrich ou de l'équipe.</p>"),
    pas(1, "agent", "ia", "Un agent prépare", "sur une copie à part du code",
      "<p>Un agent (une IA qui programme) fait le changement sur une « branche » : une copie de travail. La version utilisée ne bouge pas.</p>"),
    pas(2, "tests", "regle", "Des tests vérifient", "en local, puis sur GitHub",
      "<p>Des contrôles automatiques : le code est propre, se construit, et les parcours principaux marchent dans plusieurs navigateurs (ordinateur, iPhone, iPad).</p><p>Un seul échec bloque tout.</p>"),
    pas(3, "fusion", "regle", "Fusion dans la version commune", "seulement si tout est vert",
      "<p>Un petit programme, la « garde », vérifie que c'est bien la version testée qui est ajoutée.</p>"),
    pas(4, "lovable", "ext", "Lovable reprend", "et construit une préversion",
      "<p>Lovable est le service qui fabrique et héberge le site. Il reprend la version commune automatiquement.</p>"),
    pas(5, "publier", "humain", "Publication", "quelqu'un appuie sur « Publier »",
      "<p><b>Porte humaine</b> : rien n'arrive en ligne sans une publication autorisée.</p>"),
    pas(6, "testeurs", "humain", "Les testeurs jouent", "écoutent et notent",
      "<p>Les retours nourrissent la demande suivante. Une campagne de tests ne prouve pas que le jeu est bon à écouter : seule une personne le dit.</p>"),
    cote("serveur", "regle", 4, "Aussi, à part", "fonctions et base",
      "<p>Une partie du programme tourne sur un serveur. Elle ne part pas avec la publication du site : il faut la mettre en ligne séparément, puis vérifier.</p>"),
    cote("contenu", "data", 5, "Sans publication", "textes et réglages",
      "<p>Les fiches de personnages, les souvenirs, les vidéos et les réglages changent sans toucher au code : ils sont dans Notion (puis synchronisés) ou dans l'admin.</p>"),
  ],
  edges: [
    ...["demande", "agent", "tests", "fusion", "lovable", "publier"].map((k, i) =>
      e(k, ["agent", "tests", "fusion", "lovable", "publier", "testeurs"][i], `M150 ${Y(i) + 46}V${Y(i + 1)}`)),
    e("fusion", "serveur", `M292 ${Y(3) + 23}H395V${Y(4)}`, { dash: 1 }),
    e("contenu", "testeurs", `M395 ${Y(5) + 46}V${Y(6) + 23}H292`, { dash: 1 }),
    e("testeurs", "demande", `M8 ${Y(6) + 23}H2V${Y(0) + 23}H8`, { dash: 1 }),
  ],
};

// ── Technique 1 : les contrôles avant fusion ────────────────────────────────
const controles = {
  footer, css,
  title: "Les contrôles avant la fusion",
  niveau: "Technique 1/2",
  aide: "Cliquez une boîte",
  viewBox: "0 0 480 394",
  groups: [{ x: 2, y: 2, w: 476, h: 98, t: "Sur le poste, avant le push" }, { x: 2, y: 108, w: 476, h: 180, t: "CI « Core experience quality », sur la PR" }],
  nodes: [
    n("qual", "regle", 8, 24, 150, 68, "test:quality", ["lint, types,", "tests, build"],
      "<p><code>npm run test:quality</code> : <code>lint</code>, <code>typecheck</code>, tests de non-régression, unitaires, d'intégration, puis <code>build</code>.</p>"),
    n("deliv", "regle", 165, 24, 150, 68, "test:delivery", ["la garde et les", "scripts GitHub"],
      "<p><code>npm run test:delivery</code> : tests de <code>ship-pr.mjs</code> et des scripts d'accès GitHub et d'installation.</p>"),
    n("e2eloc", "regle", 322, 24, 150, 68, "test:e2e:prepush", ["si le code de l'app", "est touché"],
      "<p>Quand le lot touche <code>src/</code>, <code>tests/e2e/</code>, les dépendances ou la configuration : parcours Playwright Chromium, iPhone et iPad, une fois, sur le commit à pousser. Un lot documentaire n'en a pas.</p>"),
    n("qjob", "regle", 8, 130, 228, 68, "Job quality", ["HEAD contient main,", "delivery et quality"],
      "<p>Teste le commit exact de la PR, qui doit contenir main à jour (<code>git merge-base --is-ancestor</code>).</p>"),
    n("e2e", "regle", 244, 130, 228, 68, "Job e2e, en 4 parts", ["Chromium, Firefox, WebKit,", "iPhone, iPad"],
      "<p>Playwright sur 4 machines, un seul worker chacune, une reprise permise. Projets : <code>chromium</code>, <code>firefox-media</code>, <code>webkit-media</code>, <code>iphone</code>, <code>ipad</code>.</p><p>Les navigateurs sont mis en cache depuis main (<code>playwright-browser-cache.yml</code>).</p>"),
    n("gate", "regle", 90, 224, 300, 56, "regression-gates", ["le seul verdict que lit la garde"],
      "<p>Vert seulement si <code>quality</code> et <code>e2e</code> ont réussi. Ni « en attente » ni « sauté » ne passent.</p>"),
    n("garde", "regle", 8, 298, 302, 88, "Garde ship-pr.mjs --merge", ["remote unique, rien d'oublié,", "même HEAD, base à jour, CI verte,", "puis arbre et parent comparés"],
      "<p>Fusion squash avec <code>sha=HEAD</code>. Après fusion, l'arbre doit être celui testé et le parent la base vérifiée : ce reçu remplace une seconde campagne sur main (<a href=\"https://github.com/memoways/ava-proto1/blob/main/docs/adr_ci_complete_sur_pr.md\" target=\"_blank\" rel=\"noopener\">ADR</a>).</p><p>Pas une protection côté GitHub : une fusion à la main la contournerait, et le contrat l'interdit.</p>"),
    n("docs", "humain", 318, 298, 154, 88, "Lot documentaire", ["pas de CI :", "relecture du", "diff et des liens"],
      "<p>Si la PR ne touche que des <code>.md</code> ou <code>docs/</code>, la CI ne se déclenche pas et la garde fusionne sans l'attendre.</p>"),
  ],
  edges: [
    e("qual", "qjob", "M83 92V130"),
    e("e2eloc", "e2e", "M397 92V130"),
    e("qjob", "gate", "M122 198V212H190V224"),
    e("e2e", "gate", "M358 198V212H290V224"),
    e("gate", "garde", "M160 280V298"),
  ],
};

// ── Technique 2 : après la fusion ───────────────────────────────────────────
const apres = {
  footer, css,
  title: "Après la fusion : jusqu'aux testeurs",
  niveau: "Technique 2/2",
  aide: "Cliquez une boîte",
  viewBox: "0 0 480 394",
  nodes: [
    n("main", "data", 120, 4, 240, 46, "main sur GitHub", ["memoways/ava-proto1"],
      "<p>Seule version commune. Notre branche est supprimée après vérification ; <code>prune-branches.yml</code> nettoie les branches terminées.</p>"),
    n("front", "ext", 4, 78, 152, 68, "Le site", ["synchro Lovable,", "préversion"],
      "<p>Lovable synchronise main et construit. C'est l'unique chaîne de livraison : aucun autre hébergeur.</p>"),
    n("fn", "regle", 164, 78, 152, 68, "Fonctions Edge", ["à redéployer", "explicitement"],
      "<p>Une fusion, même une publication, ne remplace pas le code d'une fonction. Il faut la redéployer par Lovable, puis le prouver par un vrai appel.</p>"),
    n("sql", "data", 324, 78, 152, 68, "Migrations SQL", ["à appliquer", "par Lovable"],
      "<p>La synchro n'applique pas une migration fusionnée : le SQL est appliqué par le chat Lovable, qui ajoute sa trace dans <code>drizzle/migrations</code>.</p>"),
    n("pub", "humain", 4, 174, 152, 68, "Publier", ["sur autorisation", "distincte"],
      "<p>Publication par le bouton de Lovable. Une fusion ne publie rien.</p>"),
    n("preuve", "regle", 4, 266, 152, 68, "Vérifier", ["data-commit-sha", "du site publié"],
      "<p>Avant de dire « publié », lire l'attribut <code>data-commit-sha</code> de la page en ligne et le comparer à main.</p>"),
    n("env", "data", 164, 174, 312, 68, "Environnements de réglages", ["production et bacs à sable (Ulrich,", "Romed, Benoît, Julien)"],
      "<p>Un même site, des réglages séparés (<code>admin_settings</code> par environnement). Changer un réglage ne demande ni fusion ni publication. Le catalogue des vidéos est commun à tous (voir la sous-page 5).</p>"),
    n("bancs", "ia", 164, 266, 312, 68, "Bancs d'essai eval:*", ["rejeux d'appels et juge IA,", "lancés à la main, payants"],
      "<p>Scripts <code>npm run eval:*</code> (recherche de souvenirs, cinématiques, extraits, latence…) et juge IA (<code>llm-judge-manual.yml</code> : référence contre candidat, coût plafonné, jamais sur la production). Ils ne bloquent aucune PR.</p><p>Ils partagent le quota des appels en direct : en lancer pendant un test fait échouer des répliques.</p>"),
  ],
  edges: [
    e("main", "front", "M240 50V64H80V78"),
    e("main", "fn", "M240 50V78", { dash: 1 }),
    e("main", "sql", "M240 50V64H400V78", { dash: 1 }),
    e("front", "pub", "M80 146V174"),
    e("pub", "preuve", "M80 242V266"),
  ],
  notes: [{ x: 320, y: 364, t: "Trait pointillé : une action en plus, à la demande." }],
};

for (const [name, s] of [["en_clair", clair], ["technique", controles], ["technique_apres", apres]]) {
  fs.writeFileSync(`${OUT}07_qualite_${name}.html`, render(s));
  fs.writeFileSync(`${OUT}07_qualite_${name}.mmd`, mmd(s));
}
