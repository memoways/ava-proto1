/** Readings of the Cockpit that no other page already shares. Read only. */
import { loadActiveTestModes, type TestMode } from "@/components/admin/testModes/testModes";
import { loadFeedbackBoard } from "@/services/cinematicFeedbackBoard";
import { momentCards } from "@/services/cinematicFeedbackActions";
import { loadCharacterPublicationGaps } from "@/services/characterReadiness";
import { AVA_CHARACTER_REGISTRY } from "@/services/characterRegistry";
import { stableStringify } from "@/services/environmentComparison";
import { readEnvironmentComparison } from "@/services/environmentComparisonReader";
import type { EnvironmentId } from "@/services/environmentContext";
import { listCharacterRuntimeProfiles } from "@/services/experienceOrchestration";
import type { Incident } from "@/services/incidentAlerts";
import type { SessionCharacterInput } from "@/services/sessionCharacters";
import { supabase } from "@/integrations/supabase/client";

/**
 * The loaders of the settings fall back on this browser's copy when the database does not answer, which suits the
 * game. The Cockpit says what is true now: it asks the database itself, and says so when it cannot.
 */
export async function checkSettingsReadable(): Promise<true> {
  const { error } = await supabase.from("admin_settings" as never).select("key").limit(1);
  if (error) throw new Error(error.message);
  return true;
}

export async function loadTestModesNow(): Promise<TestMode[]> {
  await checkSettingsReadable();
  return loadActiveTestModes();
}

/** Same period as « Retours cinématiques » when it opens. */
export const FEEDBACK_DAYS = 30;

/** Cards of « Retours cinématiques » not handled yet, counted as that page does. */
export async function countFeedbackToHandle(): Promise<number> {
  const board = await loadFeedbackBoard({ sinceDays: FEEDBACK_DAYS });
  if (board.error) throw new Error(board.error);
  const cards = momentCards(board.rows, {
    sessions: board.sessions,
    titles: board.titles,
    videos: board.videos ?? [...board.titles].map(([id, title]) => ({ id, title, characters: null })),
    people: board.people ?? new Map(),
  });
  return cards.filter((card) => !card.handled).length;
}

/** Settings the player sees or hears differently from production; decided exceptions are left out, as in « Comparer ». */
export async function countGapsWithProduction(environmentId: EnvironmentId): Promise<number> {
  const { comparison } = await readEnvironmentComparison();
  return comparison.fields.filter(({ field, values }) => {
    const [here, prod] = [environmentId, "prod"].map((id) => values.find((entry) => entry.environmentId === id));
    return !field.exception && !field.prepared && here && prod && stableStringify(here.value) !== stableStringify(prod.value);
  }).length;
}

export interface CharacterState {
  key: string;
  name: string;
  portrait: string | null;
  active: boolean;
  /** Labels of what is missing; `null` = could not be checked. */
  missing: string[] | null;
}

export async function loadCharacterStates(): Promise<CharacterState[]> {
  const profiles = await listCharacterRuntimeProfiles();
  const gaps = await loadCharacterPublicationGaps(profiles);
  return AVA_CHARACTER_REGISTRY.entries.map(({ key, displayName, availability }) => {
    const profile = profiles.find((candidate) => candidate.character_key === key);
    return {
      key,
      name: displayName,
      portrait: profile?.portrait_url ?? null,
      active: availability === "active" && profile?.enabled === true,
      missing: profile ? gaps[key] ?? null : ["Profil dans cet environnement"],
    };
  });
}

export interface LatestSession extends SessionCharacterInput {
  id: string;
  name: string | null;
  started_at: string | null;
  ended_at: string | null;
  duration_seconds: number | null;
  game_over_reason: string | null;
  tester_label: string | null;
  test_invitation_id: string | null;
  environment_id: string;
}

export async function loadLatestSessions(environmentId: string, limit = 5): Promise<LatestSession[]> {
  const { data, error } = await supabase
    .from("sessions")
    .select("id, name, started_at, ended_at, duration_seconds, game_over_reason, tester_label, test_invitation_id, environment_id, conversation_log, personnage_appele, active_character")
    .eq("environment_id", environmentId)
    .order("started_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as LatestSession[];
}

const DAY_MS = 24 * 3_600_000;

/** Incidents of « Alertes » seen during the last 24 hours, or still open. */
export function incidentsOfTheDay(incidents: readonly Incident[], now = Date.now()): Incident[] {
  return incidents.filter((incident) => !incident.closedAt || now - Date.parse(incident.lastSeenAt) < DAY_MS);
}
