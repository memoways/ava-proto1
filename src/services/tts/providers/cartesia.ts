/**
 * Cartesia Sonic TTS provider — wraps `proxy-tts-cartesia`.
 * Emotion tags are sent in English only (our choice, `applyCartesiaGenerationConfig`
 * and the proxy): any other language sends speed/volume only. The language is the
 * session's (lot M2), else the Cartesia setting for a French session.
 */

import type { TTSProvider, TTSGenerateContext, TTSGenerateResult } from "@/services/tts/types";
import { getCartesiaSettings } from "@/services/tts/providerSettings";
import { applyCartesiaGenerationConfig } from "@/services/tts/performanceIntent";
import { debugLogger } from "@/services/debugLogger";
import { prepareTextForTTS } from "@/services/tts/textPrep";
import { getLocaleRuntime, serviceLanguageCode } from "@/services/locale";
import { createTimeoutSignal, withTimeout } from "@/services/asyncUtils";
import { authenticatedFunctionFetch } from "@/services/gameAuth";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;

export const cartesiaProvider: TTSProvider = {
  id: "cartesia",
  label: "Cartesia Sonic",
  description: "TTS Sonic 3.5 — volume/vitesse par tour ; émotion nommée seulement en anglais.",

  async generate(text: string, ctx?: TTSGenerateContext): Promise<TTSGenerateResult> {
    const s = getCartesiaSettings();
    const locale = getLocaleRuntime(ctx?.locale);
    const language = serviceLanguageCode(locale.code, locale.tts.languageCode, s.language);
    const preparedText = prepareTextForTTS(text, locale.code);
    const voiceId = ctx?.voiceId || s.voiceId;
    const generationConfig = applyCartesiaGenerationConfig(ctx?.performance, language);

    const body = {
      text: preparedText,
      voiceId,
      modelId: s.modelId,
      language,
      generationConfig,
    };

    ctx?.onAuditionRequest?.({ transport: 'rest', body });
    const startTime = Date.now();
    const tRequest = performance.now();
    const debugId = debugLogger.logFetch("tts", `TTS-CA "${preparedText.slice(0, 60)}…"`, `${SUPABASE_URL}/functions/v1/proxy-tts-cartesia`, body);
    const timeout = createTimeoutSignal((ctx?.timeoutMs ?? 12000), ctx?.signal);

    let response: Response;
    try {
      response = await authenticatedFunctionFetch(`${SUPABASE_URL}/functions/v1/proxy-tts-cartesia`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: timeout.signal,
      });
    } catch (err) {
      if (err instanceof TypeError && /failed to fetch/i.test(err.message)) {
        throw new Error(
          "proxy-tts-cartesia injoignable (Failed to fetch). Fonction pas encore déployée sur Lovable, ou réseau.",
        );
      }
      throw err;
    } finally {
      timeout.cancel();
    }
    const tFirstByte = performance.now();

    if (!response.ok) {
      const err = await response.text();
      debugLogger.logResponse(debugId, "tts", "TTS-CA", response.status, startTime, err);
      const error = new Error(`Cartesia TTS error: ${response.status} - ${err}`);
      (error as Error & { statusCode?: number }).statusCode = response.status;
      throw error;
    }

    const blob = await withTimeout("tts_cartesia_blob", response.blob(), (ctx?.timeoutMs ?? 12000));
    const tEnd = performance.now();
    debugLogger.logResponse(debugId, "tts", `TTS-CA (${(blob.size / 1024).toFixed(0)}KB)`, response.status, startTime);

    return {
      blob,
      meta: {
        provider: "cartesia",
        model: s.modelId,
        statusCode: response.status,
        firstByteMs: Math.round(tFirstByte - tRequest),
        totalMs: Math.round(tEnd - tRequest),
      },
    };
  },
};
