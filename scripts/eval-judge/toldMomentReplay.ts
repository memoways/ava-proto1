/**
 * Cinematics timing, diagnosis of 17 Dec 2026: would « which moment is being told? » have avoided the badly placed
 * videos? Asks the model, for past turns, which souvenirs (two at most) the reply tells among every souvenir that carries a
 * video (not only the three sent to the character), then compares with what was shown and rated. Read-only, paid model calls.
 *
 *   npx vite-node --config scripts/eval-judge/vite.config.ts scripts/eval-judge/toldMomentReplay.ts -- --out report.json [--since 2026-12-12] [--full 91d34773-…] [--only note|appel] [--candidates all] [--dry-run]
 *
 * --candidates all offers every souvenir of the character, with or without a video: a moment that has no image can then be
 * named as such instead of being forced onto the nearest one that has.
 *
 * The report holds conversation excerpts: keep it out of the repository.
 */
import { writeFileSync } from "node:fs";
import { fail, log, openEvalSession, readArgs } from "./session";

const args = readArgs(process.argv.slice(2));
const out = args.get("out") ?? fail("--out est requis.");
const since = args.get("since") ?? "2026-12-12";
const full = args.get("full");
const everySouvenir = args.get("candidates") === "all";
const session = await openEvalSession(args.get("env") ?? "sandbox-ulrich");
const [{ getVideoTriggersCached }, { getLLMSettings }, { callLLMWithUsage }, { loadMemoryTexts }, { videoAvailableForCharacter }] = await Promise.all([
  import("@/services/videoTriggerService"), import("@/services/settingsService"), import("@/services/openRouterLLM"),
  import("@/services/memoryTexts"), import("@/services/videoEligibility"),
]);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = session.supabase as any;
// The model quota is shared with live calls: a replay during a call would cut the character's replies.
const live = await db.from("voice_turn_events").select("id").gte("created_at", new Date(Date.now() - 5 * 60_000).toISOString()).limit(1);
if (live.error || live.data?.length) fail(live.error?.message ?? "Un appel a eu lieu il y a moins de 5 minutes : rejeu refusé.");
const videos = await getVideoTriggersCached();
const texts = await loadMemoryTexts();
if (texts.status !== "ready") fail(`Souvenirs illisibles : ${texts.status}`);
const model = getLLMSettings().LLM_MODEL_GM;

const { data: ratings, error } = await db.from("cinematic_feedback").select("session_id,video_id,turn_index,score,created_at").eq("kind", "rating").gte("created_at", since).order("created_at");
if (error) fail(error.message);
const last = new Map<string, { session_id: string; video_id: string; turn_index: number; score: number }>();
for (const r of ratings) if (r.score != null) last.set(`${r.session_id}|${r.video_id}`, r);
const sessions = new Map<string, { active_character: string; conversation_log: Array<Record<string, unknown>> }>();
for (const id of new Set([...[...last.values()].map((r) => r.session_id), ...(full ? [full] : [])])) {
  const read = await db.from("sessions").select("active_character,conversation_log").eq("id", id).single();
  if (read.error) fail(read.error.message);
  sessions.set(id, read.data);
}

type Turn = { user: string; reply: string; character: string };
function turnOf(id: string, index: number): Turn | null {
  const entries = sessions.get(id)!.conversation_log;
  const at = entries.findIndex((e) => e.role !== "user" && (e.delivery as { turnIndex?: number } | undefined)?.turnIndex === index);
  if (at < 0) return null;
  const user = entries.slice(0, at).reverse().find((e) => e.role === "user");
  return { user: String(user?.content ?? ""), reply: String(entries[at].content ?? ""), character: String((entries[at].delivery as { character?: string }).character ?? sessions.get(id)!.active_character) };
}

// No example code in the expected format: the model copied it (« s1 ») as its answer.
const PROMPT = `Tu identifies quel moment de l'histoire un personnage est en train de raconter dans sa réplique.
Règles :
- Choisis le moment de la liste dont la réplique raconte les faits (même lieu, mêmes personnes, mêmes actions). La question du joueur aide à comprendre.
- Un même objet (le fusil), un même lieu, un même prénom ou un même thème ne suffisent pas : ce doit être le même événement.
- Si la réplique raconte plusieurs moments, donne-en deux au plus, le plus détaillé d'abord.
- Retourne une liste vide si elle ne raconte aucun événement (état présent, émotion, opinion, question) ou un événement absent de la liste.
Réponds uniquement en JSON : {"replyCue": "mots exacts de la réplique", "moments": [codes recopiés entre crochets], "confidence": 0..1}`;

