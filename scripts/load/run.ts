/**
 * Load test of audit lot A2: 1, 5, 10 then 20 callers on sandbox-ulrich, never on production.
 *
 *   npm run load:plan                    plan and cost only, no network (default)
 *   npm run load:run -- --paliers 1,5    real calls, in a terminal, each tier confirmed by hand
 *
 * Options: `--paliers 1,5,10,20` (`10v` : 8 voices and 2 human videos), `--deja-depense 3.20` (dollars already spent by earlier runs of the lot).
 * The invitation password is typed hidden, or read from AVA_LOAD_INVITATION_CODE; it is never written.
 * Results: `output/load/<date>/` (ignored by git): technical events and one Markdown table, no conversation text.
 */
import { fork, type ChildProcess } from "node:child_process";
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline";
import {
  BUDGET_CAP_USD, CostMeter, estimateTier, LOAD_ENVIRONMENT, parseTiers, planLines, reportMarkdown, summarizeTier, tierLabel, UNIT_COSTS, usd,
  type FromPlayer, type LoadEvent, type Tier, type TierSummary, type ToPlayer,
} from "./core";

const say = (message = "") => process.stdout.write(`${message}\n`);
const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function option(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  const value = process.argv.find((arg) => arg.startsWith(`--${name}=`));
  return value ? value.slice(name.length + 3) : index >= 0 ? process.argv[index + 1] : undefined;
}

function ask(question: string, hidden = false): Promise<string> {
  return new Promise((resolve) => {
    const prompt = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    // Readline clears its own line when it starts: the question stays on the line above.
    process.stdout.write(`${question}\n`);
    // Readline echoes through this method: silent, the password never reaches the screen or the scrollback.
    if (hidden) (prompt as unknown as { _writeToOutput: (text: string) => void })._writeToOutput = () => {};
    // Ctrl+C while waiting for an answer: an empty answer, and the run stops as for any other Ctrl+C.
    prompt.on("SIGINT", () => { prompt.close(); say(); stopAll("demandé au clavier"); resolve(""); });
    prompt.question(hidden ? "" : "> ", (answer) => { prompt.close(); if (hidden) say(); resolve(answer.trim()); });
  });
}

interface Player {
  id: number;
  child: ChildProcess;
  ready: boolean;
  tierDone: number | null;
}

const tiers = parseTiers(option("paliers"));
const alreadySpent = Number(option("deja-depense") ?? 0);
const live = process.argv.includes("--live");
const meter = new CostMeter();
meter.addFixed(alreadySpent);

const players: Player[] = [];
const rows: Array<{ tier: Tier; summary: TierSummary; stopped: string | null }> = [];
let events: LoadEvent[] = [];
let stopReason: string | null = null;
let fatal: string | null = null;
let activePlayers = 0;
let outDir = "";

const tell = (player: Player, message: ToPlayer) => { if (player.child.connected) player.child.send(message); };

function stopAll(reason: string): void {
  if (stopReason) return;
  stopReason = reason;
  say(`\n■ Arrêt : ${reason}. Les places sont libérées et les parties fermées.`);
  for (const player of players) tell(player, { type: "stop" });
}

function onEvent(event: LoadEvent): void {
  events.push(event);
  appendFileSync(path.join(outDir, "events.jsonl"), `${JSON.stringify(event)}\n`);
  if (event.kind !== "cost") return;
  meter.set(event.id, event.usd);
  if (activePlayers > 0 && meter.mustStop(activePlayers)) stopAll(`plafond de ${usd(BUDGET_CAP_USD)} presque atteint (${usd(meter.total)})`);
}

/** One process, loaded and identified. Resolves to the reason when it could not be. */
function addPlayer(id: number, invitationId: string, code: string): Promise<string | null> {
  const child = fork(path.resolve("node_modules/vite-node/vite-node.mjs"),
    ["--config", "scripts/eval-judge/vite.config.ts", "scripts/load/player.ts"],
    { stdio: ["ignore", "ignore", "ignore", "ipc"], env: { ...process.env, AVA_LOAD_INVITATION_CODE: "" } });
  const player: Player = { id, child, ready: false, tierDone: null };
  players[id - 1] = player;
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve("délai de 90 s dépassé"), 90_000);
    const settle = (reason: string | null) => { clearTimeout(timer); resolve(reason); };
    child.on("message", (message: FromPlayer) => {
      if (message.type === "loaded") tell(player, { type: "init", player: id, invitationId, code });
      else if (message.type === "ready") { player.ready = true; settle(null); }
      else if (message.type === "init_failed") settle(message.error);
      else if (message.type === "fatal") { fatal ??= message.error; stopAll(message.error); settle(message.error); }
      else if (message.type === "done") player.tierDone = message.tier;
      else if (message.type === "event") onEvent(message.event);
    });
    child.on("exit", () => { player.ready = false; player.tierDone = Infinity; settle("processus arrêté"); });
  });
}

