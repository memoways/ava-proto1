/**
 * S1 lot 1 — faithful replay of a recorded call.
 *
 * Pure reconstruction, turn by turn, of what `processPRD4Turn` received during a
 * real call, read only from what the session recorded: `conversation_log` (player
 * words, receipts, ids of the souvenirs sent in `pipeline.prompt`),
 * `gm_post_turn_log` (GM text handed to the character at that turn in `injected`,
 * radar state played, published configuration, memory deltas with their write
 * time) and the session snapshot (`character_speech_runtime`).
 *
 * Every input carries a status: `recorded` (read as is), `rebuilt` (derived from
 * recorded values by the same rules as the live call), `approximate` (derived,
 * but the timing of a background write leaves a doubt), `missing` (not recorded:
 * the replay plays without it and says so) or `current` (the live value of today:
 * code under test, sheet, settings). Nothing is invented.
 *
 * Inventory of the inputs: docs/plan_banc_conversation.md.
 */
import { isWrittenCharacter, type WrittenCharacter } from "@/services/characterSettings";
import { projectDeliveredConversation } from "@/services/responseDelivery";
import { createEmptyConversationMemory, mergeConversationMemory } from "@/services/conversationMemoryV1";
import { sliceConversationForCharacter } from "@/services/characterConversation";
import { detectReplyTics, splitTicSentences, type ReplyTicKey } from "@/services/replyTics";
import { countWords } from "@/services/speechPace";
import type { ConversationMessage, ExperienceDirectorConfig, GmInjectedToCharacter, PRD4PostTurnEvaluation } from "@/types";
import type { ConversationMemoryV1 } from "@/types/conversationMemory";

export const CALL_REPLAY_VERSION = "2026-12-04.1";

/** A GM write this close to the start of the next turn may or may not have been read by it. */
export const MEMORY_RACE_WINDOW_MS = 1_500;

export type ReplayInputStatus = "recorded" | "rebuilt" | "approximate" | "missing" | "current";

export const REPLAY_STATUS_LABELS: Record<ReplayInputStatus, string> = {
  recorded: "enregistré",
  rebuilt: "reconstruit",
  approximate: "approché",
  missing: "absent",
  current: "actuel",
};

export interface ReplayInputNote {
  key: string;
  status: ReplayInputStatus;
  detail: string;
}

/** The columns of `sessions` the replay reads. */
export interface RecordedCall {
  id: string;
  environment_id: string;
  started_at: string;
  conversation_log: unknown;
  gm_post_turn_log: unknown;
  has_seen_film?: string | null;
  user_posture_raw?: string | null;
  orchestration_version_id?: string | null;
  character_prompt_versions?: Record<string, string> | null;
  character_speech_runtime?: Record<string, {
    rugosite?: number;
    settings_version?: string;
    environment_id?: string;
    state_profile?: unknown;
  }> | null;
  output_mode?: string | null;
}

export interface RecordedSummary {
  character_key: string;
  summary: string;
  last_turn: number;
  updated_at: string;
}

export interface ReplayTurnInput {
  /** Global player turn, as the live call numbered it (GM log `turn_index`). */
  turn: number;
  character: WrittenCharacter;
  /** Time the player's sentence was recorded: start of the live turn. */
  startedAt: number;
  userMessage: string;
  /** Call log before the player's sentence, receipts included (the orchestrator projects it). */
  history: ConversationMessage[];
  original: { generated: string; heard: string; status: string | null };
  souvenirIds: string[] | null;
  injected: GmInjectedToCharacter;
  characterStateUsed: Record<string, number> | null;
  memory: ConversationMemoryV1;
  recentSpeechStates: Array<string | null>;
  timeElapsedSeconds: number;
  director: { versionId: string | null; config: ExperienceDirectorConfig | null } | null;
  summary: { summary: string; lastTurn: number } | null;
  /** Relationship tier the live turn logged (to check the rebuilt memory). */
  loggedTier: string | null;
  notes: ReplayInputNote[];
}

