import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => ({ select: () => ({ eq: () => ({ in: async () => ({ data: [], error: null }) }) }) }) } }));

import defaultSettings from "@/config/settings.json";
import {
  DEFAULT_MEDIA_MODEL,
  DEFAULT_TEXT_MODEL,
  llmFailureJournal,
  modelRequestOptions,
  OPENROUTER_CATALOGUE_SNAPSHOT,
  RETIRED_OPENROUTER_MODELS,
} from "../../supabase/functions/_shared/llmModels";
import { DESCRIBE_VIDEO_MODEL } from "../../supabase/functions/_shared/videoDescription";
import { TRANSCRIBE_VIDEO_MODEL } from "../../supabase/functions/_shared/videoTranscription";
import { SITUATION_SUMMARY_MODEL } from "../../supabase/functions/_shared/situationSummaryPrompt";
import {
  DEFAULT_QUESTIONNAIRE_SCORE_FALLBACK_MODEL,
  DEFAULT_QUESTIONNAIRE_SCORE_MODEL,
  getLLMSettings,
} from "./settingsService";

const ROOT = path.resolve(__dirname, "../..");
/** Only these two files may spell a retired id: the list itself and the stored-settings migration. */
const ALLOWED_RETIRED_MENTIONS = new Set(["supabase/functions/_shared/llmModels.ts", "src/services/settingsService.ts"]);

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return name === "node_modules" ? [] : sourceFiles(full);
    return /\.(ts|tsx)$/.test(name) && !/\.test\.(ts|tsx)$/.test(name) ? [full] : [];
  });
}

describe("modèles par défaut et catalogue OpenRouter", () => {
  beforeEach(() => localStorage.clear());

  it("tout modèle par défaut est au catalogue de référence (à mettre à jour à la main avec le contrôle en direct)", () => {
    const defaults: Record<string, string> = {
      "texte (rewrite, résumé, corpus, situation)": DEFAULT_TEXT_MODEL,
      "médias (description et transcription vidéo)": DEFAULT_MEDIA_MODEL,
      "Max (settings.json)": defaultSettings.LLM_MODEL,
      "Max (réglages par défaut)": getLLMSettings().LLM_MODEL,
      "Game Master (réglages par défaut)": getLLMSettings().LLM_MODEL_GM,
      "situation": SITUATION_SUMMARY_MODEL,
      "description vidéo": DESCRIBE_VIDEO_MODEL,
      "transcription vidéo": TRANSCRIBE_VIDEO_MODEL,
      "note proposée": DEFAULT_QUESTIONNAIRE_SCORE_MODEL,
      "note proposée (secours)": DEFAULT_QUESTIONNAIRE_SCORE_FALLBACK_MODEL,
    };
    for (const [usage, model] of Object.entries(defaults)) {
      expect(OPENROUTER_CATALOGUE_SNAPSHOT, `${usage} : ${model}`).toContain(model);
      expect(RETIRED_OPENROUTER_MODELS, `${usage} : ${model}`).not.toContain(model);
    }
  });

  it("aucun code de production ne nomme un modèle retiré, hors liste et migration", () => {
    const offenders = [...sourceFiles(path.join(ROOT, "src")), ...sourceFiles(path.join(ROOT, "supabase/functions"))]
      .map((file) => path.relative(ROOT, file))
      .filter((file) => !ALLOWED_RETIRED_MENTIONS.has(file))
      .filter((file) => RETIRED_OPENROUTER_MODELS.some((model) => new RegExp(`${model.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![-\\w.])`).test(readFileSync(path.join(ROOT, file), "utf8"))));
    expect(offenders).toEqual([]);
  });

  it("un réglage enregistré avec le modèle retiré migre vers le défaut", () => {
    localStorage.setItem("ava_llm_settings", JSON.stringify({ LLM_MODEL: "google/gemini-2.5-flash", LLM_MODEL_GM: "google/gemini-2.5-flash" }));
    expect(getLLMSettings()).toMatchObject({ LLM_MODEL: DEFAULT_TEXT_MODEL, LLM_MODEL_GM: DEFAULT_TEXT_MODEL });
  });

  it("le modèle de médias accepte la vidéo et l'audio (vérifié en direct par `npm run check:openrouter-models`)", () => {
    expect(DEFAULT_MEDIA_MODEL).not.toBe(DEFAULT_TEXT_MODEL);
    expect(DEFAULT_MEDIA_MODEL).toMatch(/^google\/gemini-/);
  });
});

describe("requête directe selon le modèle", () => {
  it("gpt-5.6 : pas de température, réflexion coupée", () => {
    expect(modelRequestOptions("openai/gpt-5.6-luna", 0.2)).toEqual({ reasoning: { effort: "none", exclude: true } });
  });
  it("Gemini 2.5 Flash-Lite : température gardée, réflexion coupée", () => {
    expect(modelRequestOptions("google/gemini-2.5-flash-lite", 0.2)).toEqual({ temperature: 0.2, reasoning: { enabled: false, exclude: true } });
  });
  it("autre modèle : température seule", () => {
    expect(modelRequestOptions("anthropic/claude-haiku-5.5", 0.2)).toEqual({ temperature: 0.2 });
  });
});

describe("journal d'un échec de modèle côté Edge Function", () => {
  it("écrit une ligne JSON recherchable et marque le modèle retiré", () => {
    const line = llmFailureJournal("rewrite-query", "google/gemini-2.5-flash", 404, '{"error":{"message":"no longer available"}}');
    expect(line.startsWith("[llm-failure] ")).toBe(true);
    expect(JSON.parse(line.slice("[llm-failure] ".length))).toMatchObject({ fn: "rewrite-query", model: "google/gemini-2.5-flash", status: 404, retired_model: true });
  });
  it("ne marque pas un 429 d'un modèle valide", () => {
    expect(JSON.parse(llmFailureJournal("summarize-session", DEFAULT_TEXT_MODEL, 429, "rate limit").slice(14))).toMatchObject({ retired_model: false });
  });
});