async function runTier(tier: Tier, invitationId: string, code: string): Promise<void> {
  // One player too many on the last tier: it must be refused, and never speaks.
  const needed = tier.simulated + (tier.humanVideos ? 1 : 0);
  events = [];
  for (let id = 1; id <= needed && !stopReason; id += 1) {
    // A player whose process has gone is replaced, or the tier would wait for it until the watchdog.
    if (players[id - 1]?.child.connected) continue;
    const reason = await addPlayer(id, invitationId, code);
    say(reason ? `  ✖ joueur ${id} : ${reason}` : `  ✓ joueur ${id} prêt`);
    if (reason) { fatal ??= `joueur ${id} non prêt (${reason})`; stopReason ??= fatal; }
  }
  if (stopReason) return;

  activePlayers = tier.simulated;
  // The video minutes are reserved at the start, so the running cap sees them.
  if (tier.humanVideos) meter.addFixed(tier.humanVideos * tier.minutes * UNIT_COSTS.videoMinute);
  const durationMs = tier.minutes * 60_000;
  const team = players.slice(0, needed);
  team.forEach((player, index) => {
    const witness = index >= tier.simulated;
    player.tierDone = null;
    tell(player, { type: "start", tier: tier.size, minutes: tier.minutes, witness,
      // Arrivals spread over ten seconds; the extra player comes once every place is taken.
      delayMs: witness ? 40_000 : Math.round((index / tier.simulated) * 10_000) });
  });
  if (tier.humanVideos) say("\n  ☎ Tu peux lancer tes 2 appels vidéo maintenant (un appareil par station).\n");
  const startedAt = Date.now();
  let nextNews = startedAt + 30_000;
  while (team.some((player) => player.tierDone === null)) {
    await sleep(500);
    if (Date.now() >= nextNews && !stopReason) {
      const summary = summarizeTier(events);
      say(`  ${Math.round((Date.now() - startedAt) / 1000)} s · ${summary.turns} tours · premier son médian ${summary.firstSound.medianMs ?? "—"} ms · ${summary.requestErrors} erreurs · ${summary.rateLimited} refus 429 · ${usd(meter.total)}`);
      nextNews += 30_000;
    }
    if (Date.now() - startedAt > durationMs + 120_000) {
      stopAll("le palier ne se termine pas");
      // Up to 20 s for the players to release their seats before the run ends.
      for (let waited = 0; waited < 40 && team.some((player) => player.tierDone === null); waited += 1) await sleep(500);
      break;
    }
  }
  activePlayers = 0;
  if (!stopReason) {
    say("  Fin des appels. J'attends 75 s les coûts réels, que l'app demande 15, 30 puis 60 s après chaque réponse…");
    for (let waited = 0; waited < 75 && !stopReason; waited += 1) await sleep(1_000);
  }
}

async function main(): Promise<void> {
  if (!Number.isFinite(alreadySpent) || alreadySpent < 0) throw new Error("--deja-depense attend un montant en dollars.");
  say(`Essai de charge d'Ava sur ${LOAD_ENVIRONMENT} (même base, mêmes fonctions et mêmes forfaits que la production)\n`);
  for (const line of planLines(tiers)) say(`  ${line}`);
  if (alreadySpent) say(`  Déjà dépensé : ${usd(alreadySpent)}`);
  if (!live) { say("\nPlan seulement : aucun appel, aucune dépense. Lancement réel : npm run load:run"); return; }
  if (!process.stdin.isTTY) throw new Error("Lancement réel : à faire dans un terminal, chaque palier est confirmé à la main.");

  const invitationId = option("invitation") ?? await ask("\nIdentifiant de l'invitation (ou son lien) :");
  const id = invitationId.match(/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/i)?.[0];
  if (!id) throw new Error("Identifiant d'invitation introuvable dans cette réponse.");
  const code = process.env.AVA_LOAD_INVITATION_CODE || await ask("Mot de passe de l'invitation (rien ne s'affiche pendant la saisie), puis Entrée :", true);
  if (!code) throw new Error("Mot de passe vide.");

  outDir = path.resolve("output/load", new Date().toISOString().replace(/[:.]/g, "-"));
  mkdirSync(outDir, { recursive: true });
  process.on("SIGINT", () => stopAll("demandé au clavier"));

  for (const tier of tiers) {
    const estimate = estimateTier(tier);
    say(`\n— Palier ${tierLabel(tier)} : environ ${usd(estimate.expected)}, au plus ${usd(estimate.high)}. Déjà dépensé : ${usd(meter.total)} sur ${usd(BUDGET_CAP_USD)}.`);
    if (!meter.canStart(estimate)) { say("  Ce palier pourrait dépasser le plafond : il n'est pas lancé."); break; }
    if ((await ask("  Tape « oui » pour le lancer :")).toLowerCase() !== "oui" || stopReason) { say("  Palier non lancé."); break; }
    const startedAt = new Date();
    await runTier(tier, id, code);
    const summary = summarizeTier(events);
    rows.push({ tier, summary, stopped: stopReason });
    writeFileSync(path.join(outDir, `palier-${tierLabel(tier)}.json`), `${JSON.stringify({ tier, startedAt, endedAt: new Date(), stopped: stopReason,
      sessions: events.flatMap((event) => event.kind === "session" ? [event.sessionId] : []), summary }, null, 2)}\n`);
    writeFileSync(path.join(outDir, "rapport.md"), reportMarkdown(rows));
    say(`\n${reportMarkdown([{ tier, summary, stopped: stopReason }])}`);
    if (stopReason) break;
  }
  say(`Dépense comptée : ${usd(meter.total)}. Résultats : ${path.relative(process.cwd(), outDir)}`);
}

main().catch((error) => { say(`✖ ${error instanceof Error ? error.message : String(error)}`); process.exitCode = 1; })
  .finally(async () => {
    for (const player of players) tell(player, { type: "exit" });
    if (fatal) process.exitCode = 1;
    // Each player leaves once its seat is released (15 s at most).
    const alive = () => players.some((player) => player.child.exitCode === null && player.child.signalCode === null);
    for (let waited = 0; waited < 32 && alive(); waited += 1) await sleep(500);
    process.exit(process.exitCode ?? 0);
  });
