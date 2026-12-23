/** The look of the new admin stays inside the new admin, and stays readable. */
import { readdirSync, readFileSync } from "node:fs";
import postcss, { type Rule } from "postcss";
import { describe, expect, it } from "vitest";

const ROOT = 'html[data-admin="v2"]';
const css = postcss.parse(readFileSync("src/components/adminV2/admin-v2.css", "utf8"));
const rules: Rule[] = [];
css.walkRules((rule) => { rules.push(rule); });

const tokens = (selector: string) => {
  const found: Record<string, string> = {};
  rules.filter((rule) => rule.selector === selector).forEach((rule) => rule.walkDecls(/^--adm2-/, ({ prop, value }) => { found[prop.slice(7)] = value; }));
  return found;
};
const dark = tokens(ROOT);
const light = { ...dark, ...tokens(`${ROOT}.light`) };

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
};

const hslToRgb = (value: string) => {
  const [h, s, l] = value.split(" ").map(parseFloat);
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  return [0, 8, 4].map((n) => { const k = (n + h / 30) % 12; return Math.round(255 * (l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); });
};

describe("styles du nouvel admin", () => {
  it("n'agissent que sous html[data-admin=\"v2\"]", () => {
    expect(rules.length).toBeGreaterThan(50);
    for (const rule of rules) {
      for (const selector of rule.selectors) {
        expect(selector.startsWith(`${ROOT} `) || selector === ROOT || selector === `${ROOT}.light`, selector).toBe(true);
        for (const [name] of selector.replace(ROOT, "").matchAll(/\.[\w-]+/g)) expect(name === ".light" || name.startsWith(".adm2-"), selector).toBe(true);
      }
    }
    css.walkDecls(/^--/, ({ prop }) => { expect(prop).toMatch(/^--adm2-/); });
    // Nothing global can hide in another at-rule (@layer, @font-face, @keyframes, @import, @apply).
    css.walkAtRules((rule) => { expect(rule.name).toBe("media"); });
  });

  it("habillent les panneaux actuels sans toucher ailleurs, dans les couleurs du nouvel admin", () => {
    const skin = postcss.parse(readFileSync("src/components/adminV2/admin-v2-panels.css", "utf8"));
    let count = 0;
    const palette: Record<string, Record<string, string>> = { dark: {}, light: {} };
    skin.walkRules((rule) => {
      count += 1;
      for (const selector of rule.selectors) expect(selector === ROOT || selector === `${ROOT}.light` || /^(:where\(html\[data-admin="v2"\]\)|html\[data-admin="v2"\](:root)?) /.test(selector), selector).toBe(true);
      if (rule.selector === ROOT || rule.selector === `${ROOT}.light`) rule.walkDecls(/^--/, ({ prop, value }) => { palette[rule.selector === ROOT ? "dark" : "light"][prop.slice(2)] = value; });
    });
    expect(count).toBeGreaterThan(30);
    skin.walkAtRules((rule) => { expect(rule.name).toBe("media"); });
    skin.walkDecls("font-size", ({ value }) => { expect(parseFloat(value), value).toBeGreaterThanOrEqual(13); expect(value).toMatch(/px$/); });
    const same = { foreground: "t1", card: "card", "card-foreground": "t2", "muted-foreground": "t3", muted: "hover", primary: "red", border: "line", input: "edge", ring: "focus" };
    for (const [theme, colors] of [["dark", dark], ["light", light]] as const) {
      for (const [token, name] of Object.entries(same)) {
        const wanted = [1, 3, 5].map((at) => parseInt(colors[name].slice(at, at + 2), 16));
        hslToRgb(palette[theme][token]).forEach((channel, index) => { expect(Math.abs(channel - wanted[index]), `${theme} --${token}`).toBeLessThanOrEqual(1); });
      }
    }
  });

  it("ne sont importés que par le nouvel admin et le catalogue de développement", () => {
    const importers = (readdirSync("src", { recursive: true }) as string[])
      .filter((file) => /\.(tsx?|css)$/.test(file) && !file.startsWith("components/adminV2/"))
      .filter((file) => /["'][^"']*adminV2\/[^"']*["']|admin-v2(-panels)?\.css/.test(readFileSync(`src/${file}`, "utf8")));
    // A player screen never belongs in this list.
    expect(importers.filter((file) => !file.startsWith("pages/admin-v2/"))).toEqual(["dev/AdminCataloguePreview.tsx"]);
    expect(importers).toContain("pages/admin-v2/AdminV2.tsx");
    // The two style sheets themselves: the frame only.
    expect(importers.filter((file) => /admin-v2(-panels)?\.css/.test(readFileSync(`src/${file}`, "utf8")))).toEqual(["dev/AdminCataloguePreview.tsx", "pages/admin-v2/AdminV2.tsx"]);
    // The new admin itself is loaded on demand, and only by the switch.
    const loaders = (readdirSync("src", { recursive: true }) as string[])
      .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$|^pages\/admin-v2\//.test(file))
      .filter((file) => /admin-v2\/(AdminV2|panels|decisions|festival)/.test(readFileSync(`src/${file}`, "utf8")));
    expect(loaders).toEqual(["pages/AdminEntry.tsx"]);
    expect(readFileSync("src/pages/AdminEntry.tsx", "utf8")).toContain('lazy(() => import("./admin-v2/AdminV2"))');
    expect(readFileSync("src/App.tsx", "utf8")).toContain('lazy(() => import("./pages/AdminEntry"))');
    expect(readFileSync("src/App.tsx", "utf8")).toContain('const AdminCataloguePreview = import.meta.env.DEV ? lazy(() => import("./dev/AdminCataloguePreview")) : null;');
  });

  it("gardent des textes d'au moins 13 px", () => {
    css.walkDecls("font-size", ({ value }) => { expect(parseFloat(value), value).toBeGreaterThanOrEqual(13); expect(value).toMatch(/px$/); });
  });

  for (const [theme, colors] of [["sombre", dark], ["clair", light]] as const) {
    it(`gardent un contraste suffisant en thème ${theme}`, () => {
      const text: Array<[string, string]> = [
        ...["t1", "t2", "t3"].flatMap((ink) => ["canvas", "card", "raised", "hover", "field"].map((back): [string, string] => [ink, back])),
        ["red-ink", "red"], ["red-text", "red-soft"], ["ok", "ok-soft"], ["amber", "amber-soft"], ["amber", "card"], ["blue", "blue-soft"], ["violet", "card"],
      ];
      for (const [ink, back] of text) expect(contrast(colors[ink], colors[back]), `${ink} sur ${back}`).toBeGreaterThanOrEqual(4.5);
      for (const back of ["canvas", "card", "field"]) for (const edge of ["edge", "focus"]) expect(contrast(colors[edge], colors[back]), `${edge} sur ${back}`).toBeGreaterThanOrEqual(3);
    });
  }
});
