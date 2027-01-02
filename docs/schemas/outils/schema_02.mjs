// Schéma 2 : un tour de conversation. Regénérer : node docs/schemas/outils/schema_02.mjs
import fs from "node:fs";
import { render } from "./rendu.mjs";

const OUT = new URL("../", import.meta.url).pathname;
const footer = 'Vérifié le 13/12 sur main <code>13fda01b</code>, répliques de référence le 25/12, résumé le 02/01 · source : <code>docs/schemas/</code>';
// viewBox de 480 de large : aucun texte sous 11 px dans une colonne Notion de 510 px (pied compris).
const css = ".el{font-size:11px;pointer-events:none}footer,footer code{font-size:11px}";
const base = { css, footer };

// ── En clair : six étapes qui s'allument à tour de rôle ─────────────────────
const Y = (i) => 4 + i * 68;
const pas = (i, k, c, t, s, info) => ({ k, c: `${c} p${i + 1}`, x: 8, y: Y(i), w: 300, h: 52, t: `${i + 1}. ${t}`, s: [s], tip: s, info });
const cote = (k, c, y, h, t, s, info) => ({ k, c, x: 326, y, w: 146, h, t, s, tip: s.join(" "), info });
const badge = (i, t) => ({ x: 280, y: Y(i) + 19, t });
const anim = "@keyframes pas{0%,14%{stroke-width:5;filter:drop-shadow(0 0 4px currentColor)}18%,100%{stroke-width:1.6;filter:none}}"
  + [1, 2, 3, 4, 5, 6].map((n) => `.p${n} rect{animation:pas 9s ${(n - 1) * 1.5}s infinite}`).join("")
  + ".ia{color:var(--ia)}.regle{color:var(--regle)}.humain{color:var(--humain)}"
  + "@media (prefers-reduced-motion:reduce){.n rect{animation:none!important}}";

const clair = {
  ...base,
  css: css + anim,
  title: "Ce qui se passe quand vous parlez à Max",
  niveau: "En clair",
  aide: "Cliquez une étape",
  viewBox: "0 0 480 408",
  nodes: [
    pas(0, "parler", "humain", "Vous parlez", "au micro, avec vos mots",
      "<p>Le micro reste ouvert, ou vous appuyez sur un bouton, selon le réglage. Vous pouvez aussi couper la parole à Max.</p>"),
    pas(1, "ecrire", "ia", "Vos mots sont écrits", "la voix devient du texte",
      "<p>Un service de reconnaissance vocale (une IA) écrit le texte pendant que vous parlez.</p>"),
    pas(2, "fin", "regle", "L'app voit que c'est fini", "un court silence suffit",
      "<p><b>Une règle, pas une IA</b> : après un silence d'environ une seconde, l'app considère que vous avez terminé. Si la phrase semble inachevée (« euh », « et… »), elle attend un peu plus.</p>"),
    pas(3, "souvenirs", "ia", "Il cherche ses souvenirs", "ceux qui touchent à votre phrase",
      "<p>Une IA de recherche retrouve, parmi les souvenirs de Max écrits par l'équipe, les quelques-uns les plus proches de ce que vous venez de dire.</p>"),
    pas(4, "reponse", "ia", "Max écrit sa réponse", "à partir de sa fiche et d'eux",
      "<p>Une IA rédige la réponse. Elle reçoit le personnage (fiche écrite par l'équipe), ses souvenirs, ce qu'il sait de vous et les derniers échanges.</p><p>Si l'équipe l'a allumé, elle voit aussi quelques répliques dites par l'auteur de Max, comme exemples de sa façon de parler. Elle s'en inspire, elle ne les récite pas.</p><p>Des règles vérifient ensuite la longueur et le cadre.</p>"),
    pas(5, "voix", "ia", "Vous l'entendez et le voyez", "voix de synthèse et visage animé",
      "<p>La voix est fabriquée phrase par phrase, sans attendre la fin de la réponse, et un service vidéo anime le visage.</p>"),
    cote("equipe", "humain", Y(3), 64, "L'équipe écrit", ["qui est Max, et", "ses souvenirs"],
      "<p><b>Humain</b> : la fiche de Max et ses souvenirs sont écrits dans Notion par l'équipe. L'IA ne les invente pas.</p>"),
    cote("video", "regle", Y(4), 60, "Parfois en plus", ["une vidéo du", "souvenir raconté"],
      "<p>Pendant que Max parle, des règles (et parfois une IA) peuvent montrer une cinématique ou un extrait du film. Détail : page « 3. Algorithmes vidéo ».</p>"),
    cote("retenir", "ia", Y(5), 64, "Puis on retient", ["une IA note pour", "le tour suivant"],
      "<p>Après la réponse, une autre IA (le « maître du jeu ») note ce qui mérite d'être retenu sur vous et conseille Max pour la suite. Vous ne l'entendez pas.</p>"),
  ],
  edges: [
    ...["parler", "ecrire", "fin", "souvenirs", "reponse"].map((k, i) => ({ a: k, b: ["ecrire", "fin", "souvenirs", "reponse", "voix"][i], d: `M158 ${Y(i) + 52}V${Y(i + 1)}` })),
    { a: "equipe", b: "souvenirs", d: `M326 ${Y(3) + 26}H308`, dash: 1 },
    { a: "reponse", b: "video", d: `M308 ${Y(4) + 36}H326`, dash: 1 },
    { a: "voix", b: "retenir", d: `M308 ${Y(5) + 30}H326`, dash: 1 },
  ],
  notes: [badge(0, "VOUS"), badge(1, "IA"), badge(2, "RÈGLE"), badge(3, "IA"), badge(4, "IA"), badge(5, "IA"),
    { x: 399, y: 30, t: "Orange : une personne" }, { x: 399, y: 48, t: "Violet : une IA" },
    { x: 399, y: 66, t: "Bleu : une règle" }, { x: 399, y: 108, t: "Les cases s'allument" }, { x: 399, y: 123, t: "dans l'ordre." }],
};

