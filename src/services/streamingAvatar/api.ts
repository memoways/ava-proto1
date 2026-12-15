import { authenticatedFunctionFetch } from "@/services/gameAuth";
import type { NormalizedTavusFace } from "../../../supabase/functions/_shared/streamingAvatarRequest";
import type {
  AnamAvatarSettings,
  HeyGenAvatarSettings,
  LemonSliceAvatarSettings,
  NuanceAvatarSettings,
  StreamingAvatarProviderId,
  TavusAvatarSettings,
} from "./types";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const ENDPOINT = `${SUPABASE_URL}/functions/v1/streaming-avatar-session`;

export type AvatarSessionStartResponse =
  | {
      provider: "heygen";
      externalSessionId: string;
      sessionToken: string;
    }
  | {
      provider: "tavus";
      externalSessionId: string;
      conversationUrl: string;
      meetingToken: string;
    }
  | {
      provider: "anam";
      /** Ava-side binding id: Anam returns no session id with the token. */
      externalSessionId: string;
      sessionToken: string;
    }
  | {
      provider: "lemonslice";
      externalSessionId: string;
      /** Private Daily room; the meeting token is receive-only (`canSend: false`). */
      roomUrl: string;
      meetingToken: string;
      /** Capability URL for the audio bridge: never logged, never in diagnostics. */
      websocketAddress: string;
      audioSampleRate: number;
    }
  | {
      provider: "nuance";
      externalSessionId: string;
      /** Single-use session token (`st_…`). The API key never reaches the browser. */
      sessionToken: string;
    };

export async function startAvatarSession(input: {
  provider: StreamingAvatarProviderId;
  sessionId: string;
  heygen?: HeyGenAvatarSettings;
  tavus?: TavusAvatarSettings;
  anam?: AnamAvatarSettings;
  lemonslice?: LemonSliceAvatarSettings;
  nuance?: NuanceAvatarSettings;
  signal?: AbortSignal;
}): Promise<AvatarSessionStartResponse> {
  const response = await authenticatedFunctionFetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "start",
      provider: input.provider,
      sessionId: input.sessionId,
      config: input[input.provider],
    }),
    signal: input.signal,
  });
  if (!response.ok) throw new Error(await readAvatarError(response));
  return response.json() as Promise<AvatarSessionStartResponse>;
}

export async function endAvatarSession(input: {
  provider: StreamingAvatarProviderId;
  sessionId: string;
  externalSessionId: string;
  sessionToken?: string;
}): Promise<void> {
  const response = await authenticatedFunctionFetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "end", ...input }),
    keepalive: true,
  });
  if (!response.ok && response.status !== 404 && response.status !== 409) {
    throw new Error(await readAvatarError(response));
  }
}

export type LemonSliceControlInput =
  | { event: "action"; value: "listen" }
  | { event: "reset-idle-timeout" }
  | { event: "update-agent-prompt" | "update-idle-prompt"; value: string };

/** In-session LemonSlice `/control` event, relayed by the Edge Function (API key server side). */
export async function controlLemonSliceSession(input: {
  sessionId: string;
  externalSessionId: string;
  lemonslice: LemonSliceAvatarSettings;
  control: LemonSliceControlInput;
}): Promise<void> {
  const response = await authenticatedFunctionFetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "control",
      provider: "lemonslice",
      sessionId: input.sessionId,
      externalSessionId: input.externalSessionId,
      config: input.lemonslice,
      event: input.control.event,
      value: "value" in input.control ? input.control.value : undefined,
    }),
  });
  if (!response.ok) throw new Error(await readAvatarError(response));
}

export interface TavusConfigurationCheck {
  ok: boolean;
  conversationStatus: string;
  properties: Record<string, unknown>;
  policy: string | null;
  /** PAL `layers.tts`, read only (D3: Ava never writes the PAL). */
  palVoice: Record<string, unknown>;
}

/** Admin only: Tavus `test_mode` conversation (no room, the PAL never joins). */
export async function checkTavusConfiguration(
  tavus: TavusAvatarSettings,
): Promise<TavusConfigurationCheck> {
  const response = await authenticatedFunctionFetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "check",
      provider: "tavus",
      config: tavus,
    }),
  });
  if (!response.ok) throw new Error(await readAvatarError(response));
  return response.json() as Promise<TavusConfigurationCheck>;
}

