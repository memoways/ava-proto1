/**
 * Model comparison, lot 2 — calibration of the naturalness judge.
 *
 *   npm run eval:naturalness:calibrate                                        (dry-run by default)
 *   npm run eval:naturalness:calibrate -- --confirm-cost --max-cost-usd 0.6
 *   npm run eval:naturalness:calibrate -- --pairs [--confirm-cost --max-cost-usd 1]   (two by two instead of notes)
 *
 * Reads again the calls of a control sheet (Ulrich's ten verdicts) and, apart, the film's own
 * dialogues, then says whether the judge can be trusted (`src/services/naturalnessCalibration.ts`,
 * thresholds fixed there). The judge is never told which text was written by people.
 * Read-only, sandboxes only; raw output in output/eval-judge/ (ignored by git). The report names
 * the film scenes but never quotes them: the repository is public.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fail, log, openEvalSession, readArgs, uuidRange } from "./session";
import { judgePromptCost, pairCost, readNaturalness, readPairs, type NaturalnessReading } from "./naturalnessJudge";
import { scriptedLineTexts } from "./scriptedLines";
import { extractCallLines, normalizeTicText } from "@/services/replyTics";
import { buildNaturalnessJudgePrompt, buildNaturalnessTranscript, NATURALNESS_JUDGE_VERSION, type NaturalnessTranscript } from "@/services/evalJudgeNaturalness";
import { buildHumanControl, MIN_HUMAN_MARGIN, readCalibration, sceneKey } from "@/services/naturalnessCalibration";
import { matchByLength, NATURALNESS_PAIRS_VERSION, summarizePairs, wordCount, type NaturalnessPair, type PairSummary } from "@/services/naturalnessPairs";
import type { WrittenCharacter } from "@/services/characterSettings";
import type { ConversationMessage } from "@/types";

/** The eight calls read at lot 1 (docs/eval/naturel_20261219_appels.md). */
const CALLS = "c65b7710,c53cee99,a09519cf,3146f3d3,8ce352f4,dc977f76,bbfbf228,cbc35fb1";

interface Control { replies: Array<{ id: number; session: string; reply: number; judge: string; ulrich: string | null }> }
interface Text { key: string; human: boolean; transcript: NaturalnessTranscript; focus: Array<{ id: number; reply: number }> }

/** Fixed before measuring. */
const MIN_PAIR_RATE = { ulrich: 0.8, film: 0.7 };
/** Shorter film replies (« Ouais ») say nothing about a voice. */
const MIN_FILM_WORDS = 4;

