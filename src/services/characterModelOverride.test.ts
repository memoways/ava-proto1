import { describe, expect, it } from "vitest";
import { BENCH_CANDIDATES } from "./llmLatencyBench";
import { PRIVATE_HEADER_REMINDER } from "./responseIntentStream";
import { resolveDirectorSystemPrompt } from "@/agents/gameMasterPRD4";
import { DEFAULT_DIRECTOR_CONFIG } from "./experienceOrchestration";
import { OPENNESS_LABELS } from "./gmSettingsRegistry";
import { gameMasterRuntime } from "../../scripts/eval-judge/gameMasterTrial";
import { applyHeaderTrial, applyTextChanges, parseArm, rewriteCharacterBody } from "../../scripts/eval-judge/characterModelOverride";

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

  it("plays other instructions for the right character, in memory, and leaves the conversation as it was", () => {
    const variants = { essai: { max: [{ from: "ancien Max", to: "nouveau $& Max" }], emma: [{ from: "ancien Emma", to: "nouveau Emma" }] } };
    const arm = parseArm("luna-latency@texts=essai", variants);
    const asked = { role: "user", content: "ancien Emma" };
    const prompt = (key: string) => `${system} character_key=${key}; ancien Max, ancien Emma`;
    const sent = (key: string) => rewriteCharacterBody({ ...body, messages: [{ role: "system", content: prompt(key) }, asked] }, body.model, arm.candidate, arm.sampling, arm.texts)!.messages!;
    expect(sent("max")[0].content).toBe(prompt("max").replace("ancien Max", () => "nouveau $& Max"));
    expect(sent("emma")[0].content).toBe(prompt("emma").replace("ancien Emma", "nouveau Emma"));
    expect(sent("emma")[1]).toEqual(asked);
    expect(() => parseArm("luna-latency@texts=inconnu", variants)).toThrow();
  });

  it("replays the request without the header reminder, or with past headers put back", () => {
    const asked = { role: "user", content: "Et après ?" };
    const said = { role: "assistant", content: "On est montés." };
    const sent = [{ role: "system", content: system }, said, asked, { role: "system", content: PRIVATE_HEADER_REMINDER }];
    expect(applyHeaderTrial(sent, parseArm("luna-latency"))).toEqual(sent);
    expect(applyHeaderTrial(sent, parseArm("luna-latency@header=none"))).toEqual(sent.slice(0, 3));
    const arm = parseArm("luna-latency@header=history");
    arm.headers!.set(said.content, '{"goal":"g","points":[]}');
    expect(applyHeaderTrial(sent, arm)).toEqual([sent[0], { ...said, content: `{"goal":"g","points":[]}\n<speech>\n${said.content}` }, asked]);
    expect(() => parseArm("luna-latency@header=autre")).toThrow();
  });

  it("plays the published Game Master, as it is or less restrained", () => {
    const config = { ...DEFAULT_DIRECTOR_CONFIG, editor: { ...DEFAULT_DIRECTOR_CONFIG.editor, guardrails: { ...DEFAULT_DIRECTOR_CONFIG.editor.guardrails!, opennessPace: "balanced" as const } } };
    const published = { versionId: "v", versionNumber: 1, prompt: "Prompt publié", config };
    const sent = (trial: "published" | "fast" | "fast-nosteps") => {
      const runtime = gameMasterRuntime(published, trial);
      return resolveDirectorSystemPrompt(runtime.prompt, runtime.config);
    };
    expect(gameMasterRuntime(published, "published")).toBe(published);
    expect(sent("fast")).toBe(sent("published").replace(OPENNESS_LABELS.balanced, OPENNESS_LABELS.fast));
    expect(sent("fast")).not.toBe(sent("published"));
    expect(sent("fast-nosteps")).toBe(sent("fast").replace(" révéler par petites marches, un mystère à la fois ;", ""));
    expect(sent("fast-nosteps")).not.toBe(sent("fast"));
    expect(gameMasterRuntime(published, "fast-nosteps").config!.frame).toBe(config.frame);
    expect(() => gameMasterRuntime(gameMasterRuntime(published, "fast-nosteps"), "fast")).toThrow(/déjà/);
    expect(() => gameMasterRuntime({ ...published, config: { ...config, editor: { ...config.editor, projectContext: "" } } }, "fast-nosteps")).toThrow(/0 fois/);
    expect(() => gameMasterRuntime({ ...published, config: null }, "published")).toThrow();
    expect(parseArm("luna-latency@gm=fast").gm).toBe("fast");
    expect(parseArm("luna-latency")).not.toHaveProperty("gm");
    expect(() => parseArm("luna-latency@gm=autre")).toThrow();
  });

  it("stops when a passage is missing or ambiguous, unless it is marked optional", () => {
    expect(() => applyTextChanges("un texte", [{ from: "absent", to: "x" }])).toThrow(/0 fois/);
    expect(() => applyTextChanges("deux deux", [{ from: "deux", to: "x" }])).toThrow(/2 fois/);
    expect(applyTextChanges("un texte", [{ from: "absent", to: "x", optional: true }])).toBe("un texte");
  });
});