/** Tavus Face as the admin reads it (status, training progress, Phoenix-4.5 tuning). */
export type TavusFace = NormalizedTavusFace;

export type TavusFaceTrainingSource =
  /** Video uploaded to the private `tavus-training-videos` bucket (path with or without the bucket prefix). */
  | { storagePath: string; videoUrl?: undefined }
  /** Backup: a public https link Tavus can download for at least 24 hours. */
  | { videoUrl: string; storagePath?: undefined };

/**
 * Admin only: starts the training of a Phoenix-4.5 Face from a video (`POST /v2/faces`).
 * Real cost and quota on the Tavus account: only call it on an explicit admin action.
 */
export async function trainTavusFace(
  input: { faceName: string } & TavusFaceTrainingSource,
): Promise<TavusFace> {
  const response = await authenticatedFunctionFetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "train-face",
      provider: "tavus",
      faceName: input.faceName,
      storagePath: input.storagePath,
      videoUrl: input.videoUrl,
    }),
  });
  if (!response.ok) throw new Error(await readAvatarError(response));
  return readTavusFace(response);
}

/** Admin only: current status of a Face (`GET /v2/faces/{face_id}`), read-only. */
export async function getTavusFaceStatus(faceId: string): Promise<TavusFace> {
  const response = await authenticatedFunctionFetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "face-status", provider: "tavus", faceId }),
  });
  if (!response.ok) throw new Error(await readAvatarError(response));
  return readTavusFace(response);
}

/**
 * Admin only: the custom Faces of the Tavus account (never the stock ones) with their status,
 * read-only, through the `tavus-catalog` probe, which applies the filter.
 */
export async function listTavusFaces(): Promise<TavusFace[]> {
  const response = await authenticatedFunctionFetch(`${ENDPOINT}?probe=tavus-catalog`, {
    method: "GET",
  });
  if (!response.ok) throw new Error(await readAvatarError(response));
  const body = (await response.json().catch(() => null)) as
    | { faceStatuses?: unknown; error?: unknown }
    | null;
  if (typeof body?.error === "string") throw new Error(body.error);
  return Array.isArray(body?.faceStatuses)
    ? (body.faceStatuses as TavusFace[]).filter((face) => Boolean(face?.faceId))
    : [];
}

async function readTavusFace(response: Response): Promise<TavusFace> {
  const body = (await response.json().catch(() => null)) as { face?: TavusFace } | null;
  if (!body?.face?.faceId) throw new Error("Tavus returned no Face");
  return body.face;
}

export interface AnamConfigurationCheck {
  ok: boolean;
  /** Whitelisted personaConfig and sessionOptions actually accepted by Anam (no token). */
  personaConfig: Record<string, unknown>;
  sessionOptions: Record<string, unknown>;
}

/** Admin only: Anam issues a session token for these settings; the token is discarded. */
export async function checkAnamConfiguration(
  anam: AnamAvatarSettings,
): Promise<AnamConfigurationCheck> {
  const response = await authenticatedFunctionFetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "check", provider: "anam", config: anam }),
  });
  if (!response.ok) throw new Error(await readAvatarError(response));
  return response.json() as Promise<AnamConfigurationCheck>;
}

export async function getAvatarProviderStatus(): Promise<Record<StreamingAvatarProviderId, boolean>> {
  const response = await authenticatedFunctionFetch(ENDPOINT, {
    method: "GET",
    headers: { "Cache-Control": "no-store" },
  });
  if (!response.ok) throw new Error(await readAvatarError(response));
  const body = (await response.json()) as {
    configured?: Partial<Record<StreamingAvatarProviderId, boolean>>;
  };
  return {
    heygen: body.configured?.heygen === true,
    tavus: body.configured?.tavus === true,
    anam: body.configured?.anam === true,
    lemonslice: body.configured?.lemonslice === true,
    nuance: body.configured?.nuance === true,
  };
}

async function readAvatarError(response: Response): Promise<string> {
  const text = await response.text();
  try {
    const body = JSON.parse(text) as { error?: string; message?: string };
    return body.error || body.message || `Avatar provider error (${response.status})`;
  } catch {
    return text || `Avatar provider error (${response.status})`;
  }
}