// ── Technique : deux diagrammes de séquence ─────────────────────────────────
function sequence({ title, niveau, parts, rows }) {
  const step = 480 / parts.length;
  const X = Object.fromEntries(parts.map((p, i) => [p.k, Math.round(step * (i + 0.5))]));
  const nodes = parts.map((p) => ({ k: p.k, c: `${p.c} tete`, x: X[p.k] - Math.round(step / 2) + 2, y: 2, w: Math.round(step) - 4, h: 24, t: p.t, tip: p.tip, info: p.info }));
  const raw = parts.map((p) => `<line class="vie" x1="${X[p.k]}" y1="26" x2="${X[p.k]}" y2="404"/>`);
  let y = 30;
  for (const r of rows) {
    if (r.box) {
      const w = r.w || 172;
      nodes.push({ k: r.k, c: `${r.c} mini`, x: Math.max(2, Math.min(478 - w, X[r.at] - w / 2)), y: y + 2, w, h: 20, t: r.box, tip: r.box, info: r.info });
      y += 27;
      continue;
    }
    const a = X[r.a], b = X[r.b], half = r.l.length * 2.75;
    const tx = Math.round(Math.max(half + 2, Math.min(478 - half, (a + b) / 2)));
    raw.push(`<text class="el m-${r.c}" x="${tx}" y="${y + 11}" text-anchor="middle">${r.l}</text>`);
    raw.push(`<path class="e" data-a="${r.a}" data-b="${r.b}" d="M${a} ${y + 16}H${b}" marker-end="url(#fl)"${r.dash ? ' stroke-dasharray="5 4"' : ""}/>`);
    y += 23;
  }
  if (y > 406) throw new Error(`${niveau} : la séquence déborde (${y})`);
  return {
    footer,
    css: css + `.n.tete text.t{font-size:11px;letter-spacing:-.2px}.n.tete text{text-anchor:middle;transform:translate(${Math.round(step / 2) - 12}px,-3px)}` + ".n.mini text.t{font-size:11px;font-weight:600}.n.mini text{transform:translateY(-4px)}"
      + ".vie{stroke:var(--panelb);stroke-width:1.2;stroke-dasharray:3 3}.el{paint-order:stroke;stroke:var(--bg);stroke-width:4px;stroke-linejoin:round}"
      + ".el.m-ia{fill:var(--ia)}.el.m-regle{fill:var(--regle)}.el.m-humain{fill:var(--humain)}.el.m-ext{fill:var(--fg2)}.el.m-data{fill:var(--data)}.panneau{z-index:2}",
    title, niveau, aide: "Cliquez une boîte", viewBox: "0 0 480 408", nodes, edges: [], raw: raw.join("\n"),
  };
}