const asArray = <T>(value: unknown): T[] => (Array.isArray(value) ? value as T[] : []);
const time = (value: unknown) => (typeof value === "string" ? Date.parse(value) : NaN);

function gmEntries(call: RecordedCall): PRD4PostTurnEvaluation[] {
  return asArray<PRD4PostTurnEvaluation>(call.gm_post_turn_log)
    .filter((entry) => entry && typeof entry.turn_index === "number")
    .sort((a, b) => (time(a.created_at) || 0) - (time(b.created_at) || 0));
}

/** GM entries whose write finished before `at` (they could be read by a turn started then). */
function entriesBefore(entries: PRD4PostTurnEvaluation[], turn: number, at: number) {
  const before: PRD4PostTurnEvaluation[] = [];
  const late: number[] = [];
  const race: number[] = [];
  for (const entry of entries) {
    if ((entry.turn_index ?? 0) >= turn) continue;
    const written = time(entry.created_at);
    if (!Number.isFinite(written)) { race.push(entry.turn_index!); continue; }
    if (Math.abs(written - at) <= MEMORY_RACE_WINDOW_MS) race.push(entry.turn_index!);
    if (written <= at) before.push(entry);
    else late.push(entry.turn_index!);
  }
  return { before, late, race };
}

/**
 * Structured memory read at the start of `turn`: deltas of the executed GM
 * entries written before it, merged in write order with the live merge rule.
 * The session never kept the full memory per turn, only these deltas.
 */
export function rebuildMemoryAtTurn(
  entries: PRD4PostTurnEvaluation[],
  turn: number,
  startedAt: number,
  /** Player sentence per turn: a name already set changes only on the player's explicit correction (S5 lot 2). */
  playerMessages?: ReadonlyMap<number, string>,
) {
  const { before, late, race } = entriesBefore(entries, turn, startedAt);
  let memory = createEmptyConversationMemory();
  const applied: number[] = [];
  for (const entry of before) {
    if (entry.execution_status && entry.execution_status !== "executed") continue;
    if (!entry.memory_delta || !entry.character_key) continue;
    const next = mergeConversationMemory(memory, entry.memory_delta, entry.turn_index!, entry.character_key, {
      playerMessage: playerMessages?.get(entry.turn_index!) ?? null,
    });
    if (next.lastTurn !== memory.lastTurn) applied.push(entry.turn_index!);
    memory = next;
  }
  return { memory, applied, late, race };
}

function elapsedAt(log: ConversationMessage[], index: number): number {
  let origin = log[0]?.timestamp ?? log[index]?.timestamp ?? 0;
  for (let i = index; i >= 0; i -= 1) {
    const start = (log[i] as ConversationMessage & { callStart?: { startedAt?: number } }).callStart?.startedAt;
    if (typeof start === "number") { origin = start; break; }
  }
  return Math.max(0, Math.round(((log[index]?.timestamp ?? origin) - origin) / 1000));
}

function summaryAt(summary: RecordedSummary | null, turn: number, startedAt: number, summaryEvery: number) {
  if (!summary) return { value: null, note: { key: "summary", status: "recorded" as const, detail: "aucun résumé de session" } };
  if (time(summary.updated_at) <= startedAt) {
    return { value: { summary: summary.summary, lastTurn: summary.last_turn }, note: { key: "summary", status: "recorded" as const, detail: `résumé écrit avant ce tour (jusqu'au tour ${summary.last_turn})` } };
  }
  if (summaryEvery <= 0 || turn <= summaryEvery) {
    return { value: null, note: { key: "summary", status: "rebuilt" as const, detail: "aucun résumé ne pouvait exister à ce tour" } };
  }
  return { value: null, note: { key: "summary", status: "missing" as const, detail: "le résumé lu à ce tour a été réécrit depuis (seul le dernier est gardé) : rejoué sans résumé" } };
}

