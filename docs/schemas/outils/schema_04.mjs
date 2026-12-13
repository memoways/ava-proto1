// Schéma 4 : latence. Regénérer : node docs/schemas/outils/schema_04.mjs
// Chiffres : instantané PostHog (projet « AVA prototype 1 ») du 13/12/2026, 7 derniers jours ; les rafraîchir sur demande.
import fs from "node:fs";
import { render } from "./rendu.mjs";

const OUT = new URL("../", import.meta.url).pathname;
const footer = 'Mesures PostHog du 06 au 13/12 · vérifié le 13/12 sur main <code>0ee790fe</code>';
// viewBox de 480 de large : aucun texte sous 11 px dans une colonne Notion de 510 px (pied compris).
const css = ".el{font-size:11px;pointer-events:none}footer,footer code{font-size:11px}.bar text{font-size:11.5px;fill:var(--fg);font-weight:650}";
const fr = (ms) => (ms / 1000).toFixed(2).replace(".", ",") + " s";
const seg = (x, y, w, h, c, label, title) =>
  `<g class="bar"><title>${title}</title><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" style="fill:var(--${c}-bg);stroke:var(--${c});stroke-width:1.5"/>${label ? `<text x="${x + w / 2}" y="${y + h / 2 + 4}" text-anchor="middle">${label}</text>` : ""}</g>`;

// ── En clair : une barre découpée, puis une ligne par étape ─────────────────
const etapes = [
  ["regle", 850, "L'app attend votre silence", "réglable : risque de vous couper",
    "<p>Pour savoir que vous avez fini, l'app attend un silence : <b>0,85 s</b> (réglage, pas une mesure). Si la phrase semble inachevée, 0,65 s de plus.</p><p><b>Peut-on gagner ?</b> Oui, en raccourcissant ce silence, mais on risque de vous couper la parole. Ulrich essaie 0,70 s dans son bac à sable.</p>"],
  ["ia", 227, "Vos derniers mots sont écrits", "presque rien à gagner",
    "<p>Le service de reconnaissance vocale termine le texte.</p><p><b>Peut-on gagner ?</b> Très peu.</p>"],
  ["ia", 884, "Max cherche ses souvenirs", "à gagner : chercher pendant le silence",
    "<p>L'app retrouve les souvenirs proches de votre phrase et enregistre l'état de l'appel.</p><p><b>Peut-on gagner ?</b> Oui. La recherche peut partir pendant que l'app attend votre silence. C'est codé, mais cela ne réussit qu'environ 1 fois sur 4. Quand cela réussit, l'étape tombe à 0,26 s.</p>"],
  ["ia", 865, "L'IA commence à répondre", "surtout chez le fournisseur",
    "<p>La demande part vers le modèle de langage, qui commence à écrire.</p><p><b>Peut-on gagner ?</b> Peu. L'essentiel se passe chez le fournisseur du modèle. Un début de demande réutilisé d'un tour à l'autre pourrait aider : à tester.</p>"],
  ["ia", 250, "Une première phrase est prête", "à gagner, mais cela touche au texte",
    "<p>Max écrit d'abord une ligne d'intention, jamais dite, puis sa réplique. On attend une première phrase complète.</p><p><b>Peut-on gagner ?</b> Environ 0,2 s, mais il faut changer ce que l'IA écrit, donc vérifier que la qualité ne baisse pas.</p>"],
  ["ext", 316, "La voix est fabriquée", "dépend du service de voix",
    "<p>Le service de voix (ElevenLabs) reçoit la phrase et renvoie le premier morceau de son.</p><p><b>Peut-on gagner ?</b> Peu, et toute modification de la voix se juge à l'oreille.</p>"],
  ["ext", 452, "Le visage s'anime", "propre à l'avatar vidéo (Tavus)",
    "<p>Le service vidéo (Tavus) met l'image en mouvement avec le son.</p><p><b>Peut-on gagner ?</b> Pas chez nous. En voix seule, cette attente n'existe presque pas (0,03 s).</p>"],
];
const total = etapes.reduce((s, e) => s + e[1], 0);
let x = 8;
const barre = etapes.map((e, i) => {
  const w = +(464 * e[1] / total).toFixed(1);
  const g = seg(+x.toFixed(1), 24, w, 30, e[0], String(i + 1), `${i + 1}. ${e[2]} : ${fr(e[1])}`);
  x += w;
  return g;
}).join("");
const Y = (i) => 70 + i * 47;
const clair = {
  footer, css,
  title: "Pourquoi Max met quelques secondes à répondre",
  niveau: "En clair",
  aide: "Cliquez une étape",
  viewBox: "0 0 480 400",
  raw: barre,
  nodes: etapes.map(([c, ms, t, s, info], i) => ({ k: `e${i}`, c, x: 8, y: Y(i), w: 464, h: 43, t: `${i + 1}. ${t}`, s: [s], tip: `${fr(ms)}. ${s}`, info })),
  edges: [],
  notes: [
    { x: 240, y: 15, t: "De la fin de votre phrase au premier son : environ 4 s" },
    ...etapes.map(([, ms], i) => ({ x: 442, y: Y(i) + 19, t: fr(ms) })),
  ],
};