/** Ulrich's good replies against his bad ones, and the film against real replies of the same length. */
async function calibratePairs(texts: Text[], control: Control, model: string, cap: number | null, paid: boolean): Promise<void> {
  const sideOf = (item: Control["replies"][number]) => {
    const text = texts.find((candidate) => candidate.focus.some((focus) => focus.id === item.id))!;
    const line = text.transcript.replies[item.reply - 1];
    return { question: line.question, reply: line.text };
  };
  const rated = (verdict: string) => control.replies.filter((item) => item.ulrich === verdict);
  const ulrich: NaturalnessPair[] = rated("bon").flatMap((good) => rated("mauvais").map((bad) => ({ id: `${good.id}>${bad.id}`, first: sideOf(good), second: sideOf(bad) })));
  const sides = (human: boolean) => texts.filter((text) => text.human === human).flatMap((text) => text.transcript.replies
    .filter((line) => line.question.trim() && wordCount(line.text) >= MIN_FILM_WORDS).map((line) => ({ question: line.question, reply: line.text })));
  const film: NaturalnessPair[] = matchByLength(sides(true), sides(false)).map(([first, second], index) => ({ id: `film-${index + 1}`, first, second }));
  const gap = film.reduce((sum, pair) => sum + wordCount(pair.second.reply) - wordCount(pair.first.reply), 0) / film.length;
  const estimate = [...ulrich, ...film].reduce((sum, pair) => sum + pairCost(pair), 0);
  log(`• ${ulrich.length} paires d'Ulrich, ${film.length} paires film / appels (écart moyen ${gap.toFixed(1)} mots) × 2 ordres · juge ${model} · coût annoncé ≈ ${estimate.toFixed(2)} $`);
  if (!paid) { log("✓ Dry-run (défaut) : aucun appel parti."); return; }
  if (estimate > cap!) fail("Estimation au-dessus du plafond.", 2);
  const { results, costUsd, stopped } = await readPairs([...ulrich, ...film], model, cap!, (result) => log(`  ${result.id} · ${result.points ?? "non lu"}${result.errors.length ? ` · ${result.errors.join(" ; ")}` : ""}`));
  const summaryOf = (pairs: NaturalnessPair[]) => summarizePairs(pairs.map((pair) => results.find((result) => result.id === pair.id)?.points ?? null));
  const checks = [
    { label: "Répliques « bon » d'Ulrich contre ses « mauvais »", min: MIN_PAIR_RATE.ulrich, summary: summaryOf(ulrich) },
    { label: "Film contre vrais appels, même longueur", min: MIN_PAIR_RATE.film, summary: summaryOf(film) },
  ];
  const trusted = !stopped && checks.every((check) => check.summary.rate !== null && check.summary.rate >= check.min);
  const sameSide = results.filter((result) => result.readings.every(Boolean) && result.readings[0]!.choice !== "tie" && result.readings[0]!.choice === result.readings[1]!.choice).length;
  const now = new Date().toISOString();
  const write = (file: string, content: string) => { mkdirSync(path.dirname(file), { recursive: true }); writeFileSync(file, content, "utf8"); log(`✓ ${path.relative(process.cwd(), file)}`); };
  write(path.resolve(`output/eval-judge/naturalness-pairs-${now.replace(/[:.]/g, "-")}.json`), `${JSON.stringify({ version: NATURALNESS_PAIRS_VERSION, model, costUsd, trusted, ulrich, film, results }, null, 2)}\n`);
  const percent = (value: number | null) => (value === null ? "–" : `${Math.round(value * 100)} %`);
  const row = ({ label, min, summary }: { label: string; min: number; summary: PairSummary }) =>
    `| ${label} | ${summary.pairs} | ${summary.won} / ${summary.tied} / ${summary.lost} | **${percent(summary.rate)}** | ${summary.interval ? `${percent(summary.interval[0])} à ${percent(summary.interval[1])}` : "–"} | ${percent(min)} |`;
  const report = [
    "# Étalonnage du juge du naturel, deux par deux", "",
    `- Date : ${now.slice(0, 10)} · juge \`${model}\` · consigne \`${NATURALNESS_PAIRS_VERSION}\` (src/services/naturalnessPairs.ts) · coût ${costUsd.toFixed(2)} $.`,
    "- Chaque paire est lue deux fois, côtés échangés ; une préférence qui suit le côté compte pour une égalité. Seuils fixés avant la mesure.",
    `- Film : dialogues dits par Max et Emma, lus en base, texte non recopié ici (dépôt public) ; face à des répliques d'Ava de longueur voisine (${gap.toFixed(1).replace(".", ",")} mot d'écart moyen).`, "",
    `**${trusted ? "Juge utilisable pour comparer" : "Juge pas encore fiable"}**${stopped ? " (passage incomplet)" : ""}.`, "",
    "| Épreuve | Paires | Gagnées / égales / perdues | Taux | Intervalle à 95 % | Seuil |", "|---|---|---|---|---|---|", ...checks.map(row), "",
    `Préférence qui suivait le côté : ${sameSide} paires sur ${results.length}.`, "",
  ].join("\n");
  write(path.resolve(`docs/eval/etalonnage_juge_naturel_paires_${now.slice(0, 10).replace(/-/g, "")}.md`), report);
  process.stdout.write(report);
}

