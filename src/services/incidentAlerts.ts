/**
 * Telegram alerts when a service is down (festival, lot 1). Plan: docs/plan_alertes_festival.md.
 * The server detects and sends (`private.incident_alert_tick`, Edge Function `incident-alerts`);
 * this module reads the state, saves the thresholds and asks for a test message.
 */
import { supabase } from "@/integrations/supabase/client";
import { getCachedSession } from "./gameAuth";
import { saveEnvironmentSetting } from "./environmentContext";

/** admin_settings key; without the `ava_` prefix only admins can read it. */
export const INCIDENT_ALERTS_KEY = "incident_alerts";

export interface IncidentSettings {
  enabled: boolean;
  serviceErrors: number;
  serviceMinutes: number;
  mutedReplies: number;
  videoCalls: number;
  videoMinutes: number;
}

/** Same defaults and bounds as `private.incident_settings`. */
export const incidentDefaults: IncidentSettings = {
  enabled: false, serviceErrors: 3, serviceMinutes: 5, mutedReplies: 3, videoCalls: 2, videoMinutes: 10,
};
export type IncidentNumberKey = Exclude<keyof IncidentSettings, "enabled">;
export const INCIDENT_BOUNDS: Record<IncidentNumberKey, readonly [number, number]> = {
  serviceErrors: [1, 50], serviceMinutes: [1, 30], mutedReplies: [2, 10], videoCalls: [1, 20], videoMinutes: [1, 30],
};

export interface Incident {
  id: number;
  kind: "service" | "muted" | "video";
  subject: string;
  firstSeenAt: string;
  lastSeenAt: string;
  closedAt: string | null;
  outcome: "recovered" | "expired" | "disabled" | null;
  calls: number;
  sent: boolean;
}

export interface IncidentReport {
  settings: IncidentSettings;
  /** Last run of the server timer; null when it never ran. */
  lastTickAt: string | null;
  lastError: string | null;
  incidents: Incident[];
}

export async function loadIncidentReport(environmentId: string): Promise<IncidentReport> {
  const { data, error } = await supabase.rpc("admin_incident_alerts" as never, { p_environment_id: environmentId } as never);
  if (error) throw new Error(error.message);
  const report = data as IncidentReport | null;
  if (!report?.settings || !Array.isArray(report.incidents)) throw new Error("réponse incomplète");
  return report;
}

/** Saves for the active environment, then rereads: what the server applies is what is returned. */
export async function saveIncidentSettings(environmentId: string, settings: IncidentSettings): Promise<IncidentReport> {
  await saveEnvironmentSetting(INCIDENT_ALERTS_KEY, settings);
  const report = await loadIncidentReport(environmentId);
  if ((Object.keys(incidentDefaults) as Array<keyof IncidentSettings>).some((key) => report.settings[key] !== settings[key])) {
    throw new Error("Relecture différente : réglages non confirmés. Rechargez la page.");
  }
  return report;
}

export function clampIncidentNumber(key: IncidentNumberKey, value: number): number {
  const [min, max] = INCIDENT_BOUNDS[key];
  return Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value))) : incidentDefaults[key];
}

/** The timer runs every minute: three minutes of silence mean that nothing watches. */
export function timerIsRunning(lastTickAt: string | null, now = Date.now()): boolean {
  return lastTickAt !== null && now - Date.parse(lastTickAt) < 3 * 60_000;
}

const TEST_FAILURES: Record<string, string> = {
  not_configured: "Le bot Telegram n'est pas encore configuré dans Lovable.",
  unauthorized: "Telegram refuse le code du bot. Vérifiez TELEGRAM_BOT_TOKEN dans Lovable.",
  chat_not_found: "Telegram ne trouve pas la conversation. Écrivez d'abord au bot, puis vérifiez TELEGRAM_ALERT_CHAT_ID.",
  unreachable: "Telegram ne répond pas. Réessayez dans une minute.",
};

export async function sendTestAlert(): Promise<void> {
  const token = (await getCachedSession())?.access_token;
  if (!token) throw new Error("Connectez-vous en administrateur.");
  const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/incident-alerts`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ action: "test" }),
  }).catch(() => {
    throw new Error("La fonction d'alerte ne répond pas : elle n'est pas encore en ligne, ou le réseau est coupé.");
  });
  const result = await response.json().catch(() => null) as { ok?: boolean; reason?: string } | null;
  if (response.ok && result?.ok === true) return;
  throw new Error(TEST_FAILURES[result?.reason ?? ""] ?? `Message non envoyé (${response.status}).`);
}
