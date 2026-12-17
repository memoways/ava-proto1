/**
 * Latency audit lot 7: where does a slow souvenir search come from? Runs the real `query-rag` search outside any
 * call, in shuffled series that differ only by rhythm (one by one, two at once, after a rest), and reports the
 * server's own timings (embedding, rerank). No model call, nothing written. Searches are paid (Voyage, under 0.001 $ each).
 *
 *   npx vite-node --config scripts/eval-judge/vite.config.ts scripts/eval-judge/ragTiming.ts -- --out report.json [--rounds 6] [--env sandbox-ulrich]
 *
 * Never during a live call: the script stops when a turn was recorded in the last 5 minutes.
 */
import { writeFileSync } from "node:fs";
import { fail, log, openEvalSession, readArgs } from "./session";

const args = readArgs(process.argv.slice(2));
const rounds = Math.max(1, Number(args.get("rounds") ?? 6));
const out = args.get("out") ?? fail("--out est requis.");
const session = await openEvalSession(args.get("env") ?? "sandbox-ulrich");
const [{ resolveEvalCharacterContext }, { getGameplaySettings }, { authenticatedFunctionFetch }] = await Promise.all([
  import("@/services/evalJudgePipeline"), import("@/services/settingsService"), import("@/services/gameAuth"),
]);
const db = session.supabase as unknown as { from: (t: string) => { select: (c: string) => { gte: (c: string, v: string) => { limit: (n: number) => PromiseLike<{ data: unknown[] | null; error: { message: string } | null }> } } } };
const live = await db.from("voice_turn_events").select("id").gte("created_at", new Date(Date.now() - 5 * 60_000).toISOString()).limit(1);
if (live.error) fail(`Journal des appels illisible : ${live.error.message}`);
if (live.data?.length) fail("Un appel a eu lieu il y a moins de 5 minutes : essai refusé.");

const gameplay = getGameplaySettings();
const { characterContext: context } = await resolveEvalCharacterContext("Max");
const QUESTIONS = ["Que s'est-il passé devant le chalet ?", "Qui était l'homme sous l'abri ?", "Pourquoi êtes-vous partis à la montagne ?",
  "Tu te souviens de la ferme ?", "Où est Mona maintenant ?", "Comment va Emma ?", "Qu'as-tu fait à l'hôtel ?", "Pourquoi Léo a pris le fusil ?"];
type Row = { rhythm: string; round: number; at: string; wallMs: number; status: number; region: string | null; embedding: number | null; rerank: number | null; vector: number | null; profile: number | null; refs: string[] };
const rows: Row[] = [];
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function search(rhythm: string, round: number, index: number): Promise<void> {
  const at = new Date().toISOString();
  const started = performance.now();
  const response = await authenticatedFunctionFetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/query-rag`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query: QUESTIONS[index % QUESTIONS.length], character_id: context.characterId, match_count: gameplay.RAG_TOP_K,
      match_threshold: gameplay.RAG_MATCH_THRESHOLD, rerank: true, retrieve_k: gameplay.RAG_RETRIEVE_K, rerank_model: gameplay.RAG_RERANK_MODEL, rerank_truncation: true }),
  });
  const body = await response.json() as { matches?: Array<{ id: string }>; _ava_observability?: { spans?: Array<{ name: string; start_ms: number; end_ms: number }> } };
  const span = (name: string) => { const s = body._ava_observability?.spans?.find((x) => x.name === name); return s ? Math.round(s.end_ms - s.start_ms) : null; };
  rows.push({ rhythm, round, at, wallMs: Math.round(performance.now() - started), status: response.status, region: response.headers.get("x-sb-edge-region"),
    embedding: span("embedding"), rerank: span("rerank"), vector: span("vector_search"), profile: span("rag_profile"), refs: (body.matches ?? []).map((m) => m.id) });
}

const RHYTHMS: Record<string, (round: number) => Promise<void>> = {
  serie: async (round) => { for (let i = 0; i < 8; i += 1) { await search("serie", round, i); await sleep(700); } },
  paire: async (round) => { for (let i = 0; i < 4; i += 1) { await Promise.all([search("paire", round, i), search("paire", round, i + 4)]); await sleep(1500); } },
  repos_20s: async (round) => { for (let i = 0; i < 3; i += 1) { await sleep(20_000); await search("repos_20s", round, i); } },
  repos_60s: async (round) => { await sleep(60_000); await search("repos_60s", round, round); },
};
for (let round = 0; round < rounds; round += 1) {
  const order = Object.keys(RHYTHMS).map((name) => ({ name, key: Math.random() })).sort((a, b) => a.key - b.key);
  for (const { name } of order) await RHYTHMS[name](round);
  writeFileSync(out, JSON.stringify(rows, null, 1));
  log(`tour ${round + 1}/${rounds} · ${rows.length} recherches`);
}
const slow = (list: Row[], key: "embedding" | "rerank") => `${list.filter((r) => (r[key] ?? 0) >= 430).length}/${list.length}`;
for (const name of Object.keys(RHYTHMS)) {
  const list = rows.filter((r) => r.rhythm === name && r.status === 200);
  log(`${name} : vecteur lent ${slow(list, "embedding")} · reclassement lent ${slow(list, "rerank")}`);
}
await session.close();
