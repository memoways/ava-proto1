import { describe, expect, it } from "vitest";
import { isRetiredModelError, summarizeLlmFailures } from "./llmFailureSummary";

const RETIRED = 'HTTP 404: {"error":"OpenRouter error: 404","details":"google/gemini-2.5-flash is no longer available"}';

describe("échecs de modèles lus dans llm_usage", () => {
  it("reconnaît un modèle retiré mais pas un délai ni un 429", () => {
    expect(isRetiredModelError(RETIRED)).toBe(true);
    expect(isRetiredModelError("LLM request google/gemini-2.5-flash timed out after 12000ms")).toBe(false);
    expect(isRetiredModelError('HTTP 429: {"error":"Rate limit exceeded"}')).toBe(false);
    expect(isRetiredModelError(null)).toBe(false);
  });

  it("groupe par usage et modèle, modèles retirés d'abord", () => {
    const summary = summarizeLlmFailures([
      { feature_key: "prd4_gm_post_turn", model: "google/gemini-2.5-flash", error_message: "timed out after 12000ms" },
      { feature_key: "prd4_gm_post_turn", model: "google/gemini-2.5-flash", error_message: RETIRED },
      { feature_key: "prd4_gm_post_turn", model: "google/gemini-2.5-flash", error_message: RETIRED },
      { feature_key: "prd4_overlay_video_selection", model: "google/gemini-2.5-flash", error_message: RETIRED },
    ]);
    expect(summary.retired).toBe(3);
    expect(summary.other).toBe(1);
    expect(summary.groups[0]).toMatchObject({ feature: "prd4_gm_post_turn", count: 2, retiredModel: true });
    expect(summary.groups.at(-1)).toMatchObject({ count: 1, retiredModel: false });
  });
});