/** Player turns of one call that produced a character reply (openings and lines without a turn are skipped). */
export function buildReplayTurns(call: RecordedCall, options: { summaries?: RecordedSummary[]; summaryEvery?: number } = {}): ReplayTurnInput[] {
  const log = asArray<ConversationMessage>(call.conversation_log);
  const entries = gmEntries(call);
  const turns: ReplayTurnInput[] = [];
  const playerMessages = new Map<number, string>();
  let userTurns = 0;
  let lastUser = -1;
  for (let index = 0; index < log.length; index += 1) {
    const message = log[index];
    if (message.role === "user") {
      userTurns += 1; lastUser = index;
      playerMessages.set(userTurns, [playerMessages.get(userTurns), message.content].filter(Boolean).join(" "));
      continue;
    }
    const pipeline = (message as ConversationMessage & { pipeline?: { prompt?: { souvenirs?: string[] } } }).pipeline;
    if (!pipeline || lastUser < 0) continue;
    // The measurement tools know Max and Emma only: a turn of Ava or Léo is left out, never read as theirs.
    const character = message.role;
    if (!isWrittenCharacter(character)) continue;
    const turn = message.delivery?.turnIndex ?? userTurns;
    const startedAt = log[lastUser].timestamp;
    const notes: ReplayInputNote[] = [];
    const entry = entries.find((candidate) => candidate.turn_index === turn && candidate.character_key === character) ?? null;

    // GM text handed to the character at this turn.
    let injected: GmInjectedToCharacter = { text: "", speechState: null, topicsCovered: [] };
    if (entry?.injected) {
      injected = entry.injected;
      notes.push({ key: "gm_injected", status: "recorded", detail: entry.injected.text ? "consigne du Game Master reçue à ce tour" : "aucune consigne reçue à ce tour" });
    } else {
      const { before } = entriesBefore(entries, turn, startedAt);
      const previous = [...before].reverse().find((item) => item.character_key === character);
      if (previous && previous.execution_status === "executed" && previous.speech_guidance !== "off" && previous.gm_mode !== "off" && previous.gm_mode !== "light") {
        const topics: string[] = [];
        for (const item of before) for (const topic of item.execution_status === "executed" ? item.topics_covered ?? [] : []) {
          if (topic?.trim() && !topics.some((known) => known.toLowerCase() === topic.trim().toLowerCase())) topics.push(topic.trim());
        }
        injected = { text: previous.next_turn_guidance?.trim() ?? "", speechState: previous.next_speech_state ?? null, topicsCovered: topics.slice(-24) };
        const close = Math.abs(time(previous.created_at) - startedAt) <= MEMORY_RACE_WINDOW_MS;
        notes.push({ key: "gm_injected", status: close ? "approximate" : "rebuilt", detail: `pas d'entrée du Game Master pour ce tour : consigne du tour ${previous.turn_index}, écrite ${close ? `à moins de ${MEMORY_RACE_WINDOW_MS / 1000} s du début : reçue ou non` : "avant ce tour"}` });
      } else {
        notes.push({ key: "gm_injected", status: entries.length ? "rebuilt" : "missing", detail: entries.length ? "aucune consigne écrite avant ce tour" : "journal du Game Master vide" });
      }
    }

    // Radar state played.
    let characterStateUsed: Record<string, number> | null = null;
    if (entry && "character_state_used" in entry) {
      characterStateUsed = (entry.character_state_used ?? null) as Record<string, number> | null;
      notes.push({ key: "character_state", status: "recorded", detail: characterStateUsed ? "état du personnage joué à ce tour" : "aucun état à ce tour" });
    } else {
      const { before } = entriesBefore(entries, turn, startedAt);
      const previous = [...before].reverse().find((item) => item.character_key === character && item.character_state_after);
      characterStateUsed = (previous?.character_state_after ?? null) as Record<string, number> | null;
      notes.push({ key: "character_state", status: "rebuilt", detail: previous ? `état après le tour ${previous.turn_index}` : "état initial de la fiche" });
    }

    // Structured memory, rebuilt from the deltas.
    const memory = rebuildMemoryAtTurn(entries, turn, startedAt, playerMessages);
    const memoryDetail = [
      memory.applied.length ? `deltas des tours ${memory.applied.join(", ")}` : "mémoire vide",
      memory.late.length ? `tours ${memory.late.join(", ")} écrits après le début du tour, écartés` : "",
    ].filter(Boolean).join(" ; ");
    notes.push(memory.race.length
      ? { key: "memory", status: "approximate", detail: `${memoryDetail} ; écriture du tour ${memory.race.join(", ")} à moins de ${MEMORY_RACE_WINDOW_MS / 1000} s du début : lue ou non` }
      : { key: "memory", status: "rebuilt", detail: memoryDetail });

    // Recent speech states (two last played, newest first), as the speech runtime returns them.
    const { before } = entriesBefore(entries, turn, startedAt);
    const recentSpeechStates = [...before].reverse()
      .filter((item) => item.character_key === character && "speech_state_played" in item)
      .slice(0, 2).map((item) => item.speech_state_played ?? null);
    notes.push({ key: "speech_states", status: "rebuilt", detail: recentSpeechStates.length ? `états joués : ${recentSpeechStates.map((state) => state ?? "aucun").join(", ")}` : "aucun état joué avant" });

    // Published configuration pinned to the call.
    const sameVersion = (item: PRD4PostTurnEvaluation) => item.orchestration_config && (!call.orchestration_version_id || item.orchestration_version_id === call.orchestration_version_id);
    const configEntry = entry && sameVersion(entry) ? entry : entries.find(sameVersion) ?? null;
    const director = configEntry ? { versionId: configEntry.orchestration_version_id ?? null, config: configEntry.orchestration_config ?? null } : null;
    notes.push(director
      ? { key: "director", status: configEntry === entry ? "recorded" : "rebuilt", detail: `configuration publiée ${director.versionId?.slice(0, 8) ?? "?"}${configEntry === entry ? "" : ` (lue au tour ${configEntry!.turn_index})`}` }
      : { key: "director", status: "missing", detail: "configuration publiée absente du journal : à relire par sa version" });

    // Souvenirs sent whole.
    const souvenirIds = Array.isArray(pipeline.prompt?.souvenirs) ? [...pipeline.prompt!.souvenirs!] : null;
    notes.push(souvenirIds
      ? { key: "souvenirs", status: "recorded", detail: `${souvenirIds.length} souvenir${souvenirIds.length > 1 ? "s" : ""} envoyé${souvenirIds.length > 1 ? "s" : ""}` }
      : { key: "souvenirs", status: "missing", detail: "souvenirs envoyés non enregistrés (journal antérieur au 23 novembre ?)" });

    const summary = summaryAt((options.summaries ?? []).find((item) => item.character_key === character) ?? null, turn, startedAt, options.summaryEvery ?? 0);
    notes.push(summary.note);

    const heard = projectDeliveredConversation([message]).at(0)?.content ?? "";
    turns.push({
      turn, character, startedAt,
      userMessage: log[lastUser].content,
      history: sliceConversationForCharacter(log.slice(0, lastUser), character),
      original: { generated: message.delivery?.generated ?? message.content, heard, status: message.delivery?.status ?? null },
      souvenirIds, injected, characterStateUsed, memory: memory.memory, recentSpeechStates,
      timeElapsedSeconds: elapsedAt(log, lastUser), director, summary: summary.value,
      loggedTier: entry?.speech_relationship_tier ?? null,
      notes,
    });
    lastUser = -1;
  }
  return turns;
}

