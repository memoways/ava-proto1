/**
 * Replacement-model bench, lot 4 — video description and transcription.
 *
 *   npm run eval:media -- --dry-run
 *   agent-env <environment> -- npm run eval:media -- [--videos id1,id2] [--candidates a,b] [--repeats 1] [--max-cost-usd 0.1]
 *
 * Measure only. Videos come from `video_triggers` (read-only, admin sandbox
 * session) and are downloaded from Gumlet exactly like `describe-video` and
 * `transcribe-video` do (shared helpers), then sent to OpenRouter straight
 * from this machine with `OPENROUTER_API_KEY`. Nothing is written to Notion or
 * to the database ("Description IA" and "Transcription" are never touched), and
 * the media bytes are never saved. Raw answers and a Markdown summary go to
 * output/eval-judge/ (ignored by git) for a human read of the quality.
 * Cost announced before any paid call, then capped.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fail, log, openEvalSession, readArgs } from "./session";
import {
  buildDescribeVideoRequest,
  gumletAssetId,
  gumletMasterPlaylistUrl,
  MAX_VIDEO_BYTES,
  pickAnalysisVariant,
  variantMediaFileUrl,
} from "../../supabase/functions/_shared/videoDescription";
import { buildTranscribeRequest, pickAudioRendition } from "../../supabase/functions/_shared/videoTranscription";
import {
  estimateMediaCostUsd,
  MEDIA_BENCH_CANDIDATES,
  mediaSummaryMarkdown,
  summarizeMedia,
  type MediaRecord,
  type MediaTask,
} from "../../src/services/mediaBench";

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchText(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`gumlet_${res.status}`);
  return res.text();
}

async function fetchMedia(fileUrl: string): Promise<Uint8Array> {
  const res = await fetch(fileUrl);
  if (!res.ok) throw new Error(`gumlet_media_${res.status}`);
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes.length > MAX_VIDEO_BYTES) throw new Error("video_too_large");
  return bytes;
}

async function downloadVideo(assetId: string): Promise<Uint8Array> {
  const master = gumletMasterPlaylistUrl(assetId);
  const variant = pickAnalysisVariant(await fetchText(master));
  if (!variant) throw new Error("gumlet_no_rendition");
  const variantUrl = new URL(variant, master).toString();
  const fileUrl = variantMediaFileUrl(await fetchText(variantUrl), variantUrl);
  if (!fileUrl) throw new Error("gumlet_unsupported_rendition");
  return fetchMedia(fileUrl);
}

async function downloadAudio(assetId: string): Promise<Uint8Array> {
  const master = gumletMasterPlaylistUrl(assetId);
  const rendition = pickAudioRendition(await fetchText(master));
  if (!rendition) throw new Error("no_audio_rendition");
  const variantUrl = new URL(rendition.uri, master).toString();
  const fileUrl = variantMediaFileUrl(await fetchText(variantUrl), variantUrl);
  if (!fileUrl) throw new Error("no_audio_rendition");
  return fetchMedia(fileUrl);
}

const toBase64 = (bytes: Uint8Array) => Buffer.from(bytes).toString("base64");

interface Usage { cost?: number; completion_tokens_details?: { reasoning_tokens?: number } }

async function call(apiKey: string, body: Record<string, unknown>) {
  const started = performance.now();
  const res = await fetch(OPENROUTER_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", "X-Title": "AVA media bench" },
    body: JSON.stringify(body),
  });
  const latencyMs = Math.round(performance.now() - started);
  return { res, latencyMs };
}

async function main(): Promise<void> {
  const args = readArgs(process.argv.slice(2));
  const requested = args.get("candidates")?.split(",").map((s) => s.trim()).filter(Boolean);
  const candidates = requested ? MEDIA_BENCH_CANDIDATES.filter((c) => requested.includes(c.id)) : [...MEDIA_BENCH_CANDIDATES];
  if (requested && candidates.length !== requested.length) fail(`Candidats inconnus. Connus : ${MEDIA_BENCH_CANDIDATES.map((c) => c.id).join(", ")}`);
  const repeats = Math.max(1, Number(args.get("repeats") ?? 1));
  const capUsd = Number((args.get("max-cost-usd") ?? "0.1").replace(",", "."));
  const wanted = args.get("videos")?.split(",").map((s) => s.trim()).filter(Boolean);
  const tasks: MediaTask[] = ["describe", "transcribe"];

  const session = await openEvalSession(args.get("env") ?? "sandbox-ulrich");
  const { data, error } = await session.supabase
    .from("video_triggers")
    .select("notion_id, video_url, nature, dialogue, duration_seconds")
    .not("video_url", "is", null);
  if (error) fail(`Lecture du catalogue refusée : ${error.message}`);
  const usable = (data ?? []).filter((v) => v.notion_id && gumletAssetId(v.video_url) && (v.duration_seconds ?? 0) >= 3);
  let videos: typeof usable;
  if (wanted) {
    videos = usable.filter((v) => wanted.some((w) => v.notion_id!.endsWith(w)));
    if (videos.length !== wanted.length) fail("Vidéo(s) introuvable(s) ou sans Gumlet / durée.");
  } else {
    // One spoken extract (the transcription case) and one silent clip (the no-speech control), the shortest of each.
    const byDuration = (a: (typeof usable)[number], b: (typeof usable)[number]) => (a.duration_seconds ?? 0) - (b.duration_seconds ?? 0);
    const spoken = usable.filter((v) => v.nature === "extract" && v.dialogue === "spoken").sort(byDuration)[0];
    const silent = usable.filter((v) => v.dialogue !== "spoken").sort(byDuration)[0];
    videos = [spoken, silent].filter(Boolean);
  }
  if (!videos.length) fail("Aucune vidéo exploitable dans le catalogue.");
  for (const v of videos) log(`Vidéo ${v.notion_id!.slice(-8)} · ${v.nature ?? "?"} · dialogue ${v.dialogue ?? "?"} · ${v.duration_seconds} s`);

  const estimate = estimateMediaCostUsd(videos.map((v) => ({ seconds: v.duration_seconds ?? 10 })), candidates, tasks, repeats);
  log(`${videos.length} vidéos × ${candidates.length} modèles × 2 tâches × ${repeats} · estimation ≈ ${estimate.toFixed(4)} $ (plafond ${capUsd} $)`);
  if (args.has("dry-run")) { await session.close(); return; }
  if (estimate > capUsd) fail(`Estimation au-dessus du plafond (${capUsd} $).`);
  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey) fail("OPENROUTER_API_KEY absente de l'environnement (lancer via agent-env).");

  const records: MediaRecord[] = [];
  let spent = 0;
  for (const video of videos) {
    const assetId = gumletAssetId(video.video_url)!;
    const id = video.notion_id!.slice(-8);
    const media: Record<MediaTask, Uint8Array | null> = { describe: null, transcribe: null };
    try { media.describe = await downloadVideo(assetId); } catch (err) { log(`✖ ${id} vidéo : ${(err as Error).message}`); }
    try { media.transcribe = await downloadAudio(assetId); } catch (err) { log(`⚠ ${id} audio : ${(err as Error).message}`); }
    for (const candidate of candidates) {
      for (const task of tasks) {
        const bytes = media[task];
        for (let r = 0; r < repeats; r += 1) {
          if (spent > capUsd) fail(`Plafond atteint (${spent.toFixed(4)} $).`);
          const base: Pick<MediaRecord, "candidate" | "task" | "videoId"> = { candidate: candidate.id, task, videoId: id };
          if (!bytes) { records.push({ ...base, text: "", finishReason: null, reasoningTokens: null, latencyMs: 0, costUsd: null, error: "media_unavailable" }); continue; }
          const request = task === "describe"
            ? buildDescribeVideoRequest(toBase64(bytes))
            : buildTranscribeRequest(toBase64(bytes));
          const body = { ...request, model: candidate.model, ...candidate.options };
          try {
            let { res, latencyMs } = await call(apiKey, body);
            if (task === "transcribe" && (res.status === 400 || res.status === 422)) {
              ({ res, latencyMs } = await call(apiKey, { ...buildTranscribeRequest(toBase64(bytes), "video_url"), model: candidate.model, ...candidate.options }));
            }
            if (!res.ok) throw new Error(`llm_${res.status} ${(await res.text()).slice(0, 160)}`);
            const json = await res.json() as { choices?: Array<{ message?: { content?: string }; finish_reason?: string }>; usage?: Usage };
            const cost = typeof json.usage?.cost === "number" ? json.usage.cost : null;
            spent += cost ?? 0;
            records.push({
              ...base, text: String(json.choices?.[0]?.message?.content ?? ""), finishReason: json.choices?.[0]?.finish_reason ?? null,
              reasoningTokens: json.usage?.completion_tokens_details?.reasoning_tokens ?? null, latencyMs, costUsd: cost,
            });
          } catch (err) {
            records.push({ ...base, text: "", finishReason: null, reasoningTokens: null, latencyMs: 0, costUsd: null, error: err instanceof Error ? err.message.slice(0, 200) : String(err) });
          }
          await sleep(500);
        }
      }
      log(`✓ ${id} · ${candidate.id} · dépensé ${spent.toFixed(4)} $`);
    }
  }

  const outDir = path.resolve(process.cwd(), args.get("out") ?? "output/eval-judge");
  mkdirSync(outDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const summary = mediaSummaryMarkdown(summarizeMedia(records));
  const texts = records.map((r) => `### ${r.videoId} · ${r.candidate} · ${r.task}${r.error ? ` · ERREUR ${r.error}` : ""}\n\n${r.text || "(vide)"}\n`).join("\n");
  writeFileSync(path.join(outDir, `media-bench-${stamp}.json`), JSON.stringify({ environment: session.environment, records }, null, 2));
  writeFileSync(path.join(outDir, `media-bench-${stamp}.md`), `# Banc vidéo — lot 4\n\n${summary}\n\n## Textes\n\n${texts}`);
  log(`\n${summary}\n\nDétail : ${path.join(outDir, `media-bench-${stamp}.md`)} · coût ${spent.toFixed(4)} $`);
  await session.close();
}

main().catch((err) => fail(err instanceof Error ? err.message : String(err)));
