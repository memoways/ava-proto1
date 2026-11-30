/**
 * Guard of the multilingual plan (section 3.1): no language code `"fr"` written
 * outside `src/services/locale/`. Every module reads the session language there.
 *
 * Remaining exceptions are listed below with the lot that removes them. The
 * list may only shrink: a listed file that no longer holds the literal fails
 * too, so each lot deletes its lines here.
 *
 * Not language codes, so not counted: casing and sorting of French text
 * (`toLocaleLowerCase("fr")`, `localeCompare(x, "fr")`), comments, test files.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();
const SCANNED = ["src", "supabase/functions"];
const OWNER = "src/services/locale/";
const IGNORED = [/\.test\.tsx?$/, /__fixtures__\//, /^src\/integrations\/supabase\/types\.ts$/];

/** File → lot that moves its language code into `src/services/locale/`. */
const REMAINING_EXCEPTIONS: Record<string, string> = {
  // M2 — voice: STT and TTS per language.
  "src/components/TTSConfigTab.tsx": "M2",
  "src/components/stt/ProviderSettingsPanel.tsx": "M2",
  "src/services/settingsService.ts": "M2",
  "src/services/stt/providerSettings.ts": "M2",
  "src/services/stt/providers/assemblyaiSTT.ts": "M2",
  "src/services/stt/providers/gamilabSTT.ts": "M2",
  "src/services/stt/providers/openaiWhisperSTT.ts": "M2",
  "src/services/tts/providerSettings.ts": "M2",
  "supabase/functions/_shared/deepgramDefaults.ts": "M2",
  "supabase/functions/proxy-stt-whisper/index.ts": "M2",
  "supabase/functions/proxy-tts-cartesia/index.ts": "M2",
  "supabase/functions/proxy-tts/index.ts": "M2",
  // M3 — texts: newsletter sign-up language.
  "src/services/newsletterSubscribe.ts": "M3",
  // M7 — avatars per language.
  "src/services/streamingAvatar/settings.ts": "M7",
  "supabase/functions/_shared/streamingAvatarRequest.ts": "M7",
};

const LITERAL = /["']fr["']/;
const TEXT_CASING = /toLocale(?:Lower|Upper)Case\(\s*["']fr["']\s*\)|localeCompare\([^()]*,\s*["']fr["']\s*\)/g;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "node_modules" ? [] : sourceFiles(path);
    return /\.tsx?$/.test(name) ? [relative(ROOT, path)] : [];
  });
}

function codeOf(line: string): string {
  const trimmed = line.trim();
  if (trimmed.startsWith("//") || trimmed.startsWith("*") || trimmed.startsWith("/*")) return "";
  return line.replace(/\s\/\/.*$/, "").replace(TEXT_CASING, "");
}

function filesWithLocaleLiteral(): Map<string, number[]> {
  const found = new Map<string, number[]>();
  for (const file of SCANNED.flatMap((dir) => sourceFiles(join(ROOT, dir)))) {
    if (file.startsWith(OWNER) || IGNORED.some((pattern) => pattern.test(file))) continue;
    const lines = readFileSync(join(ROOT, file), "utf8").split("\n");
    const hits = lines.flatMap((line, index) => (LITERAL.test(codeOf(line)) ? [index + 1] : []));
    if (hits.length) found.set(file, hits);
  }
  return found;
}

describe("session language read only through src/services/locale", () => {
  const found = filesWithLocaleLiteral();

  it("has no language code literal outside the locale module and the listed exceptions", () => {
    const unexpected = [...found.entries()]
      .filter(([file]) => !(file in REMAINING_EXCEPTIONS))
      .map(([file, lines]) => `${file}:${lines.join(",")}`);
    expect(unexpected).toEqual([]);
  });

  it("lists only exceptions that still exist (the list shrinks lot by lot)", () => {
    const stale = Object.keys(REMAINING_EXCEPTIONS).filter((file) => !found.has(file));
    expect(stale).toEqual([]);
  });

  it("ignores French text casing and sorting, which are not the session language", () => {
    expect(codeOf(`name.toLocaleLowerCase("fr")`)).not.toMatch(LITERAL);
    expect(codeOf(`a.localeCompare(b, "fr")`)).not.toMatch(LITERAL);
    expect(codeOf(`language: "fr",`)).toMatch(LITERAL);
    expect(codeOf(`  // "fr" | "en"`)).toBe("");
  });
});