// ------------------------------------------------------------------ measure

export interface ReplyMeasure {
  words: number;
  sentences: number;
  tics: ReplyTicKey[];
  /** Sentences of this reply already said by the character earlier in the call. */
  repeated: string[];
}

const comparable = (value: string) => value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
  .replace(/[’']/g, " ").replace(/[^a-z0-9]+/g, " ").trim();

/** Length, tics (`replyTics.ts`) and sentences already said earlier in the call (heard replies). */
export function measureReply(text: string, question: string, previousReplies: string[]): ReplyMeasure {
  const sentences = splitTicSentences(text);
  const earlier = new Set(previousReplies.flatMap(splitTicSentences).map(comparable).filter((value) => value.split(" ").length >= 4));
  return {
    words: countWords(text),
    sentences: sentences.length,
    tics: detectReplyTics({ text, question, previousReplies }).tics,
    repeated: sentences.filter((sentence) => earlier.has(comparable(sentence))),
  };
}

/** Heard replies of the character before this turn (the repetition reference). */
export function previousHeardReplies(turn: ReplayTurnInput): string[] {
  return projectDeliveredConversation(turn.history)
    .filter((message) => message.role === turn.character)
    .map((message) => message.content);
}

// ------------------------------------------------------------------ report

export interface ReplayedTurn {
  turn: number;
  character: WrittenCharacter;
  question: string;
  original: { text: string; status: string | null; measure: ReplyMeasure };
  replays: Array<{ text: string; error: string | null; measure: ReplyMeasure; souvenirs: string[] | null; injectedMatches: boolean | null }>;
  souvenirs: Array<{ id: string; label: string | null; found: boolean }>;
  loggedTier: string | null;
  /** Tier rebuilt from the replayed memory with the live rules (same as the logged one when the memory is right). */
  rebuiltTier: string | null;
  notes: ReplayInputNote[];
}

export interface CallReplayReport {
  session: string;
  env: string;
  startedAt: string;
  playEnv: string;
  codeSha: string | null;
  date: string;
  dryRun: boolean;
  costUsd: number | null;
  estimateUsd: number;
  differences: string[];
  turns: ReplayedTurn[];
}

const quote = (text: string) => text.trim() ? text.trim().split(/\n+/).map((line) => `> ${line}`).join("\n") : "> _(vide)_";
const ticList = (tics: ReplyTicKey[]) => tics.length ? tics.join(", ") : "aucun";

/** Inventory of the inputs, one line per key across the turns. */
export function summarizeInputs(turns: Array<{ turn: number; notes: ReplayInputNote[] }>): Array<{ key: string; counts: Partial<Record<ReplayInputStatus, number>>; turns: string }> {
  const keys = [...new Set(turns.flatMap((turn) => turn.notes.map((note) => note.key)))];
  return keys.map((key) => {
    const counts: Partial<Record<ReplayInputStatus, number>> = {};
    const flagged: number[] = [];
    for (const turn of turns) for (const note of turn.notes.filter((item) => item.key === key)) {
      counts[note.status] = (counts[note.status] ?? 0) + 1;
      if (note.status === "approximate" || note.status === "missing") flagged.push(turn.turn);
    }
    return { key, counts, turns: flagged.join(", ") };
  });
}

export const INPUT_LABELS: Record<string, string> = {
  gm_injected: "Consigne du Game Master",
  character_state: "État du personnage (radar)",
  memory: "Mémoire structurée",
  speech_states: "États de parole récents",
  director: "Configuration publiée",
  souvenirs: "Souvenirs envoyés",
  summary: "Résumé de session",
  speech_runtime: "Réglage de parole (instantané)",
  souvenirs_text: "Texte des souvenirs",
};

export function formatCallReplayReport(report: CallReplayReport): string {
  const lines: string[] = [
    `# Rejeu d'appel — session \`${report.session.slice(0, 8)}\` (${report.env})`,
    "",
    `Date : ${report.date} · appel du ${report.startedAt.slice(0, 16).replace("T", " ")} UTC · rejoué sur \`${report.playEnv}\` avec le code \`${report.codeSha ?? "local"}\` · ${CALL_REPLAY_VERSION}`,
    report.dryRun
      ? `Simulation : aucun appel de modèle ; coût annoncé ≈ ${report.estimateUsd.toFixed(3)} $.`
      : `Coût : ${report.costUsd === null ? "inconnu" : `${report.costUsd.toFixed(4)} $`} (annoncé ≈ ${report.estimateUsd.toFixed(3)} $). Game Master jamais appelé, aucune nouvelle recherche de souvenirs.`,
    "",
    "## Entrées du rejeu",
    "",
    "| Entrée | Statuts | Tours à surveiller |",
    "|---|---|---|",
    ...summarizeInputs(report.turns).map((row) => `| ${INPUT_LABELS[row.key] ?? row.key} | ${Object.entries(row.counts).map(([status, count]) => `${REPLAY_STATUS_LABELS[status as ReplayInputStatus]} ${count}`).join(", ")} | ${row.turns || "—"} |`),
    "",
    "Pris dans l'état actuel (et non tel qu'à l'appel) :",
    ...report.differences.map((item) => `- ${item}`),
    "",
  ];
  if (!report.dryRun && report.turns.some((turn) => turn.replays.length)) {
    const replies = report.turns.flatMap((turn) => turn.replays.map((replay) => ({ turn, replay })));
    const avg = (values: number[]) => values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length) : 0;
    const count = (pick: (measure: ReplyMeasure) => number) => ({
      original: report.turns.reduce((sum, turn) => sum + pick(turn.original.measure), 0),
      replay: replies.reduce((sum, item) => sum + pick(item.replay.measure), 0) / Math.max(1, replies.length / Math.max(1, report.turns.length)),
    });
    const tics = count((measure) => measure.tics.length);
    const repeated = count((measure) => measure.repeated.length);
    lines.push(
      "## Synthèse",
      "",
      "| | Origine | Rejeu |",
      "|---|---|---|",
      `| Mots par réplique (moyenne) | ${avg(report.turns.map((turn) => turn.original.measure.words))} | ${avg(replies.map((item) => item.replay.measure.words))} |`,
      `| Phrases par réplique (moyenne) | ${avg(report.turns.map((turn) => turn.original.measure.sentences))} | ${avg(replies.map((item) => item.replay.measure.sentences))} |`,
      `| Tics (total, par passage) | ${tics.original} | ${tics.replay.toFixed(1)} |`,
      `| Phrases déjà dites (total, par passage) | ${repeated.original} | ${repeated.replay.toFixed(1)} |`,
      `| Répliques en échec | — | ${replies.filter((item) => item.replay.error).length} |`,
      "",
    );
  }
  lines.push("## Tour par tour", "");
  for (const turn of report.turns) {
    lines.push(`### Tour ${turn.turn} · ${turn.character === "max" ? "Max" : "Emma"}`, "", "Joueur :", quote(turn.question), "");
    lines.push(`Palier de relation : ${turn.rebuiltTier ?? "?"} (enregistré : ${turn.loggedTier ?? "absent"})${turn.rebuiltTier && turn.loggedTier && turn.rebuiltTier !== turn.loggedTier ? " ⚠ différent" : ""}`);
    lines.push(`Souvenirs : ${turn.souvenirs.length ? turn.souvenirs.map((item) => `${item.label ?? item.id.slice(0, 8)}${item.found ? "" : " (introuvable)"}`).join(", ") : "aucun"}`);
    lines.push(`Entrées : ${turn.notes.map((note) => `${INPUT_LABELS[note.key] ?? note.key} ${REPLAY_STATUS_LABELS[note.status]} (${note.detail})`).join(" ; ")}`, "");
    lines.push(`Origine${turn.original.status && turn.original.status !== "completed" ? ` (${turn.original.status})` : ""} — ${turn.original.measure.words} mots, ${turn.original.measure.sentences} phrases, tics : ${ticList(turn.original.measure.tics)}${turn.original.measure.repeated.length ? `, déjà dit : ${turn.original.measure.repeated.length}` : ""}`, quote(turn.original.text), "");
    turn.replays.forEach((replay, index) => {
      const check = replay.injectedMatches === false ? " · ⚠ consigne du Game Master différente de l'origine" : "";
      lines.push(`Rejeu${turn.replays.length > 1 ? ` ${index + 1}` : ""}${replay.error ? ` ✖ ${replay.error}` : ""} — ${replay.measure.words} mots, ${replay.measure.sentences} phrases, tics : ${ticList(replay.measure.tics)}${replay.measure.repeated.length ? `, déjà dit : ${replay.measure.repeated.length}` : ""}${check}`, quote(replay.text), "");
    });
  }
  return `${lines.join("\n").replace(/\n{3,}/g, "\n\n").trim()}\n`;
}
