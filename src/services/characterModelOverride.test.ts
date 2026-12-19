import { describe, expect, it } from "vitest";
import { BENCH_CANDIDATES } from "./llmLatencyBench";
import { parseArm, rewriteCharacterBody } from "../../scripts/eval-judge/characterModelOverride";

const find = (id: string) => BENCH_CANDIDATES.find((candidate) => candidate.id === id)!;
const system = `# IDENTITÉ ACTIVE\n${"x".repeat(20_000)}`;
const body = { model: "openai/gpt-5.6-luna", messages: [{ role: "system", content: system }], max_tokens: 700, temperature: 1.4, top_p: 0.9, provider: { sort: "latency" } };

describe("characterModelOverride", () => {
  it("changes the character's model and never sends the live sampling settings", () => {
    const sent = rewriteCharacterBody(body, body.model, find("mistral-5-flash"))!;
    expect(sent).toMatchObject({ model: "mistralai/mistral-5-flash", reasoning_effort: "low", max_tokens: 700 });
    for (const key of ["temperature", "top_p", "frequency_penalty", "presence_penalty", "provider"]) expect(sent).not.toHaveProperty(key);
  });

  it("sends only the settings of the arm", () => {
    const arm = parseArm("deepseek-41-flash@temperature=0.7,presence_penalty=0.3");
    const sent = rewriteCharacterBody(body, body.model, arm.candidate, arm.sampling)!;
    expect(sent).toMatchObject({ model: "deepseek/deepseek-v4.1-flash-1214", temperature: 0.7, presence_penalty: 0.3 });
    expect(sent).not.toHaveProperty("top_p");
  });

  it("leaves the other calls of the turn alone, the Game Master on the same model included", () => {
    expect(rewriteCharacterBody({ ...body, model: "anthropic/claude-sonnet-5.5" }, body.model, find("haiku-55"))).toBeNull();
    expect(rewriteCharacterBody({ ...body, messages: [{ role: "system", content: "court" }] }, body.model, find("haiku-55"))).toBeNull();
    expect(rewriteCharacterBody({ ...body, messages: [{ role: "system", content: "x".repeat(20_000) }] }, body.model, find("haiku-55"))).toBeNull();
  });

  it("reads an arm, and refuses a setting it does not know", () => {
    expect(parseArm("haiku-55@effort=default").candidate).not.toHaveProperty("reasoningEffort");
    expect(find("haiku-55").reasoningEffort).toBe("none");
    expect(parseArm("deepseek-41-flash@host=fireworks|together").candidate.provider).toEqual({ only: ["fireworks", "together"] });
    expect(() => parseArm("haiku-55@temprature=1")).toThrow();
    expect(() => parseArm("inconnu")).toThrow();
  });
});
