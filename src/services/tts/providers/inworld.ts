/**
 * Inworld TTS provider — wraps the `proxy-tts-inworld` edge function.
 * Settings live under admin_settings key `ava_tts_settings_inworld`.
 */

import type { TTSProvider, TTSGenerateContext, TTSGenerateResult } from "@/services/tts/types";
import { getInworldSettings } from "@/services/tts/providerSettings";
import { applyInworldPerformance, expressiveTemperature } from "@/services/tts/performanceIntent";
import { debugLogger } from "@/services/debugLogger";
import { prepareTextForTTS } from "@/services/tts/textPrep";
import { getLocaleRuntime, inworldLanguage } from "@/services/locale";
import { createTimeoutSignal, withTimeout } from "@/services/asyncUtils";
import { authenticatedFunctionFetch } from "@/services/gameAuth";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;

export const inworldProvider: TTSProvider = {
  id: "inworld",
  label: "Inworld TTS",
  description: "TTS Inworld (modèles inworld-tts-1 / -max). Voix expressive, latence faible.",

  async generate(text: string, ctx?: TTSGenerateContext): Promise<TTSGenerateResult> {
    const s = getInworldSettings();
    const locale = getLocaleRuntime(ctx?.locale);
    const preparedText = prepareTextForTTS(text, locale.code);
    const voiceId = ctx?.voiceId || s.voiceId;
    const actingPatch = applyInworldPerformance(
      { deliveryMode: s.deliveryMode, speakingRate: s.speakingRate },
      ctx?.performance,
    );

    const body = {
      text: preparedText,
      voiceId,
      modelId: s.modelId,
      deliveryMode: actingPatch.deliveryMode ?? s.deliveryMode,
      language: inworldLanguage(s.language, locale.code, locale.tts.languageCode),
      speakingRate: actingPatch.speakingRate ?? s.speakingRate,
      temperature: expressiveTemperature(s.temperature, ctx?.performance),
      stream: false,
      ...(actingPatch.instruction ? { instruction: actingPatch.instruction } : {}),
    };

    ctx?.onAuditionRequest?.({ transport: 'rest', body });
    const startTime = Date.now();
    const tRequest = performance.now();
    const debugId = debugLogger.logFetch("tts", `TTS-IW "${preparedText.slice(0, 60)}…"`, `${SUPABASE_URL}/functions/v1/proxy-tts-inworld`, body);
    const timeout = createTimeoutSignal((ctx?.timeoutMs ?? 12000), ctx?.signal);

    const response = await authenticatedFunctionFetch(`${SUPABASE_URL}/functions/v1/proxy-tts-inworld`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: timeout.signal,
    }).finally(timeout.cancel);
    const tFirstByte = performance.now();

    if (!response.ok) {
      const err = await response.text();
      debugLogger.logResponse(debugId, "tts", "TTS-IW", response.status, startTime, err);
      const error = new Error(`Inworld TTS error: ${response.status} - ${err}`);
      (error as Error & { statusCode?: number }).statusCode = response.status;
      throw error;
    }

    const blob = await withTimeout("tts_inworld_blob", response.blob(), (ctx?.timeoutMs ?? 12000));
    const tEnd = performance.now();
    debugLogger.logResponse(debugId, "tts", `TTS-IW (${(blob.size / 1024).toFixed(0)}KB)`, response.status, startTime);

    return {
      blob,
      meta: {
        provider: "inworld",
        model: s.modelId,
        statusCode: response.status,
        firstByteMs: Math.round(tFirstByte - tRequest),
        totalMs: Math.round(tEnd - tRequest),
      },
    };
  },
};
