import { buildMaxSystemPrompt, ESSENTIAL_SHEET_FIELDS } from "@/agents/maxAgent";
import { PROXY_LIMIT_APPENDED_MARGIN_CHARS } from "@/agents/maxOptimizedPromptCompiler";
import { supabase } from "@/integrations/supabase/client";
import { toCharacterExecutionContext } from "@/services/characterIdentityGuard";
import { needsExperienceProof } from "@/services/characterOpening";
import { CHARACTER_PROMPT_FIELDS, clearCharacterPromptCache, loadCharacterPrompt } from "@/services/characterPromptService";
import { buildLongTurnSimulation, LONG_TURN_HISTORY_CHARS } from "@/services/characterReceivedSimulation";
import { loadReferenceBlocks, loadReferenceLinesSettings, type ReferenceBlocks } from "@/services/characterReferenceLines";
import { AVA_CHARACTER_REGISTRY, foldCharacterName, type CharacterKey } from "@/services/characterRegistry";
import { loadSheetCompressionSettings, sheetCompressionFor } from "@/services/characterSheetCompression";
import { getCharacterRuntimeReadiness } from "@/services/experienceOrchestration";
import { DEFAULT_LOCALE } from "@/services/locale/locales";
import { loadGameplaySettingsFromDB } from "@/services/settingsService";
import { PROXY_LLM_MAX_MESSAGE_CHARS } from "../../supabase/functions/_shared/proxyLlmLimits";

/**
 * Safety check of the sheets, run after every synchronisation or save. On 28 December 2026 a longer
 * « Situation actuelle » made every reply of Emma fail, and nobody was told before a player met it.
 * It prepares one long reply per playable character with the code of the game, on the sheet the game would
 * read. Nothing is sent to any model and nothing is written.
 */
export type SheetCheckStatus = "ok" | "watch" | "blocked" | "unknown";
export interface SheetCheck {
  key: PlayableKey;
  name: string;
  status: SheetCheckStatus;
  /** What is wrong, in plain words; empty when all is well. */
  notes: string[];
  /** Size of the longest request prepared, and what the server accepts. */
  requestChars: number | null;
  maxChars: number;
}
export type PlayableKey = CharacterKey;

/** From this share of the server limit, the check warns: a next sheet could go over. */
const NEAR_LIMIT_SHARE = 0.8;
/** Warnings of the compiler that come from the sheet itself, not from one turn. */
const SHEET_WARNINGS = new Set(["core_enlarged", "reply_block_too_long"]);
const QUESTION = "Je voudrais comprendre ce qui s'est passé au chalet, et ce que vous avez fait depuis. ".repeat(4).trim();

const PLAYABLE = AVA_CHARACTER_REGISTRY.entries.filter((entry) => entry.availability === "active") as ReadonlyArray<{ key: PlayableKey; displayName: string }>;

/** `Max Lorenzo` → `max`; null for a character the player cannot call. */
export function playableKey(name: string | null | undefined): PlayableKey | null {
  const first = foldCharacterName(name ?? "").split(/\s+/)[0];
  return PLAYABLE.find((entry) => entry.key === first)?.key ?? null;
}

const messageOf = (error: unknown) => (error instanceof Error ? error.message
  : error && typeof error === "object" && "message" in error ? String(error.message) : String(error));

const labelOf = (key: string) => key === "situation_summary" ? "Situation actuelle"
  : CHARACTER_PROMPT_FIELDS.find((field) => field.key === key)?.label ?? key;

