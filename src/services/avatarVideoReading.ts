/**
 * Reads the `avatar_video_*` rows of one session (see `streamingAvatar/videoDiagnostics.ts`) into
 * plain French, for Admin › Sessions and the session export. A figure the provider does not give is
 * « non disponible », never zero.
 */
import type { VideoAggregate } from "./streamingAvatar/videoDiagnostics";

export const AVATAR_VIDEO_EVENTS = ["avatar_video_session", "avatar_video_line", "avatar_video_event"] as const;
export const UNAVAILABLE = "non disponible";

type Data = Record<string, unknown>;
export type VideoLineReading = Partial<VideoAggregate> & { line_index: number; turnIndex: number | null; status?: string; provider?: string };
export interface VideoEventReading { kind: string; atMs: number | null; turnIndex: number | null; data: Data }
export interface VideoSessionReading {
  provider: string | null;
  model: string | null;
  start: Data | null;
  end: Data | null;
  lines: VideoLineReading[];
  events: VideoEventReading[];
}

const record = (value: unknown): Data => (value && typeof value === "object" && !Array.isArray(value) ? value as Data : {});
const num = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) ? value : null);
const str = (value: unknown): string | null => (typeof value === "string" && value ? value : null);

export function readAvatarVideo(rows: ReadonlyArray<unknown>): VideoSessionReading | null {
  const reading: VideoSessionReading = { provider: null, model: null, start: null, end: null, lines: [], events: [] };
  for (const raw of rows) {
    const row = record(raw);
    const data = record(row.metadata_json);
    const turnIndex = num(row.turn_index);
    if (row.event_name === "avatar_video_session") {
      if (data.phase === "end") reading.end = data;
      else reading.start ??= data;
    } else if (row.event_name === "avatar_video_line") {
      reading.lines.push({ ...(data as Partial<VideoAggregate>), line_index: num(data.line_index) ?? reading.lines.length + 1, turnIndex, status: str(data.status) ?? undefined, provider: str(data.provider) ?? undefined });
    } else if (row.event_name === "avatar_video_event") {
      reading.events.push({ kind: str(data.kind) ?? "?", atMs: num(data.at_ms), turnIndex, data });
    } else continue;
    reading.provider = str(data.provider) ?? reading.provider;
    reading.model = str(data.model) ?? reading.model;
  }
  return reading.start || reading.end || reading.lines.length || reading.events.length ? reading : null;
}

const PROVIDERS: Record<string, string> = { anam: "Anam", tavus: "Tavus", heygen: "HeyGen", lemonslice: "LemonSlice", nuance: "Nuance" };
export const videoProviderLabel = (provider: string | null | undefined) => (provider ? PROVIDERS[provider] ?? provider : UNAVAILABLE);

const decimal = (value: number) => value.toLocaleString("fr-CH", { maximumFractionDigits: 2 });
const measure = (value: number | null | undefined, unit = "") => (value == null ? UNAVAILABLE : `${decimal(value)}${unit}`);

const size = (width: number | null | undefined, height: number | null | undefined) => (width == null || height == null ? null : `${width}×${height}`);

/** « 1280×720 stable » or the range seen. */
export function resolutionText(value: Partial<VideoAggregate>): string {
  const min = size(value.width_min, value.height_min);
  const max = size(value.width_max, value.height_max);
  if (!min || !max) return UNAVAILABLE;
  return min === max ? `${max} stable` : `variable, de ${min} à ${max}`;
}

function rows(value: Partial<VideoAggregate>): Array<[string, string]> {
  const spread = value.bitrate_kbps_min != null && value.bitrate_kbps_max != null ? ` (de ${value.bitrate_kbps_min} à ${value.bitrate_kbps_max})` : "";
  return [
    ["Résolution reçue", resolutionText(value)],
    ["Débit vidéo", value.bitrate_kbps_avg == null ? UNAVAILABLE : `${value.bitrate_kbps_avg} kbit/s en moyenne${spread}`],
    ["Images par seconde", value.fps_avg == null ? UNAVAILABLE : `${value.fps_avg} en moyenne, ${measure(value.fps_min)} au plus bas`],
    ["Images perdues", measure(value.frames_dropped)],
    ["Gels", value.freezes == null ? UNAVAILABLE : value.freezes === 0 ? "aucun" : `${value.freezes} (${measure(value.freeze_ms, " ms")})`],
    ["Paquets perdus", value.packet_loss_pct == null ? UNAVAILABLE : `${decimal(value.packet_loss_pct)} %`],
    ["Gigue", value.jitter_ms_avg == null ? UNAVAILABLE : `${value.jitter_ms_avg} ms en moyenne, ${measure(value.jitter_ms_max, " ms")} au plus`],
    ["Aller-retour réseau", value.rtt_ms_avg == null ? UNAVAILABLE : `${value.rtt_ms_avg} ms en moyenne, ${measure(value.rtt_ms_max, " ms")} au plus`],
    ["Codec", value.codec ?? UNAVAILABLE],
  ];
}

