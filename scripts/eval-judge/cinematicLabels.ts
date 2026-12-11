/**
 * Cinematics plan, lot 6: drafts themes, emotions, stakes and « à l'écran » for every cinematic, for a human to
 * check. Reads the catalogue, the published vocabulary and the testers' feedback; writes two files in docs/eval,
 * nothing in the database nor in Notion.
 *
 * Usage:
 *   npm run eval:cinematic-labels -- --dry-run    (cost estimate, no model call)
 *   npm run eval:cinematic-labels -- [--pause 500] [--max-cost 0.1] [--out docs/eval/cinematiques_etiquettes_brouillon]
 */
import { readFileSync, writeFileSync } from "node:fs";
import { codeSha, fail, log, openEvalSession, readArgs } from "./session";

const args = readArgs(process.argv.slice(2));
const corpusFile = args.get("corpus") ?? "docs/eval/cinematiques_corpus.json";
const annotationsFile = args.get("annotations") ?? "docs/eval/cinematiques_annotations.json";
const pauseMs = Math.max(0, Number(args.get("pause") ?? 500));
const maxCostUsd = Number(args.get("max-cost") ?? 0.1);
const outBase = args.get("out") ?? "docs/eval/cinematiques_etiquettes_brouillon";
const MAX_TOKENS = 400;

const session = await openEvalSession(args.get("env") ?? "sandbox-ulrich");
const [draft, bench, feedbackBoard, settings, llm, vocabularyStore, { getVideoTriggersCached }] = await Promise.all([
  import("@/services/cinematicLabelDraft"),
  import("@/services/cinematicsBench"),
  import("@/services/cinematicFeedbackBoard"),
  import("@/services/settingsService"),
  import("@/services/openRouterLLM"),
  import("@/services/videoLabelVocabulary"),
  import("@/services/videoTriggerService"),
]);
type Video = import("@/services/videoTriggerService").VideoTriggerRow;

const loaded = await vocabularyStore.loadVideoLabelVocabulary();
if (!loaded.lists) fail(`Vocabulaire illisible (${loaded.error ?? "aucune ligne"}).`);
const vocabulary = draft.draftVocabulary(loaded.lists);

const videos = ((await getVideoTriggersCached()) as Array<Video & { notion_id?: string | null }>)
  .filter((video) => video.nature === "transformed")
  .map((video) => ({
    id: video.id,
    notionId: video.notion_id ?? null,
    title: video.title,
    characters: video.characters ?? [],
    themes: video.themes ?? [],
    context: video.context ?? "",
    description: video.description ?? "",
    aiDescription: video.ai_description ?? "",
  }));
if (!videos.length) fail("Aucune cinématique lisible.");

const db = session.supabase as unknown as { from: (table: string) => { select: (columns: string) => { order: (column: string) => PromiseLike<{ data: unknown; error: { message: string } | null }> } } };
const { data, error } = await db.from("cinematic_feedback").select(feedbackBoard.FEEDBACK_COLUMNS).order("created_at");
if (error) fail(`cinematic_feedback : ${error.message}`);
const notes = draft.feedbackNotes((data ?? []) as import("@/services/cinematicLabelDraft").FeedbackNoteRow[], JSON.parse(readFileSync(annotationsFile, "utf8")));

const requests = videos.map((video) => ({
  video,
  messages: draft.buildLabelDraftMessages(video, vocabulary, notes.filter((note) => note.videoId === video.id).map((note) => note.note)),
}));

const model = settings.getLLMSettings().LLM_MODEL_GM;
const price = feedbackBoard.STRUCTURING_PRICE;
const estimate = bench.estimateBenchCostUsd(requests.map((request) => request.messages.reduce((sum, message) => sum + message.content.length, 0)), 1, price, MAX_TOKENS);
log(`${videos.length} cinématiques, ${notes.length} retours rattachés, modèle ${model}, coût estimé ≤ ${estimate.toFixed(3)} $`);
if (args.get("dry-run")) { await session.close(); process.exit(0); }
if (estimate > maxCostUsd) fail(`Coût estimé au-delà de ${maxCostUsd} $ (--max-cost).`);

let inputTokens = 0;
let outputTokens = 0;
const entries: import("@/services/cinematicLabelDraft").DraftEntry[] = [];
for (const { video, messages } of requests) {
  let result: import("@/services/cinematicLabelDraft").LabelDraft | null = null;
  for (let attempt = 0; !result && attempt < 3; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, attempt ? 20_000 : pauseMs));
    try {
      const out = await llm.callLLMWithUsage(messages, {
        model, temperature: 0, max_tokens: MAX_TOKENS, reasoning: false, disableReasoning: true,
        timeoutMs: 30_000, feature_key: "eval_cinematic_labels",
      });
      inputTokens += out.usage?.prompt_tokens ?? 0;
      outputTokens += out.usage?.completion_tokens ?? 0;
      result = draft.parseLabelDraft(out.content, vocabulary, video.themes);
    } catch (caught) {
      log(`ℹ ${video.title} : ${caught instanceof Error ? caught.message : "appel refusé"}`);
    }
  }
  const { id, notionId, title, characters, themes } = video;
  entries.push({ video: { id, notionId, title, characters, themes }, draft: result });
  if (entries.length % 10 === 0) log(`… ${entries.length}/${videos.length}`);
}

const corpus = JSON.parse(readFileSync(corpusFile, "utf8")) as import("@/services/cinematicsBench").BenchCorpus;
const report = {
  date: new Date().toISOString(), code: codeSha(), model,
  costUsd: (inputTokens * price.input + outputTokens * price.output) / 1e6,
  vocabulary, entries, blocks: draft.characterBlocks(corpus.cases, videos),
};
writeFileSync(`${outBase}.json`, `${JSON.stringify(report, null, 1)}\n`);
writeFileSync(`${outBase}.md`, draft.renderLabelDraft(report));
const unread = entries.filter((entry) => !entry.draft).length;
log(`✓ ${entries.length} cinématiques (${unread} sans réponse), ${inputTokens} + ${outputTokens} jetons, ${report.costUsd.toFixed(3)} $`);
if (session.blockedSettingsWrites.length) log(`ℹ ${session.blockedSettingsWrites.length} écriture(s) admin_settings refusée(s)`);
await session.close();
