/**
 * Lot extraits (validation sandbox): replays the extract selector on a labelled corpus against the real
 * `video_triggers` rows, with the extract switch forced ON in memory only (no admin_settings write, production
 * refused). Reports selection rate, refusal reasons, latency and agreement with the expected extracts.
 * A case names the souvenirs sent for the reply (`memoryRefs`); their texts are read from the RAG index. Without
 * them no extract can open (lot 18).
 * Usage: npm run eval:extracts -- [--corpus docs/eval/extraits_selection_corpus.json] [--runs 2] [--out report.json] [--env sandbox-ulrich]
 *   [--only id1,id2] [--pause 2000]  (pause = ms between model calls: the proxy answered 429 to 76 calls in a row, 6 Dec 2026)
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fail, log, openEvalSession, readArgs } from "./session";

const args = readArgs(process.argv.slice(2));
const corpusFile = args.get("corpus") ?? "docs/eval/extraits_selection_corpus.json";
const runs = Math.max(1, Number(args.get("runs") ?? 2));
const pauseMs = Math.max(0, Number(args.get("pause") ?? 0));
const outFile = args.get("out");
type Case = { id: string; character: string; user: string; reply: string; expect: string[]; memoryRefs?: string[] };
const corpus = JSON.parse(readFileSync(corpusFile, "utf8")) as Case[];

const session = await openEvalSession(args.get("env") ?? "sandbox-ulrich");
const [{ getVideoTriggersCached }, ex, { extractDefaults, getLLMSettings }, { callLLMWithUsage }, { loadMemoryTexts }] = await Promise.all([
  import("@/services/videoTriggerService"),
  import("@/services/extractSelection"),
  import("@/services/settingsService"),
  import("@/services/openRouterLLM"),
  import("@/services/memoryTexts"),
]);
const videos = (await getVideoTriggersCached()) as import("@/services/extractSelection").ExtractVideo[];
const model = getLLMSettings().LLM_MODEL_GM;
const settings = { ...extractDefaults, ENABLED: true };
const texts = await loadMemoryTexts();
if (texts.status !== "ready") fail(`Souvenirs illisibles : ${texts.status}`);
log(`${videos.length} vidéos, modèle ${model}, ${corpus.length} cas × ${runs}`);

const percentile = (values: number[], p: number) => values.length ? [...values].sort((a, b) => a - b)[Math.min(values.length - 1, Math.floor(p * values.length))] : null;
const rows: Array<Record<string, unknown>> = [];
const only = args.get("only")?.split(",");
let lastRaw = "";
for (const item of corpus) {
  if (only && !only.includes(item.id)) continue;
  for (let run = 0; run < runs; run += 1) {
    const memories = ex.extractMemoriesInPlay((item.memoryRefs ?? []).map((ref) => ({ ref,
      text: (texts.byRef.get(ref) ?? []).map((part) => `${part.title}\n${part.body}`).join("\n") })), item.character);
    const memoryRefs = memories.map((memory) => memory.ref);
    const gate = ex.selectExtractCandidates(videos, { path: "unseen", character: item.character, shownVideoIds: [], settings, userTurn: 6, lastExtractTurn: null, memoryRefs, userMessage: item.user });
    if (!gate.ok) { rows.push({ id: item.id, run, status: gate.reason, picked: null, expect: item.expect, ok: item.expect.length === 0 }); continue; }
    if (pauseMs) await new Promise((resolve) => setTimeout(resolve, pauseMs));
    const selection = await ex.selectExtract({
      replyText: item.reply, userMessage: item.user, characterName: item.character, candidates: gate.candidates, memories,
      timeoutMs: ex.EXTRACT_SELECTION_TIMEOUT_MS,
    }, async (messages, options) => { const out = (await callLLMWithUsage(messages, {
      model, temperature: 0, max_tokens: ex.EXTRACT_SELECTOR_MAX_TOKENS, reasoning: false, disableReasoning: true,
      timeoutMs: options.timeoutMs, signal: options.signal, feature_key: "eval_extract_selection",
    })).content; lastRaw = out; return out; });
    const picked = selection.status === "selected" ? videos.find((v) => v.id === selection.videoId)?.title ?? selection.videoId : null;
    const linked = gate.candidates.map((v) => v.title);
    rows.push({ id: item.id, run, memoryRefs, linked, status: selection.status, picked, confidence: selection.status === "selected" ? selection.confidence : null,
      presentation: selection.status === "selected" ? selection.presentation : null,
      reason: selection.status === "selected" ? selection.reason : null,
      memoryTold: "memoryRef" in selection ? selection.memoryRef : null, detail: "detail" in selection ? selection.detail ?? null : null, raw: selection.status === "invalid" || selection.status === "weak_link" ? lastRaw.slice(0, 400) : undefined, latencyMs: Math.round(selection.latencyMs), expect: item.expect,
      // Some Notion titles are stored decomposed (NFD): compare composed.
      ok: item.expect.length ? picked !== null && item.expect.some((title) => title.normalize("NFC") === picked.normalize("NFC")) : picked === null });
  }
}
const withExpect = rows.filter((r) => (r.expect as string[]).length);
const withoutExpect = rows.filter((r) => !(r.expect as string[]).length);
const lat = rows.map((r) => r.latencyMs as number).filter((n) => Number.isFinite(n));
const byStatus: Record<string, number> = {};
for (const r of rows) byStatus[r.status as string] = (byStatus[r.status as string] ?? 0) + 1;
const summary = {
  model, cases: corpus.length, runs, byStatus,
  recallOnRelevant: withExpect.filter((r) => r.ok).length / Math.max(1, withExpect.length),
  falsePositiveRateOnIrrelevant: withoutExpect.filter((r) => !r.ok).length / Math.max(1, withoutExpect.length),
  latencyMs: { p50: percentile(lat, 0.5), p90: percentile(lat, 0.9), max: lat.length ? Math.max(...lat) : null },
};
process.stdout.write(`${JSON.stringify({ summary, rows }, null, 1)}\n`);
if (outFile) writeFileSync(outFile, JSON.stringify({ summary, rows }, null, 1));
log(`✓ ${rows.length} rejeux`);
await session.close();