/** Whole session: the end row, else (call cut before it) what the line rows add up to. */
export function sessionAggregate(reading: VideoSessionReading): Partial<VideoAggregate> {
  if (reading.end) return reading.end as Partial<VideoAggregate>;
  const known = (key: keyof VideoAggregate) => reading.lines.map((line) => line[key]).filter((value): value is number => typeof value === "number");
  const min = (key: keyof VideoAggregate) => (known(key).length ? Math.min(...known(key)) : null);
  const max = (key: keyof VideoAggregate) => (known(key).length ? Math.max(...known(key)) : null);
  const sum = (key: keyof VideoAggregate) => (known(key).length ? known(key).reduce((a, b) => a + b, 0) : null);
  const mean = (key: keyof VideoAggregate) => (known(key).length ? Math.round(sum(key)! / known(key).length) : null);
  return {
    width_min: min("width_min"), width_max: max("width_max"), height_min: min("height_min"), height_max: max("height_max"),
    bitrate_kbps_avg: mean("bitrate_kbps_avg"), bitrate_kbps_min: min("bitrate_kbps_min"), bitrate_kbps_max: max("bitrate_kbps_max"),
    fps_avg: mean("fps_avg"), fps_min: min("fps_min"), frames_dropped: sum("frames_dropped"), freezes: sum("freezes"), freeze_ms: sum("freeze_ms"),
    packet_loss_pct: max("packet_loss_pct"), jitter_ms_avg: mean("jitter_ms_avg"), jitter_ms_max: max("jitter_ms_max"),
    rtt_ms_avg: mean("rtt_ms_avg"), rtt_ms_max: max("rtt_ms_max"),
    codec: reading.lines.map((line) => line.codec).find(Boolean) ?? null,
  };
}

const REQUESTED_LABELS: Record<string, string> = {
  video_quality: "qualité", region: "région", encoding: "encodage", lip_sync_mode: "synchro lèvres",
  green_screen: "fond vert", eu_policy: "politique UE",
};

export function sessionVideoRows(reading: VideoSessionReading): Array<[string, string]> {
  const requested = Object.entries(record(reading.start?.requested))
    .filter(([, value]) => value != null)
    .map(([key, value]) => `${REQUESTED_LABELS[key] ?? key} ${typeof value === "boolean" ? (value ? "oui" : "non") : value}`);
  const warmUp = record(reading.start?.warm_up);
  const warm = num(warmUp.warm_up_ms);
  const route = str(warmUp.local_candidate_type);
  const disconnections = reading.events.filter((event) => event.kind === "disconnect").length;
  return [
    ["Service", `${videoProviderLabel(reading.provider)}${reading.model ? ` · ${reading.model}` : ""}`],
    ["Réglages demandés", requested.length ? requested.join(" · ") : UNAVAILABLE],
    ["Préchauffage", warm == null ? UNAVAILABLE : `${warm} ms${warmUp.warm_up_complete === false ? " (borne atteinte)" : ""}`],
    ["Chemin réseau", !route ? UNAVAILABLE : `${route === "relay" ? "relais TURN" : "direct"}${str(warmUp.transport_protocol) ? ` ${String(warmUp.transport_protocol).toUpperCase()}` : ""}`],
    ...rows(sessionAggregate(reading)),
    ["Coupures", disconnections ? String(disconnections) : "aucune signalée"],
    ...(reading.end ? [] : [["Fin d'appel", "non enregistrée : chiffres tirés des répliques"] as [string, string]]),
    ...(num(reading.end?.events_dropped) ? [["Événements non gardés", String(reading.end!.events_dropped)] as [string, string]] : []),
  ];
}

export const lineVideoRows = (line: VideoLineReading): Array<[string, string]> => rows(line);

const LINE_STATUS: Record<string, string> = { failed: "échec", cancelled: "interrompue" };
const bitrate = (value: number | null | undefined) => (value == null ? UNAVAILABLE : `${value} kbit/s`);

export function lineSummary(line: VideoLineReading): string {
  const status = line.status ? LINE_STATUS[line.status] : undefined;
  return [
    `R${line.line_index}${line.turnIndex != null ? ` (tour ${line.turnIndex})` : ""}${status ? ` · ${status}` : ""}`,
    resolutionText(line),
    `débit ${bitrate(line.bitrate_kbps_avg)}`,
    `i/s ${measure(line.fps_avg)}`,
    `gels ${measure(line.freezes)}`,
    `aller-retour ${measure(line.rtt_ms_avg, " ms")}`,
  ].join(" · ");
}

const NETWORK_STATES: Record<string, string> = { good: "bonne", warning: "dégradée", bad: "mauvaise" };

export function eventText(event: VideoEventReading): string {
  const { data } = event;
  const detail = str(data.detail);
  const at = event.atMs == null ? "" : `${decimal(Math.round(event.atMs / 100) / 10)} s · `;
  const turn = event.turnIndex != null ? `tour ${event.turnIndex} · ` : "";
  const label = (() => {
    switch (event.kind) {
      case "resolution_change": return `résolution ${str(data.from) ?? "?"} → ${str(data.to) ?? "?"}`;
      case "freeze": return `gel de l'image (${measure(num(data.duration_ms), " ms")})`;
      case "server_warning": return `avertissement du service : ${detail ?? UNAVAILABLE}`;
      case "disconnect": return `coupure : ${str(data.reason) ?? "raison non disponible"}${detail ? ` (${detail})` : ""}`;
      case "network_state": return `qualité réseau ${NETWORK_STATES[str(data.to) ?? ""] ?? str(data.to) ?? "?"}`;
      case "playback_blocked": return "lecture bloquée par le navigateur";
      case "playback_failed": return `lecture impossible${detail ? ` (${detail})` : ""}`;
      case "cpu_high": return `processeur de l'appareil surchargé${detail ? ` (${detail})` : ""}`;
      default: return event.kind;
    }
  })();
  return `${at}${turn}${label}`;
}
