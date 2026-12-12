/**
 * Cinematics-souvenirs plan, lot 2: drafts what each cinematic shows (memories, day of the film, place, people on
 * screen, emotions, ambiance), for Ulrich or Romed to check and copy into « Vidéos AVA » themselves. Reads the
 * catalogue, the characters' memory headings (RAG index), the vocabulary and the testers' feedback; writes two files
 * in docs/eval, nothing in the database nor in Notion.
 *
 * Usage:
 *   npm run eval:cinematic-memories -- --dry-run    (cost estimate, no model call)
 *   npm run eval:cinematic-memories -- --rerender   (recompute and rewrite from the saved drafts, no model call)
 *   npm run eval:cinematic-memories -- [--pause 500] [--max-cost 0.2] [--only "Max s'effondre"] [--out docs/eval/cinematiques_souvenirs_brouillon]
 */
import { readFileSync, writeFileSync } from "node:fs";
import { codeSha, fail, log, openEvalSession, readArgs } from "./session";

const args = readArgs(process.argv.slice(2));
const annotationsFile = args.get("annotations") ?? "docs/eval/cinematiques_annotations.json";
const pauseMs = Math.max(0, Number(args.get("pause") ?? 500));
const maxCostUsd = Number(args.get("max-cost") ?? 0.2);
const only = args.get("only")?.toLowerCase();
const outBase = args.get("out") ?? "docs/eval/cinematiques_souvenirs_brouillon";
const MAX_TOKENS = 500;

const session = await openEvalSession(args.get("env") ?? "sandbox-ulrich");
const [memoryDraft, labelDraft, bench, feedbackBoard, settings, llm, vocabularyStore, memoryTexts, { getVideoTriggersCached }] = await Promise.all([
  import("@/services/cinematicMemoryDraft"),
  import("@/services/cinematicLabelDraft"),
  import("@/services/cinematicsBench"),
  import("@/services/cinematicFeedbackBoard"),
  import("@/services/settingsService"),
  import("@/services/openRouterLLM"),
  import("@/services/videoLabelVocabulary"),
  import("@/services/memoryTexts"),
  import("@/services/videoTriggerService"),
]);
type Video = import("@/services/videoTriggerService").VideoTriggerRow;

const texts = await memoryTexts.loadMemoryTexts();
if (texts.status !== "ready") fail(`Souvenirs illisibles (${texts.status === "unreadable" ? texts.message : texts.status}).`);
const catalogue = memoryDraft.souvenirCatalogue([...texts.byRef.values()].flatMap((fragments) => fragments.map((fragment) => fragment.title)));
if (!catalogue.length) fail("Aucun titre de souvenir lisible.");

const loaded = await vocabularyStore.loadVideoLabelVocabulary();
const emotions = labelDraft.draftVocabulary(loaded.lists).lists.emotions;

const videos = ((await getVideoTriggersCached()) as Array<Video & { notion_id?: string | null }>)
  .filter((video) => video.nature === "transformed")
  .filter((video) => !only || video.title.toLowerCase().includes(only))
  .map((video) => ({
    id: video.id,
    notionId: video.notion_id ?? null,
    title: video.title,
    characters: video.characters ?? [],
    context: video.context ?? "",
    description: video.description ?? "",
    aiDescription: video.ai_description ?? "",
  }));
if (!videos.length) fail("Aucune cinématique lisible.");

const db = session.supabase as unknown as { from: (table: string) => { select: (columns: string) => { order: (column: string) => PromiseLike<{ data: unknown; error: { message: string } | null }> } } };
const { data, error } = await db.from("cinematic_feedback").select(feedbackBoard.FEEDBACK_COLUMNS).order("created_at");
if (error) fail(`cinematic_feedback : ${error.message}`);
const notes = labelDraft.feedbackNotes((data ?? []) as import("@/services/cinematicLabelDraft").FeedbackNoteRow[], JSON.parse(readFileSync(annotationsFile, "utf8")));

const feedbackOf = (videoId: string) => notes.filter((note) => note.videoId === videoId).length;

