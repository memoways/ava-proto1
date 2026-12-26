/**
 * Model comparison, lots 2 and 3 — plays the character with another model, in memory only.
 *
 * The live chain builds its request as usual; only the character's own request to `proxy-llm`
 * is rewritten on its way out (model, reasoning effort, provider preference). The live
 * temperature, `top_p` and penalties are always removed: 1.4 is ignored by Luna and must never
 * reach a model that would obey it. An arm may add its own sampling settings instead.
 * An arm may also change the instructions of the Game Master (`gm=…`), never its model.
 * No setting is read or written here.
 */
import { BENCH_CANDIDATES, measureLlmStream, type BenchCandidate, type SpeechParser } from "@/services/llmLatencyBench";
import { PRIVATE_HEADER_REMINDER } from "@/services/responseIntentStream";
import { insertExamples, type ExamplesMode } from "@/agents/referenceLines";
import { GM_SETTINGS_BLOCK_HEADER } from "@/services/gameMasterPromptBuilder";
import { OPENNESS_LABELS } from "@/services/gmSettingsRegistry";

const SAMPLING = ["temperature", "top_p", "frequency_penalty", "presence_penalty"] as const;
export type ArmSampling = Partial<Record<typeof SAMPLING[number], number>>;
/** A candidate and the settings it plays with: « deepseek-41-flash@temperature=0.7,presence_penalty=0.3 ». */
export interface TextChange { from: string; to: string; /** Absent from some turns (a requested account has its own wording). */ optional?: boolean }
/** Speech instructions tried in memory: variant → character → passages replaced in the prompt (lot 4). */
export type TextVariants = Record<string, Record<"max" | "emma", TextChange[]>>;
/**
 * Private header trials (lot 5), against the live request and its final reminder: `none` removes the reminder (before
 * the fix); `history` also gives the character its past replies with their private header, as the model wrote them.
 */
export type HeaderTrial = "history" | "none";
const FASTER_OPENING: TextChange = { from: OPENNESS_LABELS.balanced, to: OPENNESS_LABELS.fast };
/**
 * A less restrained Game Master (26 Dec 2026). `fast`: exactly what the setting « Ouverture du personnage : rapide » sends.
 * `fast-nosteps`: the same, without the principle « révéler par petites marches » of the project context.
 */
export const GM_TRIALS = {
  fast: [FASTER_OPENING],
  "fast-nosteps": [FASTER_OPENING, { from: " révéler par petites marches, un mystère à la fois ;", to: "" }],
} satisfies Record<string, TextChange[]>;
/** Stands for the header of a past reply that had none. */
const NEUTRAL_HEADER = '{"goal":"Répondre à ce qui est demandé","points":[]}';
export interface CharacterArm { id: string; candidate: BenchCandidate; sampling: ArmSampling; texts?: TextVariants[string]; examples?: ExamplesMode; /** Section shown at this turn (reference lines, lot 3). */ examplesBlock?: string | null; /** Passages replaced in the Game Master's prompt. */ gm?: TextChange[]; header?: HeaderTrial; /** Delivered reply → the header it came with. */ headers?: Map<string, string> }
export interface CharacterCall { raw: string | null; finishReason: string; ms: number; /** First phrase ready for the voice; the whole reply when the private header is missing. */ firstMs?: number | null; provider: string | null; costUsd: number }
export interface OverrideTally { calls: number; /** Game Master requests whose instructions were changed, then sent. */ gmSent: number; /** Character requests rewritten and sent, answered or not. */ sent: number; rewritten: number; costUsd: number; /** Upstream stop reasons of the character's replies (« length »: cut by the token limit). */ finishReasons: Record<string, number>; reasoningTokens: number }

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
  let header: HeaderTrial | undefined;
  let examples: ExamplesMode | undefined;
  let gm: TextChange[] | undefined;
  for (const pair of settings.split(",").filter(Boolean)) {
    const [key, value] = pair.split("=");
    if (key === "effort" && value === "default") { const { reasoningEffort: _effort, ...rest } = candidate; candidate = rest; continue; }
    if (key === "host" && value) { candidate = { ...candidate, provider: { only: value.split("|") } }; continue; }
    if (key === "texts" && variants[value]) { texts = variants[value]; continue; }
    if (key === "header" && (value === "history" || value === "none")) { header = value; continue; }
    if (key === "examples" && (value === "fixed" || value === "chosen")) { examples = value; continue; }
    if (key === "gm" && Object.hasOwn(GM_TRIALS, value ?? "")) { gm = GM_TRIALS[value as keyof typeof GM_TRIALS]; continue; }
    const known = SAMPLING.find((item) => item === key);
    if (!known || !value || !Number.isFinite(Number(value))) throw new Error(`Réglage illisible : ${pair}`);
    sampling[known] = Number(value);
  }
  return { id: spec.trim(), candidate, sampling, ...(texts ? { texts } : {}), ...(examples ? { examples } : {}), ...(gm ? { gm } : {}), ...(header ? { header, headers: new Map() } : {}) };
}

/** The messages of a header trial; the rest of the request is untouched. */
export function applyHeaderTrial(messages: NonNullable<CharacterBody["messages"]>, arm: Pick<CharacterArm, "header" | "headers">): NonNullable<CharacterBody["messages"]> {
  if (!arm.header) return messages;
  const bare = messages.filter((message) => message.content !== PRIVATE_HEADER_REMINDER);
  if (arm.header === "none") return bare;
  return bare.map((message) => (message.role === "assistant"
    ? { ...message, content: `${arm.headers?.get(message.content) ?? NEUTRAL_HEADER}\n<speech>\n${message.content}` } : message));
}