// ── Technique 1 : cascade des jalons, Tavus, parole pendant la génération ───
const jalons = [
  ["ext", "turn_decided → transcript_final", 227, 302, "<p>Finalisation de la transcription (Deepgram). En voix seule : 227 ms (p90 324).</p>"],
  ["regle", "→ llm_request (préparation)", 884, 1332, "<p>Médianes sur 123 tours en flux (Tavus et voix seule) :</p><ul><li><code>character_rag</code> 734 (p90 1116) : vecteur 189 (p90 561), reclassement 259 (p90 449), recherche 78, profil 65, quota 55</li><li><code>pre_turn_handoff_own_write</code> 124 (p90 232)</li><li><code>character_prompt_build</code> 11</li></ul><p>En voix seule : 957 ms (p90 1303).</p>"],
  ["ext", "→ llm_headers", 654, 919, "<p>Demande au modèle → premiers octets. Dont fournisseur (<code>upstream_headers</code>) 525 ms (p90 902). En voix seule : 703 ms (p90 1225).</p>"],
  ["ia", "→ first_token", 211, null, "<p>Premiers octets → premier mot généré. En voix seule : 213 ms.</p>"],
  ["ia", "→ intent_ready (en-tête privé)", 193, 477, "<p>La ligne JSON privée que Max écrit avant de parler (<code>responseIntentStream.ts</code>). En voix seule : 227 ms (p90 464).</p>"],
  ["regle", "→ safe_phrase → tts_text_sent", 59, null, "<p>Première phrase sûre (57 ms) puis envoi à la voix (2 ms). En voix seule : 92 ms.</p>"],
  ["ext", "→ first_audio_chunk", 316, 406, "<p>Voix ElevenLabs <code>eleven_v4_turbo</code> : premier morceau audio. En voix seule : 303 ms (p90 356).</p>"],
  ["ext", "→ output_estimated", 452, 524, "<p>Attente de l'image Tavus. En voix seule : 33 ms (p90 59).</p>"],
];
const R = (i) => 40 + i * 40;
let t = 0;
const cascade = jalons.map(([c, label, ms, p90], i) => {
  const g = seg((204 + t * 0.063).toFixed(1), R(i) + 7, Math.max(3, +(ms * 0.063).toFixed(1)), 20, c, "", `${label.replace(/→/g, "-&gt;")} : p50 ${ms} ms${p90 ? `, p90 ${p90} ms` : ""}`);
  t += ms;
  return g;
}).join("");
const technique = {
  footer,
  css: css + ".n text.t{font-size:11.5px;font-weight:600}",
  title: "Latence d'un tour : les jalons",
  niveau: "Technique",
  aide: "Cliquez un jalon",
  viewBox: "0 0 480 400",
  raw: cascade,
  nodes: jalons.map(([c, label, , , info], i) => ({ k: `j${i}`, c, x: 4, y: R(i), w: 194, h: 34, t: label, tip: label, info })),
  edges: [],
  notes: [
    { x: 240, y: 12, t: "Tavus, voix au fil de l'eau : 80 tours finis, 5 appels, du 8 au 13/12" },
    { x: 101, y: 30, t: "Jalon (voice_turn_finished)" },
    { x: 441, y: 30, t: "p50 / p90 ms" },
    ...jalons.map(([, , ms, p90], i) => ({ x: 441, y: R(i) + 21, t: p90 ? `${ms} / ${p90}` : `${ms}` })),
    { x: 240, y: 374, t: "Total turn_decided → output_estimated : 3,20 s (p90 4,34 s)" },
    { x: 240, y: 392, t: "Voix seule (43 tours) : 2,89 s · Anam, réponse entière (45 tours) : 3,57 s" },
  ],
};

