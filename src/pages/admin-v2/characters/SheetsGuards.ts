/** What « Fiches » adds to the shared hooks: a failed read throws, and a save keeps what a colleague changed elsewhere. */
import { SheetConflict, type SheetGuards, type SheetWords } from "@/components/admin/characters/sheets/useCharacterSheet";
import { settingFact, type SettingId } from "@/components/adminV2/facts";
import { supabase } from "@/integrations/supabase/client";
import { CHARACTER_PROMPT_FIELDS, clearCharacterPromptCache, loadCharacterPrompt, saveCharacterPrompt, type CharacterPrompt } from "@/services/characterPromptService";
import { formatSyncDate } from "@/services/characterSyncReport";
import { getActiveEnvironment } from "@/services/environmentContext";
import { loadGameplaySettingsFromDB } from "@/services/settingsService";

export const count = (value: number) => value.toLocaleString("fr-CH");
export const factOf = (key: string) => `personnages-fiche-${key.replace(/_/g, "-")}` as SettingId;

const orThrow = <T,>({ data, error }: { data: T; error: { message: string } | null }): T => {
  if (error) throw new Error(error.message);
  return data;
};

export async function checkSheetsReadable(): Promise<void> {
  orThrow(await supabase.from("characters").select("id").limit(1));
  orThrow(await supabase.from("character_prompts").select("character_id").limit(1));
}

/** Environments that hold a row for this character: its own, production, or none. */
async function sheetEnvironments(characterId: string): Promise<string[]> {
  const environment = getActiveEnvironment();
  const rows = orThrow(await supabase.from("character_prompts").select("environment_id").eq("character_id", characterId).in("environment_id", [environment, "prod"]));
  return (rows ?? []).map((row) => row.environment_id);
}

async function checkSheet(characterId: string): Promise<void> {
  clearCharacterPromptCache(characterId);
  const environments = await sheetEnvironments(characterId);
  if (environments.length > 0 && !await loadCharacterPrompt(characterId)) throw new Error("La base a répondu, mais pas la fiche. Réessayez.");
  // The page says which variant the game uses now.
  await loadGameplaySettingsFromDB();
  orThrow(await supabase.from("characters").select("system_prompt").eq("id", characterId).maybeSingle());
}

async function saveFields(characterId: string, draft: Partial<CharacterPrompt>, loaded: CharacterPrompt): Promise<void> {
  const environments = await sheetEnvironments(characterId);
  clearCharacterPromptCache(characterId);
  const now = await loadCharacterPrompt(characterId);
  if (!now) throw new Error("la fiche n’a pas pu être relue. Réessayez.");
  const theirs = CHARACTER_PROMPT_FIELDS.map(({ key }) => key).filter((key) => {
    const [base, mine, current] = [loaded[key] ?? "", draft[key] ?? "", now[key] ?? ""];
    return mine !== base && current !== base && current !== mine;
  });
  if (theirs.length > 0) {
    throw new SheetConflict(
      `quelqu’un d’autre a changé entre-temps (${formatSyncDate(now.updated_at)}) : ${theirs.map((key) => `« ${settingFact(factOf(key)).label} »`).join(", ")}. Votre saisie est gardée : comparez dans la page, puis enregistrez de nouveau pour la garder.`,
      now, theirs,
    );
  }
  const next: Partial<CharacterPrompt> = {};
  for (const { key } of CHARACTER_PROMPT_FIELDS) next[key] = (draft[key] === loaded[key] ? now[key] : draft[key]) ?? "";
  // First row of a sandbox: the game takes it whole, so it also gets what this page does not edit.
  if (!environments.includes(getActiveEnvironment())) {
    next.situation_summary = now.situation_summary;
    next.speech_states = now.speech_states;
    if (now.ce_que_tu_sais_aujourdhui) next.ce_que_tu_sais_aujourdhui = now.ce_que_tu_sais_aujourdhui;
  }
  await saveCharacterPrompt(characterId, next);
}

async function saveLegacy(characterId: string, text: string): Promise<void> {
  const rows = orThrow(await supabase.from("characters").update({ system_prompt: text }).eq("id", characterId).select("id"));
  if (!rows?.length) throw new Error("la base n’a pas accepté ce texte. Vérifiez vos droits.");
}

const words: SheetWords = {
  sheet: (name) => `Fiche de ${name}`,
  sheetSaved: "Fiche enregistrée",
  legacy: (name) => `Ancien texte de secours de ${name}`,
  legacySaved: "Ancien texte enregistré",
  partial: (first) => `Relecture partielle : ${first}`,
  warnings: (count) => `Fiche relue, mais ${count} ${count > 1 ? "champs n’ont" : "champ n’a"} pas été récupéré${count > 1 ? "s" : ""}. Le détail est dans la page.`,
  // The function counts more fields than this page edits: no total.
  synced: (filled, _total, situation) => `Fiche relue dans Notion : ${filled} champs remplis, situation actuelle ${situation} caractères. Souvenirs inchangés.`,
  failed: (detail) => `Relecture échouée : ${detail}`,
  failedHelp: ". Vérifiez la connexion à Notion et vos droits, puis recommencez.",
};

export const SHEET_GUARDS: Omit<SheetGuards, "confirm"> = { check: checkSheet, saveFields, saveLegacy, words };
