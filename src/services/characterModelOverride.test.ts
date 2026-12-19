import { describe, expect, it } from "vitest";
import { BENCH_CANDIDATES } from "./llmLatencyBench";
import { rewriteCharacterBody } from "../../scripts/eval-judge/characterModelOverride";

const find = (id: string) => BENCH_CANDIDATES.find((candidate) => candidate.id === id)!;
const body = { model: "openai/gpt-5.6-luna", messages: [{ role: "system", content: "x".repeat(20_000) }], max_tokens: 700, temperature: 1.4, top_p: 0.9, provider: { sort: "latency" } };

describe("characterModelOverride", () => {
  it("changes the character's model and never sends sampling settings", () => {
    const sent = rewriteCharacterBody(body, body.model, find("mistral-5-flash"))!;
    expect(sent).toMatchObject({ model: "mistralai/mistral-5-flash", reasoning_effort: "low", max_tokens: 700 });
    for (const key of ["temperature", "top_p", "frequency_penalty", "presence_penalty", "provider"]) expect(sent).not.toHaveProperty(key);
  });

  it("leaves the other calls of the turn alone", () => {
    expect(rewriteCharacterBody({ ...body, model: "anthropic/claude-sonnet-5.5" }, body.model, find("haiku-55"))).toBeNull();
    expect(rewriteCharacterBody({ ...body, messages: [{ role: "system", content: "court" }] }, body.model, find("haiku-55"))).toBeNull();
  });
});
