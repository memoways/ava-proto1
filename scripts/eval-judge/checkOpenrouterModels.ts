/**
 * Live check of the default models against the OpenRouter catalogue (free: one GET of
 * `/api/v1/models`, no model call). Fails when a default is missing from the catalogue,
 * when the media model does not accept video and audio, or when the reference snapshot
 * of `llmModels.ts` has drifted. Run it before and after any model change, and whenever
 * OpenRouter announces a retirement.
 */
import { DEFAULT_MEDIA_MODEL, DEFAULT_TEXT_MODEL, OPENROUTER_CATALOGUE_SNAPSHOT, RETIRED_OPENROUTER_MODELS } from "../../supabase/functions/_shared/llmModels";
import { DEFAULT_QUESTIONNAIRE_SCORE_FALLBACK_MODEL, DEFAULT_QUESTIONNAIRE_SCORE_MODEL } from "../../src/services/settingsService";

type CatalogueModel = { id: string; architecture?: { input_modalities?: string[] } };

const response = await fetch("https://openrouter.ai/api/v1/models");
if (!response.ok) { console.error(`catalogue illisible : HTTP ${response.status}`); process.exit(2); }
const catalogue = new Map(((await response.json()).data as CatalogueModel[]).map((model) => [model.id, model]));

const checks: Array<[string, string, string[]?]> = [
  ["texte", DEFAULT_TEXT_MODEL],
  ["médias", DEFAULT_MEDIA_MODEL, ["video", "audio"]],
  ["note proposée", DEFAULT_QUESTIONNAIRE_SCORE_MODEL],
  ["note proposée (secours)", DEFAULT_QUESTIONNAIRE_SCORE_FALLBACK_MODEL],
  ...OPENROUTER_CATALOGUE_SNAPSHOT.map((id): [string, string] => ["référence", id]),
];
let failures = 0;
for (const [usage, id, needs] of checks) {
  const model = catalogue.get(id);
  const missing = (needs ?? []).filter((m) => !model?.architecture?.input_modalities?.includes(m));
  const ok = Boolean(model) && missing.length === 0;
  if (!ok) failures += 1;
  console.log(`${ok ? "ok " : "KO "} ${usage.padEnd(24)} ${id}${model ? "" : "  (absent du catalogue)"}${missing.length ? `  (n'accepte pas : ${missing.join(", ")})` : ""}`);
}
for (const id of RETIRED_OPENROUTER_MODELS) console.log(`${catalogue.has(id) ? "!! de retour au catalogue" : "ok  toujours retiré"}      ${id}`);
if (failures) { console.error(`${failures} modèle(s) à remplacer`); process.exit(1); }