const app = { k: "app", c: "regle", t: "L'app", tip: "Navigateur", info: "<p>Le navigateur du joueur orchestre tout le tour : <code>src/pages/IndexPRD4.tsx</code> (<code>processTurn</code>) puis <code>src/services/prd4Orchestrator.ts</code>.</p>" };
const supa = { k: "supa", c: "data", t: "Supabase", tip: "Données et fonctions", info: "<p>Base et fonctions serveur : <code>query-rag</code> (souvenirs), <code>proxy-llm</code> (accès aux modèles, qui garde la clé), sessions et traces.</p><p>Table <code>character_reference_lines</code> : répliques de référence, lues une fois pendant la préparation de l'appel, si le réglage est allumé et la partie en français.</p>" };
const router = { k: "router", c: "ia", t: "OpenRouter", tip: "Modèles de texte", info: "<p>Donne accès aux modèles. Appel via la fonction <code>proxy-llm</code>. Réglage en production le 13/12 : <code>openai/gpt-5.6-luna</code> pour le personnage et le maître du jeu.</p>" };
const tavus = { k: "tavus", c: "ext", t: "Tavus", tip: "Visage animé", info: "<p>Anime le visage à partir du son fourni par Ava (commande « echo », réglage <code>voiceSource: ava</code>). Il n'écrit et ne change aucune réplique. Sans avatar vidéo, la voix joue seule.</p>" };

const avant = sequence({
  title: "Un tour : du micro à la voix",
  niveau: "Technique 1/2",
  parts: [
    { k: "joueur", c: "humain", t: "Joueur", tip: "Micro", info: "<p>Micro ouvert (mains libres) ou bouton. En parlant pendant la réponse, le joueur peut la couper (<code>shouldBargeIn</code>, ou confirmation acoustique selon réglage).</p>" },
    { k: "stt", c: "ia", t: "Deepgram", tip: "Voix vers texte", info: "<p>Reconnaissance vocale derrière la façade <code>src/services/stt</code>. Deepgram est le réglage de production le 13/12.</p>" },
    app, supa, router,
    { k: "tts", c: "ia", t: "ElevenLabs", tip: "ElevenLabs", info: "<p>Synthèse de la voix (ElevenLabs en production le 13/12), en flux, par la façade <code>src/services/tts</code>.</p>" },
    tavus,
  ],
  rows: [
    { a: "joueur", b: "stt", c: "humain", l: "son du micro" },
    { a: "stt", b: "app", c: "ia", l: "texte au fil de l'eau" },
    { a: "app", b: "supa", c: "data", l: "recherche anticipée pendant le silence", dash: 1 },
    { box: "Fin de tour : silence", k: "fin", c: "regle", at: "app", info: "<p><code>handsFreeVoice.ts</code> : silence après le dernier mot (défaut 0,9 s, plus 0,7 s si la phrase semble inachevée), réglable. L'app attend aussi que la voix se taise. Puis elle demande le texte final à Deepgram.</p>" },
    { a: "app", b: "supa", c: "data", l: "phrase écrite dans la session" },
    { a: "supa", b: "app", c: "data", l: "fiche, mémoire (en parallèle)" },
    { a: "supa", b: "app", c: "ia", l: "4 souvenirs : Voyage, puis reclassement" },
    { box: "Assemblage du prompt", k: "prompt", c: "regle", at: "app", info: "<p><code>prd4Orchestrator.ts</code> puis <code>maxAgent.ts</code> : fiche, répliques de référence (si <code>ava_reference_lines</code> est allumé, éteint par défaut ; français seulement), cadre, souvenirs, mémoire, résumé (seulement si l'appel dépasse 24 000 caractères), consigne du maître du jeu du tour précédent, derniers échanges. La recherche anticipée sert si elle est identique à celle du tour.</p>" },
    { a: "app", b: "router", c: "ia", l: "prompt, via proxy-llm" },
    { a: "router", b: "app", c: "ia", l: "flux : intention, puis phrases" },
    { box: "Garde-fous : identité, longueur", k: "gardes", c: "regle", at: "app", w: 190, info: "<p>Chaque phrase sûre part aussitôt. Des règles limitent la longueur (crescendo) et vérifient l'identité. En échec avant la première phrase : un seul nouvel essai, puis une phrase de secours.</p>" },
    { a: "app", b: "tts", c: "ia", l: "phrase 1, sans attendre la fin" },
    { a: "tts", b: "app", c: "ia", l: "son" },
    { a: "app", b: "tavus", c: "ext", l: "son à animer" },
    { a: "tavus", b: "joueur", c: "ext", l: "visage et voix" },
  ],
});