/** The rewritten body, or null when the request is not the character's. */
export function rewriteCharacterBody(body: CharacterBody, liveModel: string, candidate: BenchCandidate, sampling: ArmSampling = {}, texts?: CharacterArm["texts"], examplesBlock?: string | null): CharacterBody | null {
  const system = body.messages?.[0];
  if (body.model !== liveModel || system?.role !== "system" || system.content.length < MIN_CHARACTER_SYSTEM_CHARS
    || !system.content.includes(CHARACTER_MARKER)) return null;
  const changes = texts?.[system.content.includes("character_key=emma") ? "emma" : "max"];
  const changed = changes ? applyTextChanges(system.content, changes) : system.content;
  const content = examplesBlock ? insertExamples(changed, examplesBlock) : changed;
  const { provider: _provider, reasoning_effort: _effort, disable_reasoning: _disabled, ...rest } = body;
  return {
    ...Object.fromEntries(Object.entries(rest).filter(([key]) => !(SAMPLING as readonly string[]).includes(key))),
    ...sampling,
    ...(content !== system.content ? { messages: [{ ...system, content }, ...body.messages!.slice(1)] } : {}),
    model: candidate.model, reasoning: false,
    ...(candidate.disableReasoning ? { disable_reasoning: true } : {}),
    ...(candidate.reasoningEffort ? { reasoning_effort: candidate.reasoningEffort } : {}),
    ...(candidate.provider ? { provider: candidate.provider } : {}),
  };
}

/** The Game Master's request with other instructions, or null when it is not its request. Its model and settings stay. */
export function rewriteGameMasterBody(body: CharacterBody, changes: TextChange[]): CharacterBody | null {
  const system = body.messages?.[0];
  if (system?.role !== "system" || !system.content.includes(GM_SETTINGS_BLOCK_HEADER)) return null;
  return { ...body, messages: [{ ...system, content: applyTextChanges(system.content, changes) }, ...body.messages!.slice(1)] };
}

/** `played` may change between two turns: settings are then compared in alternation, inside one run. */
export function overrideCharacterModel(played: BenchCandidate | (() => CharacterArm), liveModel: string, onCall?: (call: CharacterCall) => void,
  /** Streams the character's request to time its first phrase, then hands the whole answer to the chain as a batch one. */
  createParser?: (onSegment: () => void) => SpeechParser): OverrideTally {
  const tally: OverrideTally = { calls: 0, gmSent: 0, sent: 0, rewritten: 0, costUsd: 0, finishReasons: {}, reasoningTokens: 0 };
  const baseFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (!url.endsWith("/functions/v1/proxy-llm") || typeof init?.body !== "string") return baseFetch(input, init);
    const arm: Omit<CharacterArm, "id"> = typeof played === "function" ? played() : { candidate: played, sampling: {} };
    const asked = JSON.parse(init.body) as CharacterBody;
    const rewritten = rewriteCharacterBody(asked, liveModel, arm.candidate, arm.sampling, arm.texts, arm.examplesBlock);
    if (rewritten?.messages) rewritten.messages = applyHeaderTrial(rewritten.messages, arm);
    if (rewritten) tally.sent += 1;
    const gmRewritten = !rewritten && arm.gm ? rewriteGameMasterBody(asked, arm.gm) : null;
    if (gmRewritten) tally.gmSent += 1;
    const startedAt = performance.now();
    let firstMs: number | null = null;
    let response = await baseFetch(input, rewritten ? { ...init, body: JSON.stringify(createParser ? { ...rewritten, stream: true } : rewritten) }
      : gmRewritten ? { ...init, body: JSON.stringify(gmRewritten) } : init);
    if (rewritten && createParser && response.ok && response.body) {
      let raw = "";
      let failure: unknown = null;
      const metrics = await measureLlmStream({
        body: response.body, startedAt, headersAt: performance.now(), now: () => performance.now(),
        createParser: (onSegment) => {
          const parser = createParser(onSegment);
          return {
            // The whole text is kept even when the game's reader refuses it, as the live chain does.
            push(chunk) { raw += chunk; if (failure) return; try { parser.push(chunk); } catch (error) { failure = error; } },
            finish(normal) { if (failure) throw failure; return parser.finish(normal); },
            get intent() { return parser.intent; },
          };
        },
      });
      if (metrics.error) throw new Error(metrics.error);
      firstMs = metrics.firstSentenceMs ?? metrics.totalMs;
      response = new Response(JSON.stringify({
        provider: metrics.provider, model: metrics.resolvedModel,
        choices: [{ finish_reason: metrics.finishReason, message: { role: "assistant", content: raw } }],
        usage: { prompt_tokens: metrics.usage?.promptTokens, completion_tokens: metrics.usage?.completionTokens, cost: metrics.usage?.costUsd ?? undefined,
          completion_tokens_details: { reasoning_tokens: metrics.usage?.reasoningTokens ?? undefined } },
      }), { status: 200, headers: { "Content-Type": "application/json" } });
    }
    tally.calls += 1;
    if (rewritten) tally.rewritten += 1;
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
      onCall?.({ raw: typeof content === "string" ? content : null, finishReason: reason, ms: Math.round(performance.now() - startedAt), firstMs, provider: typeof data?.provider === "string" ? data.provider : null, costUsd });
    }
    return response;
  }) as typeof fetch;
  return tally;
}