// ── Technique 2 : ce qu'on peut encore gagner (audit du 10/12) ──────────────
const P = (i) => 20 + i * 48;
const piste = (col, i, c, k, t_, s, info) => ({ k, c, x: col ? 244 : 4, y: P(i), w: 232, h: 44, t: t_, s: [s], tip: s, info });
const pistes = {
  footer,
  css: css + ".n text.t{font-size:12px}.n text.s{font-size:11px}",
  title: "Latence : ce qu'on peut encore gagner",
  niveau: "Technique",
  aide: "Cliquez une piste",
  viewBox: "0 0 480 408",
  nodes: [
    piste(0, 0, "regle", "a1", "A1 Recherche anticipée", "livré : sert 19 tours sur 77", "<p>Lots 1, 1b et 1d. Depuis le 10/12, elle a servi 19 tours sur 77 en flux : préparation 262 ms (médiane) contre 840 à 900 ms ; premier son 2,50 s contre 3,05 à 3,14 s. <code>souvenirPrefetch.ts</code>.</p><p>La mesure propre au lot 1d (lot 1e) reste à faire : trop peu de tours depuis.</p>"),
    piste(0, 1, "regle", "a2", "A2 Écriture de passage", "pas fait : 0,12 s", "<p><code>pre_turn_handoff_own_write</code> reste attendue avant la demande : 124 ms (p90 232). La mettre en parallèle de la recherche.</p>"),
    piste(0, 2, "regle", "a3", "A3 Quota en parallèle", "pas fait : 2 × 0,06 s", "<p><code>enforceGameRequest</code> attend le compteur avant d'appeler le modèle, puis la voix (<code>control_quota</code> 55 ms). Fonctions à redéployer via Lovable.</p>"),
    piste(0, 3, "regle", "a4", "A4 Recherches lentes", "pas fait : agit sur le p90", "<p>Profil de recherche gardé en mémoire, un seul client, délai maximal sur Voyage. Aucun gain en médiane ; le vecteur monte à 561 ms au p90.</p>"),
    piste(0, 4, "regle", "a5", "A5 Préconnexion", "pas fait : 1er appel seulement", "<p>Ouvrir d'avance les connexions aux fonctions et à la voix. Gain estimé 0,1 à 0,25 s au premier appel de chaque service.</p>"),
    piste(0, 5, "regle", "a6", "A6 Relevés de coût", "pas fait : aucun temps gagné", "<p>Les relevés à +15, +30, +60 s consomment le quota des tours (<code>llmUsageTracker.ts</code>). Évite des refus, pas de gain de vitesse.</p>"),
    piste(0, 6, "regle", "a7", "A7 Démarrage d'appel", "sonnerie de 5 s inchangée", "<p><code>CallingMaxScreen.tsx</code> : 3 sonneries de 1,5 s puis 0,5 s. C'est un choix d'expérience ; le reste du démarrage n'est pas mesuré.</p>"),
    piste(1, 0, "humain", "b1", "B1 Silence de fin", "0,85 s · 0,70 s chez Ulrich", "<p>Décision d'Ulrich : chaque 100 ms retirée est gagnée, au risque de couper le joueur. Réglage <code>VOICE_HANDS_FREE.endOfSpeechMs</code> lu le 13/12 : 850 partout, 700 sur <code>sandbox-ulrich</code>.</p>"),
    piste(1, 1, "humain", "b2", "B2 Anam au fil de l'eau", "éteint partout", "<p><code>anam.streamedLlm</code> = faux dans les cinq environnements. Anam attend la réponse entière : 3,57 s en médiane (45 tours). À mesurer avant d'activer.</p>"),
    piste(1, 2, "humain", "b3", "B3 30 candidats", "reclassement : 0,26 s", "<p><code>RAG_RETRIEVE_K</code> 30 et <code>rerank-3</code>, inchangés. À ne réduire qu'en jugeant la qualité des souvenirs (<code>eval:rerank-replay</code>).</p>"),
    piste(1, 3, "ia", "c1", "C1 En-tête privé", "0,19 s (p90 0,48 s)", "<p>Raccourcir ou déplacer la ligne JSON écrite avant la parole. Change le format de sortie : <code>eval:judge</code> avant et après.</p>"),
    piste(1, 4, "ia", "c2", "C2 Cache de prompt", "gain inconnu", "<p>Un début de demande stable pourrait réduire l'attente du fournisseur (525 ms). L'ordre des sections doit être jugé en qualité.</p>"),
    piste(1, 5, "ia", "c3", "C3 Format de la voix", "gain inconnu", "<p>Format audio plus léger, normalisation <code>auto</code>. Agit sur les 316 ms ; se juge à l'oreille.</p>"),
    piste(1, 6, "ia", "c4", "C4 Autres services", "nul avec la config active", "<p>Certaines voix et certains avatars attendent l'audio ou la réponse entière. Sans effet tant qu'ElevenLabs et Tavus sont actifs.</p>"),
    { k: "inc", c: "ext", x: 4, y: 358, w: 232, h: 44, t: "Incompressible chez nous", s: ["modèle, voix, transcription"], tip: "Temps des services externes", info: "<p>Fournisseur du modèle (525 ms), premier morceau de voix (316 ms), finalisation (227 ms), et un silence minimal pour savoir que le joueur a fini.</p>" },
    { k: "tav", c: "ext", x: 244, y: 358, w: 232, h: 44, t: "Tavus, à part", s: ["image : + 0,42 s"], tip: "Attente de l'image", info: "<p>452 ms entre le premier son reçu et la sortie, contre 33 ms en voix seule. C'est le prix du visage animé.</p>" },
  ],
  edges: [],
  notes: [{ x: 120, y: 13, t: "A : sans toucher aux mots ni à la voix" }, { x: 360, y: 13, t: "B : décision · C : test de qualité" }],
};