if (args.get("rerender")) {
  const saved = JSON.parse(readFileSync(`${outBase}.json`, "utf8")) as import("@/services/cinematicMemoryDraft").MemoryDraftReport;
  const entries = saved.entries.map((entry) => {
    const video = videos.find((item) => item.id === entry.video.id);
    if (!video) fail(`Cinématique absente du catalogue : ${entry.video.title}`);
    return memoryDraft.describeCinematic(video, entry.draft, catalogue, { feedback: feedbackOf(video.id) });
  });
  const report = { ...saved, entries };
  writeFileSync(`${outBase}.json`, `${JSON.stringify(report, null, 1)}\n`);
  writeFileSync(`${outBase}.md`, memoryDraft.renderMemoryDraft(report));
  log(`✓ ${entries.length} cinématiques recalculées depuis les brouillons du ${saved.date.slice(0, 10)}, aucun appel au modèle`);
  await session.close();
  process.exit(0);
}

const requests = videos.map((video) => {
  const souvenirs = memoryDraft.souvenirsForVideo(video, catalogue);
  const videoNotes = notes.filter((note) => note.videoId === video.id).map((note) => note.note);
  return { video, souvenirs, messages: memoryDraft.buildMemoryDraftMessages(video, souvenirs, emotions, videoNotes) };
});

const model = settings.getLLMSettings().LLM_MODEL_GM;
const price = feedbackBoard.STRUCTURING_PRICE;
const estimate = bench.estimateBenchCostUsd(requests.map((request) => request.messages.reduce((sum, message) => sum + message.content.length, 0)), 1, price, MAX_TOKENS);
log(`${videos.length} cinématiques, ${catalogue.length} souvenirs, ${notes.length} retours rattachés, modèle ${model}, coût estimé ≤ ${estimate.toFixed(3)} $`);
if (args.get("dry-run")) { await session.close(); process.exit(0); }
if (estimate > maxCostUsd) fail(`Coût estimé au-delà de ${maxCostUsd} $ (--max-cost).`);

let inputTokens = 0;
let outputTokens = 0;
const entries: import("@/services/cinematicMemoryDraft").CinematicDescriptionEntry[] = [];
for (const { video, souvenirs, messages } of requests) {
  let result: import("@/services/cinematicMemoryDraft").MemoryDraft | null = null;
  for (let attempt = 0; !result && attempt < 3; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, attempt ? 20_000 : pauseMs));
    try {
      const out = await llm.callLLMWithUsage(messages, {
        model, temperature: 0, max_tokens: MAX_TOKENS, reasoning: false, disableReasoning: true,
        timeoutMs: 45_000, feature_key: "eval_cinematic_memories",
      });
      inputTokens += out.usage?.prompt_tokens ?? 0;
      outputTokens += out.usage?.completion_tokens ?? 0;
      result = memoryDraft.parseMemoryDraft(out.content, souvenirs, emotions);
    } catch (caught) {
      log(`ℹ ${video.title} : ${caught instanceof Error ? caught.message : "appel refusé"}`);
    }
  }
  entries.push(memoryDraft.describeCinematic(video, result, catalogue, { feedback: feedbackOf(video.id) }));
  if (entries.length % 10 === 0) log(`… ${entries.length}/${videos.length}`);
}

const named = new Set(entries.flatMap((entry) => entry.memoryRefs.value));
const report = {
  date: new Date().toISOString(), code: codeSha(), model,
  costUsd: (inputTokens * price.input + outputTokens * price.output) / 1e6,
  emotions, entries,
  souvenirs: Object.fromEntries(catalogue.filter((entry) => named.has(entry.ref)).map((entry) => [entry.ref, entry.title])),
};
writeFileSync(`${outBase}.json`, `${JSON.stringify(report, null, 1)}\n`);
writeFileSync(`${outBase}.md`, memoryDraft.renderMemoryDraft(report));
const unread = entries.filter((entry) => !entry.draft).length;
log(`✓ ${entries.length} cinématiques (${unread} sans réponse), ${inputTokens} + ${outputTokens} jetons, ${report.costUsd.toFixed(3)} $`);
if (session.blockedSettingsWrites.length) log(`ℹ ${session.blockedSettingsWrites.length} écriture(s) admin_settings refusée(s)`);
await session.close();