async function main(): Promise<void> {
  const args = readArgs(process.argv.slice(2));
  const control = JSON.parse(readFileSync(path.resolve(args.get("control") ?? "docs/eval/controle_juge_naturel_20261219.json"), "utf8")) as Control;
  if (control.replies.some((item) => !item.ulrich)) fail("Contrôle incomplet : il manque des verdicts d'Ulrich.");
  const repeats = Number(args.get("repeats") ?? 2);
  if (!Number.isInteger(repeats) || repeats < 1) fail("--repeats invalide");
  const cap = args.has("max-cost-usd") ? Number(args.get("max-cost-usd")!.replace(",", ".")) : null;
  const paid = args.has("confirm-cost");
  if (paid && !(cap !== null && cap > 0)) fail("--confirm-cost exige --max-cost-usd (plafond obligatoire).");

  const session = await openEvalSession("sandbox-ulrich");
  const scripted = await scriptedLineTexts();
  const texts: Text[] = [];
  for (const prefix of (args.get("sessions") ?? CALLS).split(",")) {
    const range = uuidRange(prefix) ?? fail(`Session illisible : ${prefix}`);
    const { data, error } = await session.supabase.from("sessions").select("id, environment_id, conversation_log").gte("id", range[0]).lte("id", range[1]).limit(2);
    if (error || data?.length !== 1) fail(`Session ${prefix} introuvable (${error?.message ?? data?.length})`);
    if (data[0].environment_id === "prod") fail("Production refusée.");
    const lines = extractCallLines((Array.isArray(data[0].conversation_log) ? data[0].conversation_log : []) as unknown as ConversationMessage[])
      .filter((line) => line.kind === "opening" || (line.text.trim() && !scripted.has(normalizeTicText(line.text))));
    texts.push({ key: prefix, human: false, transcript: buildNaturalnessTranscript(lines), focus: control.replies.filter((item) => item.session === data[0].id).map(({ id, reply }) => ({ id, reply })) });
  }
  const { data: videos, error } = await session.supabase.from("video_triggers").select("title, transcription").not("transcription", "is", null);
  if (error) fail(`Transcriptions du film illisibles (${error.message})`);
  const transcriptions = new Map((videos ?? []).map((row) => [sceneKey(row.title as string), (row.transcription as string | null) ?? ""]));
  for (const character of ["max", "emma"] as WrittenCharacter[]) {
    const { lines, missing } = buildHumanControl(character, transcriptions);
    if (missing.length) log(`  ⚠ scènes écartées (${character}) : ${missing.join(", ")}`);
    if (!lines.length) fail("Aucune scène du film utilisable.");
    texts.push({ key: `film-${character}`, human: true, transcript: buildNaturalnessTranscript(lines), focus: [] });
  }
  const asked = texts.reduce((sum, text) => sum + text.focus.length, 0);
  if (asked !== control.replies.length) fail(`${asked} répliques de contrôle retrouvées sur ${control.replies.length}.`);

  const { EVAL_DEFAULT_JUDGE_MODEL } = await import("@/services/evalJudgePipeline");
  const model = args.get("judge") ?? EVAL_DEFAULT_JUDGE_MODEL;
  if (args.has("pairs")) { await calibratePairs(texts, control, model, cap, paid); await session.close(); return; }
  const costOf = (text: Text) => judgePromptCost(buildNaturalnessJudgePrompt(text.transcript, text.focus.map((item) => item.reply)));
  const estimate = repeats * texts.reduce((sum, text) => sum + costOf(text), 0);
  for (const text of texts) log(`  ${text.key} · ${text.transcript.replies.length} répliques${text.focus.length ? ` · contrôle ${text.focus.map((item) => `#${item.id}`).join(" ")}` : ""}`);
  log(`• ${texts.length} textes × ${repeats} passages · juge ${model} · consigne ${NATURALNESS_JUDGE_VERSION} · coût annoncé ≈ ${estimate.toFixed(2)} $`);
  if (!paid) { log("✓ Dry-run (défaut) : aucun appel parti."); await session.close(); return; }
  if (estimate > cap!) fail("Estimation au-dessus du plafond.", 2);

  const readings: Array<{ key: string; human: boolean; pass: number } & NaturalnessReading> = [];
  let spent = 0;
  for (let pass = 1; pass <= repeats; pass += 1) {
    for (const text of texts) {
      if (spent + costOf(text) > cap!) fail(`Plafond atteint (${spent.toFixed(3)} $).`, 2);
      const reading = await readNaturalness(text.transcript, model, text.focus.map((item) => item.reply));
      spent += reading.costUsd;
      readings.push({ key: text.key, human: text.human, pass, ...reading });
      log(`  ${reading.verdict ? "" : "✖ "}p${pass} ${text.key} · ${reading.verdict ? JSON.stringify(reading.verdict.scores) : reading.error}`);
    }
  }
  await session.close();

  // distinct_voice is left out: the film is read one character at a time.
  const scores = texts.flatMap((text) => text.transcript.characters.map((character) => {
    const own = readings.filter((item) => item.key === text.key).flatMap((item) => item.verdict?.scores[character] ?? []);
    const mean = (pick: (item: typeof own[number]) => number) => (own.length ? own.reduce((sum, item) => sum + pick(item), 0) / own.length : null);
    return { key: text.key, human: text.human, character, replies: text.transcript.replies.filter((line) => line.character === character).length,
      human_voice: mean((item) => item.sounds_human), surprises: mean((item) => item.surprises), viewpoint: mean((item) => item.own_viewpoint),
      score: mean((item) => (item.sounds_human + item.surprises + item.own_viewpoint) / 3) };
  }));
  const verdicts = control.replies.map((item) => {
    const text = texts.find((candidate) => candidate.focus.some((focus) => focus.id === item.id))!;
    const votes = readings.filter((reading) => reading.key === text.key).flatMap((reading) => reading.verdict?.focus.filter((focus) => focus.reply === item.reply) ?? []);
    const good = votes.filter((vote) => vote.good).length;
    return { id: item.id, human: item.ulrich === "bon", judge: good * 2 === votes.length ? null : good * 2 > votes.length, votes: `${good}/${votes.length}`, reason: votes[0]?.reason ?? "" };
  });
  const numbers = (human: boolean) => scores.filter((item) => item.human === human).flatMap((item) => item.score ?? []);
  const result = readCalibration({
    verdicts, previouslyAgreed: control.replies.filter((item) => item.judge === item.ulrich).map((item) => item.id),
    humanScores: numbers(true), callScores: numbers(false),
  });

  const now = new Date().toISOString();
  const write = (file: string, content: string) => { mkdirSync(path.dirname(file), { recursive: true }); writeFileSync(file, content, "utf8"); log(`✓ ${path.relative(process.cwd(), file)}`); };
  write(path.resolve(`output/eval-judge/naturalness-calibration-${now.replace(/[:.]/g, "-")}.json`), `${JSON.stringify({ version: NATURALNESS_JUDGE_VERSION, model, repeats, costUsd: spent, result, verdicts, scores, readings }, null, 2)}\n`);
  const note = (value: number | null) => (value === null ? "–" : value.toFixed(1).replace(".", ","));
  const word = (value: boolean | null) => (value === null ? "partagé" : value ? "bon" : "mauvais");
  const report = [
    "# Étalonnage du juge du naturel", "",
    `- Date : ${now.slice(0, 10)} · juge \`${model}\` · consigne \`${NATURALNESS_JUDGE_VERSION}\` · ${repeats} passages · coût ${spent.toFixed(2)} $.`,
    `- Seuils fixés avant la mesure : aucun accord perdu, au moins un écart corrigé, film au moins ${MIN_HUMAN_MARGIN} point au-dessus de la moyenne des appels et au-dessus du meilleur.`,
    "- Témoin humain : dialogues du film dits par Max et par Emma, transcriptions vérifiées lues en base, texte non recopié ici (dépôt public).", "",
    `**${result.trusted ? "Juge utilisable" : "Juge pas encore fiable"}** : ${result.agreements} accords sur ${verdicts.length}${result.lost.length ? `, perdus : ${result.lost.join(", ")}` : ""}${result.settled.length ? `, gagnés : ${result.settled.join(", ")}` : ""} ; film ${note(result.humanMean)}, appels ${note(result.callsMean)} (meilleur ${note(result.bestCall)}) ; ${result.separates ? "séparation nette" : "séparation insuffisante"}.`, "",
    "| Réplique | Ulrich | Juge | Passages « bon » | Motif du juge |", "|---|---|---|---|---|",
    ...verdicts.map((item) => `| ${item.id} | ${word(item.human)} | ${word(item.judge)} | ${item.votes} | ${item.reason.replace(/\|/g, "/")} |`), "",
    "| Texte | Personnage | Répliques | Sonne humain | Surprend | Point de vue | Moyenne |", "|---|---|---|---|---|---|---|",
    ...scores.map((item) => `| ${item.human ? "**film**" : `\`${item.key}\``} | ${item.character === "max" ? "Max" : "Emma"} | ${item.replies} | ${note(item.human_voice)} | ${note(item.surprises)} | ${note(item.viewpoint)} | ${note(item.score)} |`), "",
    "Limite : la consigne a été corrigée d'après ces dix répliques ; les accords montrent qu'elle les respecte, pas qu'elle tiendra sur d'autres.", "",
  ].join("\n");
  write(path.resolve(args.get("report") ?? `docs/eval/etalonnage_juge_naturel_${now.slice(0, 10).replace(/-/g, "")}.md`), report);
  process.stdout.write(report);
}

main().then(() => process.exit(0), (error: unknown) => fail(error instanceof Error ? error.stack ?? error.message : String(error)));