async function checkOne(key: PlayableKey, name: string, examples: ReferenceBlocks, compression: Awaited<ReturnType<typeof loadSheetCompressionSettings>>, variant: Parameters<typeof buildMaxSystemPrompt>[3]): Promise<SheetCheck | null> {
  const result = (status: SheetCheckStatus, notes: string[], requestChars: number | null = null): SheetCheck =>
    ({ key, name, status, notes, requestChars, maxChars: PROXY_LLM_MAX_MESSAGE_CHARS });

  let context;
  let sheet;
  let runtime;
  try {
    runtime = await getCharacterRuntimeReadiness(key);
    // Ava and Léo without a sheet are only reported where their profile is switched on: elsewhere it is expected.
    if (needsExperienceProof(key) && !runtime?.promptUpdatedAt && !runtime?.enabled) return null;
    context = toCharacterExecutionContext(runtime);
    sheet = context ? await loadCharacterPrompt(context.characterId) : null;
  } catch (error) {
    return result("unknown", [`Contrôle impossible : ${messageOf(error)}`]);
  }
  if (!runtime || !context) return result("blocked", ["Aucune fiche utilisable dans cet environnement."]);
  if (!sheet) return result("unknown", ["Contrôle impossible : la fiche n’a pas pu être relue."]);
  const empty = ESSENTIAL_SHEET_FIELDS.filter((field) => !sheet[field]?.trim());
  if (empty.length) return result("blocked", [`Champs obligatoires vides : ${empty.map((field) => `« ${labelOf(field)} »`).join(", ")}.`]);
  // The game refuses the call itself, before any reply.
  if (!runtime.enabled) return result("blocked", ["Personnage désactivé dans cet environnement (Réglages des personnages)."]);
  if (!runtime.ready) {
    const missing = [["phrase d’accueil", runtime.openingLine], ["portrait", runtime.portraitUrl], ["moteur de voix", runtime.ttsProvider], ["identifiant de voix", runtime.ttsVoiceId]]
      .filter(([, value]) => !value?.trim()).map(([label]) => label);
    return result("blocked", [`Le jeu refuse l’appel : ${missing.length ? `il manque ${missing.join(", ")}` : "les validations du personnage ne sont pas toutes cochées"} (Réglages des personnages).`]);
  }

  try {
    const turn = buildLongTurnSimulation({ sheet, characterKey: key, question: QUESTION, ragCandidates: [] });
    const trace = await buildMaxSystemPrompt({
      userMessage: QUESTION,
      conversationHistory: [{ role: "user", content: "x".repeat(LONG_TURN_HISTORY_CHARS), timestamp: 0 }],
      conversationMemory: turn.conversationMemory,
      experienceFrame: turn.experienceFrame,
      relationshipDirective: turn.relationshipDirective,
      sheetCompression: sheetCompressionFor(compression, key),
      referenceLines: examples[key],
      locale: DEFAULT_LOCALE,
    }, context.displayName, context, variant);
    const requestChars = trace.finalSystemPrompt.length + PROXY_LIMIT_APPENDED_MARGIN_CHARS + LONG_TURN_HISTORY_CHARS + QUESTION.length;
    if (requestChars > PROXY_LLM_MAX_MESSAGE_CHARS) {
      return result("blocked", ["Demande trop longue pour le serveur : chaque réponse serait refusée. Raccourcir la fiche, ou choisir une taille de fiche plus courte dans Réglages en jeu."], requestChars);
    }
    const notes = (trace.budget?.warnings ?? []).filter((warning) => SHEET_WARNINGS.has(warning.code)).map((warning) => warning.message);
    if (requestChars > PROXY_LLM_MAX_MESSAGE_CHARS * NEAR_LIMIT_SHARE) {
      notes.push("La demande approche de la taille acceptée par le serveur. Le personnage répond, mais il reste peu de marge pour allonger sa fiche.");
    }
    return result(notes.length ? "watch" : "ok", notes, requestChars);
  } catch (error) {
    return result("blocked", [messageOf(error)]);
  }
}

/** Checks these characters, or all the playable ones. Never throws: what could not be checked is said. */
export async function checkCharacterSheets(keys?: readonly PlayableKey[]): Promise<SheetCheck[]> {
  const entries = PLAYABLE.filter((entry) => !keys || keys.includes(entry.key));
  clearCharacterPromptCache();
  try {
    // The loaders below fall back silently on the copy of this browser: the players' settings must be readable.
    const { error } = await supabase.from("admin_settings").select("key").limit(1);
    if (error) throw error;
    const [compression, gameplay, lines] = await Promise.all([loadSheetCompressionSettings(), loadGameplaySettingsFromDB(), loadReferenceLinesSettings()]);
    // As the call does: lines that cannot be read leave the usual prompt.
    const examples = lines.enabled ? await loadReferenceBlocks().catch((): ReferenceBlocks => ({})) : {};
    const checks = await Promise.all(entries.map((entry) => checkOne(entry.key, entry.displayName, examples, compression, gameplay.MAX_PROMPT_VARIANT)));
    return checks.filter((check): check is SheetCheck => check !== null);
  } catch (error) {
    return entries.map((entry) => ({
      key: entry.key, name: entry.displayName, status: "unknown", notes: [`Contrôle impossible : ${messageOf(error)}`],
      requestChars: null, maxChars: PROXY_LLM_MAX_MESSAGE_CHARS,
    }));
  }
}

/** One sentence per verdict, the same in both admins. */
export const SHEET_CHECK_VERDICT: Record<SheetCheckStatus, string> = {
  ok: "peut répondre",
  watch: "peut répondre, à surveiller",
  blocked: "ne peut pas répondre",
  unknown: "non vérifié",
};
