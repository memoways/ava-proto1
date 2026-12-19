/**
 * Default OpenRouter models of the text and vision features, in one pure module
 * (no Deno or browser API) shared by the Edge Functions and the app.
 *
 * `google/gemini-2.5-flash` was retired from OpenRouter (404, absent from the
 * catalogue on 2 December 2026) and every feature that still named it failed.
 * Every default below must be in `OPENROUTER_CATALOGUE_SNAPSHOT`; a unit test
 * and `npm run check:openrouter-models` (live catalogue) enforce it.
 */

/** Text work (Game Master, rewrite, summaries, corpus synthesis, situation). */
export const DEFAULT_TEXT_MODEL = "openai/gpt-5.6-luna";

/**
 * Vision and audio work: video description and transcription need a model that
 * accepts video and audio (`architecture.input_modalities`); gpt-5.6-luna does not.
 */
export const DEFAULT_MEDIA_MODEL = "google/gemini-2.5-flash-lite";

/** Retired from OpenRouter: must not be named by any default. */
export const RETIRED_OPENROUTER_MODELS: readonly string[] = ["google/gemini-2.5-flash"];

/**
 * Ids of the OpenRouter catalogue (`/api/v1/models`) checked on 2 December 2026,
 * restricted to models Ava uses or recommends. Update by hand when a default changes.
 */
export const OPENROUTER_CATALOGUE_SNAPSHOT: readonly string[] = [
  "openai/gpt-5.6-luna",
  "openai/gpt-5-mini",
  "google/gemini-2.5-flash-lite",
  "google/gemini-3.5-flash-lite",
  "google/gemini-3.6-flash",
  "google/gemini-3.7-flash",
];

/** Models whose OpenRouter endpoint rejects `temperature` (400). */
const NO_SAMPLING = /^openai\/gpt-5(?:\.6-|-mini)/i;
/** Mistral 5 Flash / Nano refuse `temperature` too, but always think: no effort to turn off. */
const NO_TEMPERATURE = /^mistralai\/mistral-5-/i;

/**
 * Direct (Edge Function → OpenRouter) request fields that depend on the model:
 * gpt-5.6 rejects `temperature` and thinks unless told not to; Gemini 2.5 Flash-Lite
 * thinks by default and spends `max_tokens` on it.
 */
export function modelRequestOptions(model: string, temperature: number): Record<string, unknown> {
  if (NO_SAMPLING.test(model)) return { reasoning: { effort: "none", exclude: true } };
  if (NO_TEMPERATURE.test(model)) return {};
  if (/^google\/gemini-2\.5-flash/i.test(model)) return { temperature, reasoning: { enabled: false, exclude: true } };
  return { temperature };
}

/** One-line JSON journal entry of a failed model call, searchable in the Edge Function logs. */
export function llmFailureJournal(
  fn: string,
  model: string,
  status: number | string,
  detail: string,
): string {
  const retired = RETIRED_OPENROUTER_MODELS.includes(model) || /no longer available|\b404\b/i.test(`${status} ${detail}`);
  return `[llm-failure] ${JSON.stringify({ fn, model, status, retired_model: retired, detail: detail.slice(0, 200) })}`;
}