const apres = sequence({
  title: "Un tour : pendant la voix, puis après",
  niveau: "Technique 2/2",
  parts: [
    { k: "joueur", c: "humain", t: "Joueur", tip: "Ce qu'il voit et entend", info: "<p>Il entend la réponse et voit le visage, puis parfois une vidéo.</p>" },
    app, supa, router,
    { k: "posthog", c: "ext", t: "PostHog", tip: "Mesures d'usage", info: "<p>Événements d'usage et de latence (sans contenu de conversation pour les jalons vocaux).</p>" },
  ],
  rows: [
    { a: "app", b: "joueur", c: "ext", l: "la voix joue" },
    { a: "app", b: "router", c: "ia", l: "choix d'une cinématique (petit appel)" },
    { a: "app", b: "router", c: "ia", l: "extrait du film, si film pas vu" },
    { box: "Règles vidéo, extrait prioritaire", k: "videos", c: "regle", at: "app", w: 204, info: "<p>En parallèle de la voix (présentation « par-dessus », réglage de production le 13/12) : catalogue <code>video_triggers</code>, fréquence, vidéos déjà vues, phrase repère. Une réponse trop tardive n'affiche rien. Détail : page « 3. Algorithmes vidéo ».</p>" },
    { a: "app", b: "joueur", c: "regle", l: "vidéo, parfois" },
    { a: "app", b: "supa", c: "data", l: "reçu : ce qui a été entendu" },
    { box: "Le maître du jeu attend le reçu", k: "attente", c: "regle", at: "app", w: 196, info: "<p>Seul le texte réellement entendu compte. Une réplique coupée avant d'être entendue n'est ni notée par le maître du jeu ni résumée.</p>" },
    { a: "app", b: "router", c: "ia", l: "maître du jeu : 1 appel" },
    { a: "router", b: "app", c: "ia", l: "mémoire, labels, consigne suivante" },
    { a: "app", b: "supa", c: "data", l: "mémoire et journal du tour" },
    { a: "app", b: "supa", c: "ia", l: "résumé, si l'appel est trop long" },
    { a: "app", b: "supa", c: "data", l: "latences, coûts, vidéos" },
    { a: "app", b: "posthog", c: "ext", l: "événements" },
    { box: "Au tour suivant : la consigne sert", k: "suite", c: "regle", at: "app", w: 204, info: "<p>La consigne et l'état de parole proposés par le maître du jeu sont lus au début du tour suivant, une seule fois. Selon le « mode GM » de la version publiée, la consigne est transmise, ou le maître du jeu est éteint.</p><p>Traces : <code>sessions</code>, <code>voice_turn_events</code>, <code>llm_usage</code>, <code>experience_events</code> ; trace complète (<code>conversation_turn_traces</code>) pour les sessions de diagnostic seulement.</p>" },
  ],
});

fs.writeFileSync(OUT + "02_tour_de_conversation_en_clair.html", render(clair));
fs.writeFileSync(OUT + "02_tour_de_conversation_technique.html", render(avant));
fs.writeFileSync(OUT + "02_tour_de_conversation_technique_apres.html", render(apres));
