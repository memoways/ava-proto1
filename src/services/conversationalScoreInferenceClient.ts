/**
 * Binds the pure score inference to proxy-llm (OpenRouter structured output)
 * and its editorial prompt (admin_settings / localStorage override, default in
 * settingsService.ts).
 */
import { callLLM } from "./openRouterLLM";
import {
  DEFAULT_QUESTIONNAIRE_SCORE_FALLBACK_MODEL,
  DEFAULT_QUESTIONNAIRE_SCORE_MODEL,
  getQuestionnaireScoreSettings,
  loadQuestionnaireScoreSettingsFromDB,
} from "./settingsService";
import { withTimeout } from "./asyncUtils";
import { requestScoreInference, SCORE_RESPONSE_FORMAT, type ScoreInferenceRequest } from "./conversationalScoreInference";
import type { ScoreInference } from "./conversationalQuestionnaireFlow";
import { recordVoiceError } from "./voiceTelemetry";
import { getSessionLocale } from "./locale/runtime";

/** `error_type` prefix read by Admin › Alertes to count failures of the proposed note. */
export const QUESTIONNAIRE_SCORE_ERROR_PREFIX = "questionnaire_score_";

export async function requestQuestionnaireScore(
  input: ScoreInferenceRequest,
  sessionId: string | null,
  signal?: AbortSignal,
): Promise<ScoreInference | null> {
  const request: ScoreInferenceRequest = { ...input, locale: input.locale ?? getSessionLocale() };
  const settings = await withTimeout("questionnaire score settings", loadQuestionnaireScoreSettingsFromDB(), 1500).catch(() => getQuestionnaireScoreSettings());
  if (signal?.aborted) return null;
  return requestScoreInference(request, {
    prompt: settings.prompt,
    timeoutMs: settings.timeoutMs,
    model: settings.model || DEFAULT_QUESTIONNAIRE_SCORE_MODEL,
    fallbackModel: settings.fallbackModel || DEFAULT_QUESTIONNAIRE_SCORE_FALLBACK_MODEL,
    signal,
    // Never silent: a retired model once removed the proposed note for days without a trace.
    onFailure: (failure) => recordVoiceError({
      session_id: sessionId,
      component: "llm",
      provider: "openrouter",
      error_type: `${QUESTIONNAIRE_SCORE_ERROR_PREFIX}${failure.kind}`,
      error_message: `${failure.attempt} ${failure.model ?? "default"}: ${failure.message}`,
      recoverable: true,
      fallback_used: failure.willRetry ? "fallback_model" : null,
      metadata: { attempt: failure.attempt, model: failure.model, will_retry: failure.willRetry },
    }),
    llm: (messages, options) =>
      callLLM(messages, {
        model: options.model,
        timeoutMs: options.timeoutMs,
        signal: options.signal,
        temperature: 0,
        max_tokens: 60,
        reasoning: false,
        disableReasoning: true,
        response_format: SCORE_RESPONSE_FORMAT,
        feature_key: "questionnaire_score",
        session_id: sessionId,
      }),
  });
}
