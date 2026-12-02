/**
 * Replacement-model bench, lot 4 — synthesis of the RAG question corpus.
 *
 *   npm run eval:rag-corpus -- --dry-run
 *   agent-env <environment> -- npm run eval:rag-corpus -- [--candidates a,b] [--batches 2] [--max-cost-usd 0.1]
 *
 * Measure only. Reads the real user questions of `sessions` (read-only, admin
 * sandbox session), applies the function's own filter and grouping
 * (`rag-question-corpus/core.ts`), then sends the first batches of the
 * analysis stage and one final-selection merge to each candidate with the
 * exact prompts, schemas and structured-output options of the function.
 * Nothing is written: `rag_lab_question_corpus_cache` is never touched.
 * Needs `OPENROUTER_API_KEY` (run through agent-env). Participant questions are
 * sent to OpenRouter exactly as the function already does. Cost announced and capped.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fail, log, openEvalSession, readArgs } from "./session";
import {
  ANALYSIS_MAX_TOKENS,
  ANALYSIS_RESPONSE_SCHEMA,
  ANALYSIS_SYSTEM_PROMPT,
  analysisPayload,
  cleanCorpusQuestion,
  groupExactQuestions,
  MERGE_MAX_TOKENS,
  MERGE_RESPONSE_SCHEMA,
  mergePayload,
  mergeSystemPrompt,
  parseJsonObject,
  questionQuality,
  structuredJsonOptions,
  type CorpusOccurrence,
} from "../../supabase/functions/rag-question-corpus/core";
import {
  corpusSummaryMarkdown,
  CORPUS_BENCH_CANDIDATES,
  estimateCorpusCostUsd,
  summarizeCorpus,
  type CorpusCandidate,
  type CorpusRecord,
} from "../../src/services/mediaBench";

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const BATCH_SIZE = 60;
const PAGE = 500;

async function callJson(apiKey: string, candidate: CorpusCandidate, system: string, payload: unknown, maxTokens: number, name: string, schema: Record<string, unknown>) {
  let attempts = 0;
  let cost = 0;
  const started = performance.now();
  let lastError = "unknown";
  while (attempts < 2) {
    attempts += 1;
    const res = await fetch(OPENROUTER_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", "X-Title": "AVA corpus bench" },
      body: JSON.stringify({
        model: candidate.model,
        messages: [{ role: "system", content: system }, { role: "user", content: JSON.stringify(payload) }],
        ...candidate.options,
        max_tokens: maxTokens,
        usage: { include: true },
        ...structuredJsonOptions(name, schema),
      }),
    });
    if (!res.ok) throw new Error(`llm_${res.status} ${(await res.text()).slice(0, 160)}`);
    const json = await res.json() as { choices?: Array<{ message?: { content?: string } }>; usage?: { cost?: number } };
    cost += json.usage?.cost ?? 0;
    try {
      return { value: parseJsonObject(String(json.choices?.[0]?.message?.content ?? "")), attempts, cost, latencyMs: Math.round(performance.now() - started) };
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
  }
  throw new Error(`json_invalid ${lastError}`);
}

async function main(): Promise<void> {
  const args = readArgs(process.argv.slice(2));
  const requested = args.get("candidates")?.split(",").map((s) => s.trim()).filter(Boolean);
  const candidates = requested ? CORPUS_BENCH_CANDIDATES.filter((c) => requested.includes(c.id)) : [...CORPUS_BENCH_CANDIDATES];
  if (requested && candidates.length !== requested.length) fail(`Candidats inconnus. Connus : ${CORPUS_BENCH_CANDIDATES.map((c) => c.id).join(", ")}`);
  const batchCount = Math.max(1, Number(args.get("batches") ?? 2));
  const capUsd = Number((args.get("max-cost-usd") ?? "0.1").replace(",", "."));

  const session = await openEvalSession(args.get("env") ?? "sandbox-ulrich");
  const occurrences: CorpusOccurrence[] = [];
  let sessionCount = 0;
  let userTurns = 0;
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await session.supabase
      .from("sessions").select("id, started_at, personnage_appele, conversation_log")
      .order("started_at", { ascending: true }).range(from, from + PAGE - 1);
    if (error) fail(`Lecture du corpus refusée : ${error.message}`);
    sessionCount += data?.length ?? 0;
    for (const row of data ?? []) {
      if (!Array.isArray(row.conversation_log)) continue;
      row.conversation_log.forEach((raw, index) => {
        const m = raw as { role?: string; content?: unknown } | null;
        if (!m || m.role !== "user" || typeof m.content !== "string") return;
        userTurns += 1;
        if (!questionQuality(m.content).keep) return;
        occurrences.push({ sourceKey: `${row.id}:${index}`, question: cleanCorpusQuestion(m.content), characterName: row.personnage_appele, occurredAt: row.started_at, pinned: false });
      });
    }
    if ((data?.length ?? 0) < PAGE) break;
  }
  const groups = groupExactQuestions(occurrences);
  const batches = Array.from({ length: Math.min(batchCount, Math.ceil(groups.length / BATCH_SIZE)) }, (_, i) => groups.slice(i * BATCH_SIZE, (i + 1) * BATCH_SIZE));
  const sentQuestions = batches.reduce((n, b) => n + b.length, 0);
  log(`Corpus : ${sessionCount} sessions · ${userTurns} tours · ${occurrences.length} questions filtrées · ${groups.length} distinctes · ${batches.length} lot(s) de ${BATCH_SIZE} (${sentQuestions} questions)`);
  if (!batches.length) fail("Corpus vide : rien à mesurer.");
  const estimate = estimateCorpusCostUsd(sentQuestions, ANALYSIS_SYSTEM_PROMPT.length, candidates) * 1.3;
  log(`${candidates.length} modèles · estimation ≈ ${estimate.toFixed(4)} $ (plafond ${capUsd} $)`);
  if (args.has("dry-run")) { await session.close(); return; }
  if (estimate > capUsd) fail(`Estimation au-dessus du plafond (${capUsd} $).`);
  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey) fail("OPENROUTER_API_KEY absente de l'environnement (lancer via agent-env).");

  const records: CorpusRecord[] = [];
  const keptByCandidate = new Map<string, Map<string, boolean>>();
  const samples: string[] = [];
  let spent = 0;
  for (const candidate of candidates) {
    const decisions = new Map<string, boolean>();
    keptByCandidate.set(candidate.id, decisions);
    const kept: Array<{ question: string; theme: string; occurrences: CorpusOccurrence[] }> = [];
    for (const batch of batches) {
      if (spent > capUsd) fail(`Plafond atteint (${spent.toFixed(4)} $).`);
      try {
        const out = await callJson(apiKey, candidate, ANALYSIS_SYSTEM_PROMPT, analysisPayload(batch), ANALYSIS_MAX_TOKENS, "rag_question_analysis", ANALYSIS_RESPONSE_SCHEMA);
        spent += out.cost;
        const items = Array.isArray(out.value.items) ? out.value.items as Array<Record<string, unknown>> : [];
        let decided = 0;
        let keptCount = 0;
        for (const group of batch) {
          const item = items.find((i) => i?.source_id === group.id);
          if (!item) continue;
          decided += 1;
          const keep = item.keep !== false;
          decisions.set(group.id, keep);
          if (keep) {
            keptCount += 1;
            kept.push({ question: String(item.canonical_question ?? group.question), theme: String(item.theme ?? ""), occurrences: group.occurrences });
          }
        }
        records.push({ candidate: candidate.id, sent: batch.length, decided, kept: keptCount, attempts: out.attempts, latencyMs: out.latencyMs, costUsd: out.cost });
      } catch (err) {
        records.push({ candidate: candidate.id, sent: batch.length, decided: 0, kept: 0, attempts: 2, latencyMs: 0, costUsd: null, error: err instanceof Error ? err.message.slice(0, 200) : String(err) });
      }
    }
    // Final selection of the function (up to 20 types) on what this candidate kept.
    if (kept.length) {
      try {
        const out = await callJson(apiKey, candidate, mergeSystemPrompt(20, true), mergePayload(kept), MERGE_MAX_TOKENS, "rag_question_merge", MERGE_RESPONSE_SCHEMA);
        spent += out.cost;
        const merged = Array.isArray(out.value.groups) ? out.value.groups as Array<Record<string, unknown>> : [];
        samples.push(`### ${candidate.id} — sélection finale (${merged.length} types, ${(out.latencyMs / 1000).toFixed(1)} s, ${out.attempts} essai(s))\n\n${merged.map((g) => `- ${String(g.question)} _(${String(g.theme)})_`).join("\n")}\n`);
      } catch (err) {
        samples.push(`### ${candidate.id} — sélection finale : ÉCHEC ${err instanceof Error ? err.message.slice(0, 160) : String(err)}\n`);
      }
    }
    log(`✓ ${candidate.id} · dépensé ${spent.toFixed(4)} $`);
  }

  // Do the candidates agree on what to keep? (same group ids, both decided)
  let agreement = "";
  const [first, second] = [...keptByCandidate.entries()];
  if (first && second) {
    const shared = [...first[1].keys()].filter((id) => second[1].has(id));
    const same = shared.filter((id) => first[1].get(id) === second[1].get(id)).length;
    agreement = `\nAccord sur garder/rejeter entre ${first[0]} et ${second[0]} : ${same}/${shared.length}${shared.length ? ` (${Math.round((same / shared.length) * 100)} %)` : ""}\n`;
  }

  const outDir = path.resolve(process.cwd(), args.get("out") ?? "output/eval-judge");
  mkdirSync(outDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const summary = corpusSummaryMarkdown(summarizeCorpus(records));
  writeFileSync(path.join(outDir, `rag-corpus-bench-${stamp}.json`), JSON.stringify({ environment: session.environment, records }, null, 2));
  writeFileSync(path.join(outDir, `rag-corpus-bench-${stamp}.md`), `# Banc synthèse du corpus RAG — lot 4\n\n${summary}\n${agreement}\n## Sélections finales\n\n${samples.join("\n")}`);
  log(`\n${summary}${agreement}\nDétail : ${path.join(outDir, `rag-corpus-bench-${stamp}.md`)} · coût ${spent.toFixed(4)} $`);
  await session.close();
}

main().catch((err) => fail(err instanceof Error ? err.message : String(err)));