for (const [name, s] of [["en_clair", clair], ["technique", technique], ["technique_pistes", pistes]])
  fs.writeFileSync(`${OUT}04_latence_${name}.html`, render(s));

const mmdClasses = "  classDef ia fill:#f3edff,stroke:#7c3aed\n  classDef regle fill:#eaf1ff,stroke:#2563eb\n  classDef humain fill:#fff1e7,stroke:#ea580c\n  classDef ext fill:#f1f2f4,stroke:#6b7280\n";
const chaine = (items) => "flowchart TD\n" + items.map(([c, label], i) => `  n${i}["${label}"]:::${c}`).join("\n") + "\n" + items.slice(1).map((_, i) => `  n${i} --> n${i + 1}`).join("\n") + "\n" + mmdClasses;
fs.writeFileSync(`${OUT}04_latence_en_clair.mmd`, chaine(etapes.map(([c, ms, t_, s], i) => [c, `${i + 1}. ${t_} : ${fr(ms)}<br/>${s}`])));
fs.writeFileSync(`${OUT}04_latence_technique.mmd`, "%% Tavus, voix au fil de l'eau : 80 tours, 5 appels, du 8 au 13/12 ; p50 / p90 en ms\n"
  + chaine(jalons.map(([c, label, ms, p90]) => [c, `${label.replace(/→/g, "->")}<br/>${p90 ? `${ms} / ${p90}` : ms} ms`]))
  + "\n%% Pistes (audit du 10/12, état au 13/12)\n"
  + "flowchart LR\n" + pistes.nodes.map((n) => `  ${n.k}["${n.t}<br/>${n.s[0]}"]:::${n.c}`).join("\n") + "\n" + mmdClasses);
