/**
 * Model comparison, lots 2 and 3 — plays the character with another model, in memory only.
 *
 * The live chain builds its request as usual; only the character's own request to `proxy-llm`
 * is rewritten on its way out (model, reasoning effort, provider preference). The live
 * temperature, `top_p` and penalties are always removed: 1.4 is ignored by Luna and must never
 * reach a model that would obey it. An arm may add its own sampling settings instead.
 * No setting is read or written here.
 */
import { BENCH_CANDIDATES, type BenchCandidate } from "@/services/llmLatencyBench";

const SAMPLING = ["temperature", "top_p", "frequency_penalty", "presence_penalty"] as const;
export type ArmSampling = Partial<Record<typeof SAMPLING[number], number>>;
/** A candidate and the settings it plays with: « deepseek-41-flash@temperature=0.7,presence_penalty=0.3 ». */
export interface TextChange { from: string; to: string; /** Absent from some turns (a requested account has its own wording). */ optional?: boolean }
/** Speech instructions tried in memory: variant → character → passages replaced in the prompt (lot 4). */
export type TextVariants = Record<string, Record<"max" | "emma", TextChange[]>>;
export interface CharacterArm { id: string; candidate: BenchCandidate; sampling: ArmSampling; texts?: TextVariants[string] }
export interface CharacterCall { raw: string | null; finishReason: string; ms: number; provider: string | null; costUsd: number }
export interface OverrideTally { calls: number; rewritten: number; costUsd: number; /** Upstream stop reasons of the character's replies (« length »: cut by the token limit). */ finishReasons: Record<string, number>; reasoningTokens: number }

/** Shorter system prompts belong to other calls of the turn, never to the character. */
const MIN_CHARACTER_SYSTEM_CHARS = 10_000;
/** In every character prompt, its retry included, never in the Game Master's, which plays the same model and stays untouched. */
const CHARACTER_MARKER = "# IDENTITÉ ACTIVE";

type CharacterBody = Record<string, unknown> & { model?: string; messages?: Array<{ role: string; content: string }> };

/** Every passage must be found word for word, exactly once: a silent miss would compare today's text with itself. */
export function applyTextChanges(prompt: string, changes: TextChange[]): string {
  return changes.reduce((text, { from, to, optional }) => {
    const found = text.split(from).length - 1;
    if (found === 0 && optional) return text;
    if (found !== 1) throw new Error(`Passage trouvé ${found} fois : ${from.slice(0, 60)}`);
    return text.replace(from, () => to);
  }, prompt);
}

/** `effort=default` leaves the reasoning effort to the provider; `host=a|b` allows only these hosts. Throws on anything it does not know. */
export function parseArm(spec: string, variants: TextVariants = {}): CharacterArm {
  const [name, settings = ""] = spec.trim().split("@");
  const found = BENCH_CANDIDATES.find((candidate) => candidate.id === name && candidate.transport === "proxy");
  if (!found) throw new Error(`Candidat inconnu : ${name}`);
  let candidate = found;
  const sampling: ArmSampling = {};
  let texts: CharacterArm["texts"];
  for (const pair of settings.split(",").filter(Boolean)) {
    const [key, value] = pair.split("=");
    if (key === "effort" && value === "default") { const { reasoningEffort: _effort, ...rest } = candidate; candidate = rest; continue; }
    if (key === "host" && value) { candidate = { ...candidate, provider: { only: value.split("|") } }; continue; }
    if (key === "texts" && variants[value]) { texts = variants[value]; continue; }
    const known = SAMPLING.find((item) => item === key);
    if (!known || !value || !Number.isFinite(Number(value))) throw new Error(`Réglage illisible : ${pair}`);
    sampling[known] = Number(value);
  }
  return { id: spec.trim(), candidate, sampling, ...(texts ? { texts } : {}) };
}

/** The rewritten body, or null when the request is not the character's. */
export function rewriteCharacterBody(body: CharacterBody, liveModel: string, candidate: BenchCandidate, sampling: ArmSampling = {}, texts?: CharacterArm["texts"]): CharacterBody | null {
  const system = body.messages?.[0];
  if (body.model !== liveModel || system?.role !== "system" || system.content.length < MIN_CHARACTER_SYSTEM_CHARS
    || !system.content.includes(CHARACTER_MARKER)) return null;
  const changes = texts?.[system.content.includes("character_key=emma") ? "emma" : "max"];
  const { provider: _provider, reasoning_effort: _effort, disable_reasoning: _disabled, ...rest } = body;
  return {
    ...Object.fromEntries(Object.entries(rest).filter(([key]) => !(SAMPLING as readonly string[]).includes(key))),
    ...sampling,
    ...(changes ? { messages: [{ ...system, content: applyTextChanges(system.content, changes) }, ...body.messages!.slice(1)] } : {}),
    model: candidate.model, reasoning: false,
    ...(candidate.disableReasoning ? { disable_reasoning: true } : {}),
    ...(candidate.reasoningEffort ? { reasoning_effort: candidate.reasoningEffort } : {}),
    ...(candidate.provider ? { provider: candidate.provider } : {}),
  };
}

/** `played` may change between two turns: settings are then compared in alternation, inside one run. */
export function overrideCharacterModel(played: BenchCandidate | (() => CharacterArm), liveModel: string, onCall?: (call: CharacterCall) => void): OverrideTally {
  const tally: OverrideTally = { calls: 0, rewritten: 0, costUsd: 0, finishReasons: {}, reasoningTokens: 0 };
  const baseFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (!url.endsWith("/functions/v1/proxy-llm") || typeof init?.body !== "string") return baseFetch(input, init);
    const arm: Omit<CharacterArm, "id"> = typeof played === "function" ? played() : { candidate: played, sampling: {} };
    const rewritten = rewriteCharacterBody(JSON.parse(init.body) as CharacterBody, liveModel, arm.candidate, arm.sampling, arm.texts);
    const startedAt = performance.now();
    const response = await baseFetch(input, rewritten ? { ...init, body: JSON.stringify(rewritten) } : init);
    tally.calls += 1;
    if (rewritten) tally.rewritten += 1;
    // Batch answers only: the bench never streams.
    const data = response.ok ? await response.clone().json().catch(() => null) as {
      provider?: unknown; usage?: { cost?: unknown; completion_tokens_details?: { reasoning_tokens?: unknown } };
      choices?: Array<{ finish_reason?: unknown; message?: { content?: unknown } }>;
    } | null : null;
    const costUsd = typeof data?.usage?.cost === "number" ? data.usage.cost : 0;
    tally.costUsd += costUsd;
    if (rewritten) {
      const reason = response.ok ? String(data?.choices?.[0]?.finish_reason ?? "?") : `HTTP ${response.status}`;
      tally.finishReasons[reason] = (tally.finishReasons[reason] ?? 0) + 1;
      const reasoning = data?.usage?.completion_tokens_details?.reasoning_tokens;
      if (typeof reasoning === "number") tally.reasoningTokens += reasoning;
      const content = data?.choices?.[0]?.message?.content;
      onCall?.({ raw: typeof content === "string" ? content : null, finishReason: reason, ms: Math.round(performance.now() - startedAt), provider: typeof data?.provider === "string" ? data.provider : null, costUsd });
    }
    return response;
  }) as typeof fetch;
  return tally;
}
