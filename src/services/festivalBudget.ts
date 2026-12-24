/**
 * « Festival » view: consumption, envelope and video guard of one environment (Soleure, lot 2).
 * Plan: docs/plan_soleure_budget_mesure.md. The server computes everything (`admin_festival_report`)
 * with the formula that also closes video; this module reads, saves the settings and formats.
 */
import { supabase } from "@/integrations/supabase/client";
import { saveEnvironmentSetting } from "./environmentContext";
import { SavedNotReread } from "./savedNotReread";

/** admin_settings key; without the `ava_` prefix only admins can read it. */
export const FESTIVAL_BUDGET_KEY = "festival_budget";

export interface FestivalSettings {
  /** `YYYY-MM-DD`, Zurich time. Empty: the last 7 days are shown and the envelope closes nothing. */
  startsOn: string | null;
  endsOn: string | null;
  envelopeUsd: number | null;
  /** Subscriptions charged to the festival. */
  fixedUsd: number;
  videoIncludedMinutes: number;
  videoUsdPerMinute: number;
  voiceIncludedCredits: number;
  voiceUsdPer1000Credits: number;
  transcriptionUsdPerMinute: number;
  /** Empty: no daily cap. */
  videoMinutesPerDay: number | null;
  stopVideoAtBudget: boolean;
  voiceEverywhere: boolean;
}

/** Same defaults as `private.festival_settings`. */
export const festivalDefaults: FestivalSettings = {
  startsOn: null,
  endsOn: null,
  envelopeUsd: null,
  fixedUsd: 0,
  videoIncludedMinutes: 0,
  videoUsdPerMinute: 0.35,
  voiceIncludedCredits: 0,
  voiceUsdPer1000Credits: 0.18,
  transcriptionUsdPerMinute: 0.0105,
  videoMinutesPerDay: null,
  stopVideoAtBudget: true,
  voiceEverywhere: false,
};

export interface FestivalUsage {
  videoConversations: number;
  voiceConversations: number;
  refusals: number;
  movedToVoice: number;
  videoMinutes: number;
  voiceCredits: number;
  llmUsd: number;
  transcriptionMinutes: number;
}

export interface FestivalDay extends FestivalUsage { day: string }

export interface FestivalTotals extends FestivalUsage {
  /** Video conversations counted by their duration, without a measured stream. */
  videoEstimated: number;
  /** Characters voiced by another provider than ElevenLabs: not in the cost. */
  otherVoiceCharacters: number;
  /** Model calls whose cost was not returned: not in the cost. */
  llmUnpriced: number;
}

export interface FestivalCost {
  fixedUsd: number;
  videoUsd: number;
  voiceUsd: number;
  llmUsd: number;
  transcriptionUsd: number;
  totalUsd: number;
}

export type VideoBlock = "voice_everywhere" | "video_daily_cap" | "budget_reached";

export interface FestivalReport {
  settings: FestivalSettings;
  today: string;
  from: string;
  to: string;
  days: FestivalDay[];
  totals: FestivalTotals;
  cost: FestivalCost;
  videoMinutesToday: number;
  videoBlock: VideoBlock | null;
}

export async function loadFestivalReport(environmentId: string): Promise<FestivalReport> {
  const { data, error } = await supabase.rpc("admin_festival_report" as never, { p_environment_id: environmentId } as never);
  if (error) throw new Error(error.message);
  const report = data as FestivalReport | null;
  if (!report?.settings || !report.totals || !report.cost || !Array.isArray(report.days)) throw new Error("réponse incomplète");
  return report;
}

/** Saves for the active environment, then rereads: what the server applies is what is returned. */
export async function saveFestivalSettings(environmentId: string, settings: FestivalSettings): Promise<FestivalReport> {
  await saveEnvironmentSetting(FESTIVAL_BUDGET_KEY, settings);
  const report = await loadFestivalReport(environmentId).catch(() => { throw new SavedNotReread(); });
  const keys = Object.keys(festivalDefaults) as Array<keyof FestivalSettings>;
  if (keys.some((key) => report.settings[key] !== settings[key])) {
    throw new SavedNotReread("Relecture différente : réglages non confirmés. Rechargez la page.");
  }
  return report;
}

/** First thing that prevents saving, in words for the admin. */
export function festivalSettingsProblem(settings: FestivalSettings): string | null {
  if (settings.startsOn && settings.endsOn && settings.endsOn < settings.startsOn) return "La fin est avant le début.";
  if (settings.endsOn && !settings.startsOn) return "Indique aussi le premier jour.";
  if (settings.envelopeUsd && !settings.startsOn) return "L'enveloppe a besoin d'un premier jour.";
  return null;
}

export type AlertLevel = 0 | 50 | 80 | 100;

/** Highest threshold reached by `spent`. */
export function alertLevel(spent: number, limit: number | null): AlertLevel {
  if (!limit || limit <= 0) return 0;
  const share = spent / limit;
  return share >= 1 ? 100 : share >= 0.8 ? 80 : share >= 0.5 ? 50 : 0;
}

const CSV_COLUMNS: Array<[string, (row: FestivalUsage) => number, number]> = [
  ["Conversations vidéo", (row) => row.videoConversations, 0],
  ["Conversations voix", (row) => row.voiceConversations, 0],
  ["Refus (complet)", (row) => row.refusals, 0],
  ["Vidéo passée en voix", (row) => row.movedToVoice, 0],
  ["Minutes vidéo", (row) => row.videoMinutes, 1],
  ["Crédits voix ElevenLabs", (row) => row.voiceCredits, 0],
  ["Coût du modèle ($)", (row) => row.llmUsd, 2],
  ["Minutes de transcription", (row) => row.transcriptionMinutes, 1],
];

/** Days, totals and cost lines, for a spreadsheet in French (semicolon, decimal comma). */
export function festivalCsv(report: FestivalReport): string {
  const number = (value: number, digits: number) => value.toFixed(digits).replace(".", ",");
  const line = (label: string, row: FestivalUsage) =>
    [label, ...CSV_COLUMNS.map(([, read, digits]) => number(read(row), digits))].join(";");
  const { cost } = report;
  return [
    ["Jour", ...CSV_COLUMNS.map(([label]) => label)].join(";"),
    ...report.days.map((day) => line(day.day, day)),
    line("Total", report.totals),
    "",
    "Coût estimé ($);Montant",
    `Abonnements;${number(cost.fixedUsd, 2)}`,
    `Vidéo au-delà de l'inclus;${number(cost.videoUsd, 2)}`,
    `Voix au-delà de l'inclus;${number(cost.voiceUsd, 2)}`,
    `Modèle;${number(cost.llmUsd, 2)}`,
    `Transcription;${number(cost.transcriptionUsd, 2)}`,
    `Total;${number(cost.totalUsd, 2)}`,
    `Enveloppe;${report.settings.envelopeUsd == null ? "" : number(report.settings.envelopeUsd, 2)}`,
  ].join("\r\n");
}
