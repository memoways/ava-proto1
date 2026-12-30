/**
 * Model comparison, lot 2 — is the naturalness judge worth trusting?
 *
 * Two checks, with thresholds fixed before measuring:
 * - Ulrich's ten verdicts (`docs/eval/controle_juge_naturel_<date>.json`);
 * - dialogues written and played by people: the film's own scenes, which must score
 *   clearly above the real calls. Their text is never versioned here (public repository):
 *   it is read from `video_triggers.transcription`; only who says which line is kept,
 *   because the transcription's « Voix 1 / Voix 2 » are not always right.
 */
import type { WrittenCharacter } from "@/services/characterSettings";
import type { CallLine } from "./replyTics";

/** M: Max, E: Emma, other letters: someone else, read as the person they are talking to. */
export const HUMAN_SCENES: ReadonlyArray<{ title: string; speakers: string }> = [
  { title: "Max tu devient comme ton père", speakers: "MMEMEMEMEEEE" },
  { title: "Emma ne veut pas que ça lui arrive", speakers: "EMEMEM" },
  { title: "Emma regarde Mona protogyne sur son téléphone", speakers: "MEMMEEMM" },
  { title: "Max et Emma au lit", speakers: "EMEM" },
  { title: "Ava ne se souvient plus si l'homme l'a touché", speakers: "AMMAMAMAMA" },
  { title: "Léo dit qu'ils devraient rationner la nourriture", speakers: "LMMLLMLM" },
  { title: "Emma rassure Ava qui a fait un cauchemar", speakers: "EEEAEEEEA" },
  { title: "Emma apprend que Mona est dans un camps", speakers: "PEP" },
];

/** Titles typed in Notion: accents sometimes decomposed, spaces sometimes doubled. */
export const sceneKey = (title: string) => title.normalize("NFC").replace(/\s+/g, " ").trim().toLocaleLowerCase("fr");

const VOICE = /^Voix \d+ : /;

/** Spoken lines of a transcription, a line without a « Voix » label continuing the previous one. */
export function transcriptionLines(transcription: string): string[] {
  const lines: string[] = [];
  for (const raw of transcription.split(/\r?\n/)) {
    const text = raw.trim();
    if (!text || text.startsWith("[")) continue;
    if (VOICE.test(text)) lines.push(text.replace(VOICE, "").trim());
    else if (lines.length) lines[lines.length - 1] += ` ${text}`;
  }
  return lines;
}

/** One character's side of every scene they speak in, the other people's words as questions. `transcriptions`: by `sceneKey`. */
export function buildHumanControl(character: WrittenCharacter, transcriptions: ReadonlyMap<string, string>): { lines: CallLine[]; missing: string[] } {
  const own = character === "max" ? "M" : "E";
  const lines: CallLine[] = [];
  const missing: string[] = [];
  for (const scene of HUMAN_SCENES.filter((item) => item.speakers.includes(own))) {
    const spoken = transcriptionLines(transcriptions.get(sceneKey(scene.title)) ?? "");
    // A transcription edited since no longer matches its speakers: left out, never guessed.
    if (spoken.length !== scene.speakers.length) { missing.push(scene.title); continue; }
    let question: string[] = [];
    let reply: string[] = [];
    const flush = () => {
      if (!reply.length) return;
      lines.push({ character, kind: "reply", turn: lines.length + 1, timestamp: 0, question: question.join(" "), text: reply.join(" ") });
      question = []; reply = [];
    };
    spoken.forEach((text, index) => {
      if (scene.speakers[index] === own) reply.push(text);
      else { flush(); question.push(text); }
    });
    flush();
  }
  return { lines, missing };
}

export interface ControlVerdict { id: number; human: boolean; judge: boolean | null }

export interface CalibrationResult {
  agreements: number;
  /** Agreements of the previous version that are lost. */
  lost: number[];
  /** Earlier disagreements now settled. */
  settled: number[];
  humanMean: number;
  callsMean: number;
  bestCall: number;
  separates: boolean;
  trusted: boolean;
}

/** The human dialogue must beat the mean of the real calls by this much, and beat the best of them. */
export const MIN_HUMAN_MARGIN = 1;

/** `verdicts`: the judge's majority over its passes (null: tied or silent, never an agreement). */
export function readCalibration(input: {
  verdicts: ControlVerdict[]; previouslyAgreed: number[]; humanScores: number[]; callScores: number[];
}): CalibrationResult {
  const mean = (values: number[]) => (values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0);
  const agreed = input.verdicts.filter((item) => item.judge === item.human).map((item) => item.id);
  const lost = input.previouslyAgreed.filter((id) => !agreed.includes(id));
  const humanMean = mean(input.humanScores);
  const callsMean = mean(input.callScores);
  const bestCall = input.callScores.length ? Math.max(...input.callScores) : 0;
  const separates = input.humanScores.length > 0 && input.callScores.length > 0
    && humanMean - callsMean >= MIN_HUMAN_MARGIN && Math.min(...input.humanScores) > bestCall;
  return {
    agreements: agreed.length, lost, settled: agreed.filter((id) => !input.previouslyAgreed.includes(id)),
    humanMean, callsMean, bestCall, separates,
    trusted: separates && lost.length === 0 && agreed.length > input.previouslyAgreed.length,
  };
}
