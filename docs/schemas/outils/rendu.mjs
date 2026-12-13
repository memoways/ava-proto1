import fs from "node:fs";

// Le bloc commun (style + script) est lu dans _gabarit.html, entre les marqueurs gabarit:début et gabarit:fin.
const gabarit = fs.readFileSync(new URL("../_gabarit.html", import.meta.url), "utf8");
const common = gabarit.slice(gabarit.indexOf("<!-- gabarit:début"), gabarit.indexOf("<!-- gabarit:fin -->") + "<!-- gabarit:fin -->".length);
if (!common.startsWith("<!-- gabarit:début")) throw new Error("Bloc gabarit introuvable dans _gabarit.html");
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const plain = (h) => h.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
function node(n) {
  const lines = [`<text class="t" x="${n.x + 10}" y="${n.y + 19}">${esc(n.t)}</text>`];
  (n.s || []).forEach((s, i) => lines.push(`<text class="s" x="${n.x + 10}" y="${n.y + 36 + i * 15}">${esc(s)}</text>`));
  return `<g class="n ${n.c}" data-k="${n.k}"><title>${esc(n.t)} : ${esc(plain(n.tip))}</title><rect x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="8"/>${lines.join("")}</g>`;
}
function edge(e) {
  const m = `${e.both ? ' marker-start="url(#fl)"' : ""} marker-end="url(#fl)"`;
  const lab = e.l ? `<text class="el" x="${e.lx}" y="${e.ly}"${e.anchor ? ` text-anchor="${e.anchor}"` : ""}>${esc(e.l)}</text>` : "";
  return `<path class="e" data-a="${e.a}" data-b="${e.b}" d="${e.d}"${m}${e.dash ? ' stroke-dasharray="5 4"' : ""}/>${lab}`;
}
export function render(s) {
  const legend = [["ia", "IA (LLM, embedding)"], ["regle", "règle, code"], ["humain", "humain"], ["ext", "service externe"], ["data", "données"]]
    .map(([k, l]) => `<span class="l-${k}">${l}</span>`).join("");
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(s.title)}</title>
${common}${s.css ? `\n<style>${s.css}</style>` : ""}
</head>
<body>
<header><h1>${esc(s.title)}</h1><span class="niveau">${esc(s.niveau)}</span><span class="aide">${esc(s.aide)}</span></header>
<div class="scene">
<svg viewBox="${s.viewBox}" preserveAspectRatio="xMidYMin meet" role="img" aria-label="${esc(s.title)}">
<defs><marker id="fl" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="var(--line)"/></marker></defs>
${(s.groups || []).map((g) => `<rect class="grp" x="${g.x}" y="${g.y}" width="${g.w}" height="${g.h}" rx="10"/><text class="grpt" x="${g.x + 8}" y="${g.y + 13}">${esc(g.t)}</text>`).join("\n")}
${s.edges.map(edge).join("\n")}${s.raw ? "\n" + s.raw : ""}
${s.nodes.map(node).join("\n")}${(s.notes || []).map((t) => `\n<text class="el" x="${t.x}" y="${t.y}" text-anchor="middle">${esc(t.t)}</text>`).join("")}
</svg>
<div class="panneau" hidden><button class="x" type="button" aria-label="Fermer">×</button><div class="contenu"></div></div>
</div>
<div class="legende">${legend}</div>
<footer>${s.footer}</footer>
<div class="infos">
${s.nodes.map((n) => `<div id="info-${n.k}"><h2>${esc(n.t)}</h2>${n.info}</div>`).join("\n")}
</div>
</body>
</html>
`;
}

// Même contenu que le bloc HTML, en Mermaid : boîtes et liaisons d'un schéma.
export function mmd(s, direction = "TD") {
  const txt = (v) => v.replace(/"/g, "'");
  return `flowchart ${direction}\n`
    + s.nodes.map((n) => `  ${n.k}["${[n.t, ...(n.s || [])].map(txt).join("<br/>")}"]:::${n.c}`).join("\n") + "\n"
    + s.edges.map((e) => `  ${e.a} ${e.both ? "<-->" : e.dash ? "-.->" : "-->"}${e.l ? `|"${txt(e.l)}"|` : ""} ${e.b}`).join("\n") + "\n"
    + "  classDef ia fill:#f3edff,stroke:#7c3aed\n  classDef regle fill:#eaf1ff,stroke:#2563eb\n  classDef humain fill:#fff1e7,stroke:#ea580c\n  classDef ext fill:#f1f2f4,stroke:#6b7280\n  classDef data fill:#e9f8ee,stroke:#16a34a\n";
}