async function told(turn: Turn) {
  const prefix = `${turn.character}:`;
  const refs = everySouvenir ? [...texts.byRef.keys()].filter((r) => r.startsWith(prefix)).sort() : [...new Set(videos.filter((v) => videoAvailableForCharacter(v, turn.character)).flatMap((v) => v.memory_refs ?? []).filter((r) => r.startsWith(prefix)))].sort();
  const list = refs.map((ref) => `[${ref.slice(prefix.length)}] ${(texts.byRef.get(ref) ?? []).map((p) => `${p.title} — ${p.body}`).join(" ").replace(/\s+/g, " ").replace(/^SOUVENIR .*? — /, "").replace(/Point de vue : \S+ /, "").slice(0, 480)}`);
  const started = performance.now();
  const answer = await callLLMWithUsage([{ role: "system", content: PROMPT }, { role: "user", content: `MOMENTS DE ${turn.character.toUpperCase()} :\n${list.join("\n")}\n\nJOUEUR : « ${turn.user.slice(0, 300)} »\nRÉPLIQUE : « ${turn.reply.slice(0, 1000)} »\n\nRetourne le JSON.` }],
    { model, temperature: 0, max_tokens: 400, reasoning: false, disableReasoning: true, timeoutMs: 15_000, feature_key: "eval_told_moment" });
  const ms = Math.round(performance.now() - started);
  try {
    const parsed = JSON.parse(answer.content.match(/\{[\s\S]*\}/)![0]);
    const named = (Array.isArray(parsed.moments) ? parsed.moments : []).map((code: unknown) => `${prefix}${String(code).replace(/[[\]]/g, "").trim()}`);
    return { refs: named.filter((ref: string) => refs.includes(ref)).slice(0, 2) as string[], unknown: named.filter((ref: string) => !refs.includes(ref)) as string[], confidence: parsed.confidence ?? null, cue: parsed.replyCue ?? null, ms };
  } catch { return { refs: [] as string[], unknown: [] as string[], confidence: null, cue: "illisible", ms }; }
}
const carrying = (refs: string[], character: string) => videos.filter((v) => videoAvailableForCharacter(v, character) && refs.some((ref) => (v.memory_refs ?? []).includes(ref))).map((v) => `${v.nature}:${v.title}`);

const jobs: Array<{ kind: string; id: string; index: number; score: number | null; shown: string | null; shownRefs: string[]; anchored: boolean | null }> = [];
for (const r of last.values()) {
  const video = videos.find((v) => v.id === r.video_id);
  if (video) jobs.push({ kind: "note", id: r.session_id, index: r.turn_index, score: r.score, shown: video.title, shownRefs: video.memory_refs ?? [], anchored: Boolean(video.memory_refs?.length) });
}
if (full) for (const e of sessions.get(full)!.conversation_log) {
  const index = (e.delivery as { turnIndex?: number } | undefined)?.turnIndex;
  if (index) jobs.push({ kind: "appel", id: full, index, score: null, shown: null, shownRefs: [], anchored: null });
}
log(`${jobs.length} répliques · modèle ${model}`);
const only = args.get("only");
if (only) jobs.splice(0, jobs.length, ...jobs.filter((job) => job.kind === only));
if (args.has("dry-run")) { await session.close(); process.exit(0); }
const rows: unknown[] = [];
for (const job of jobs) {
  const turn = turnOf(job.id, job.index);
  if (!turn) { rows.push({ ...job, missing: true }); continue; }
  const result = await told(turn);
  rows.push({ ...job, ...turn, told: result, carrying: carrying(result.refs, turn.character), same: result.refs.length ? result.refs.some((ref) => job.shownRefs.includes(ref)) : null });
  writeFileSync(out, JSON.stringify(rows, null, 1));
}
log(`✓ ${rows.length}`);
await session.close();
