/**
 * Benches sign in as a real admin account, whose `proxy-llm` quota (60 calls a
 * minute) also serves that person's live calls: on 11 Dec 2026 three parallel
 * replays filled it and the character answered « ça a coupé ». All bench
 * processes of the repository, every worktree included, share one budget here.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmdirSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

export const BENCH_LLM_CALLS_PER_MINUTE = 30;
const WINDOW_MS = 61_000;
const STALE_LOCK_MS = 10_000;

const sleep = (ms: number, signal?: AbortSignal) => new Promise<void>((resolve, reject) => {
  if (signal?.aborted) return reject(new DOMException("Aborted", "AbortError"));
  const abort = () => { clearTimeout(timer); reject(new DOMException("Aborted", "AbortError")); };
  const timer = setTimeout(() => { signal?.removeEventListener("abort", abort); resolve(); }, ms);
  signal?.addEventListener("abort", abort, { once: true });
});

/** The git common dir is the one place every worktree of this checkout shares. */
function defaultStateFile(): string {
  try {
    const commonDir = execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { encoding: "utf8" }).trim();
    return path.join(commonDir, "ava-bench-llm-calls.json");
  } catch {
    return path.join(tmpdir(), "ava-bench-llm-calls.json");
  }
}

/** Books a slot in the sliding minute, or says how long to wait for one. */
function reserve(file: string, limit: number, now: number): number {
  let calls: number[] = [];
  try {
    const stored: unknown = JSON.parse(readFileSync(file, "utf8"));
    if (Array.isArray(stored)) calls = stored.filter((at): at is number => typeof at === "number" && now - at < WINDOW_MS);
  } catch { /* First call, or unreadable: start empty. */ }
  if (calls.length >= limit) return Math.max(1, calls[calls.length - limit] + WINDOW_MS - now);
  writeFileSync(file, JSON.stringify([...calls, now]));
  return 0;
}

export function createBenchRateGate(options: {
  limit?: number;
  file?: string;
  now?: () => number;
  wait?: (ms: number, signal?: AbortSignal) => Promise<void>;
  log?: (message: string) => void;
} = {}) {
  const asked = options.limit ?? Number(process.env.AVA_BENCH_LLM_PER_MIN);
  const limit = Number.isInteger(asked) && asked > 0 ? asked : BENCH_LLM_CALLS_PER_MINUTE;
  const file = options.file ?? defaultStateFile();
  const lock = `${file}.lock`;
  const now = options.now ?? Date.now;
  const wait = options.wait ?? sleep;
  let announced = 0;
  return async (signal?: AbortSignal): Promise<void> => {
    for (;;) {
      try {
        mkdirSync(lock);
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
        // A killed bench can leave its lock behind.
        try { if (Date.now() - statSync(lock).mtimeMs > STALE_LOCK_MS) rmdirSync(lock); } catch { /* Released meanwhile. */ }
        await wait(20, signal);
        continue;
      }
      let delay: number;
      try { delay = reserve(file, limit, now()); } finally { rmdirSync(lock); }
      if (!delay) return;
      if (now() - announced > WINDOW_MS) {
        announced = now();
        options.log?.(`⏳ Bancs limités à ${limit} appels modèle par minute (le reste du quota est pour les appels en direct) : attente.`);
      }
      await wait(delay, signal);
    }
  };
}

/**
 * Lets a bench take its slots before a character turn starts: the live chain counts everything
 * after that, gate included, in the character's own time limit (8 s, then 2.9 s for the retry).
 * On 19 Dec 2026 four parallel benches lost more than half of their replies that way.
 */
export function withAdvanceBooking(gate: (signal?: AbortSignal) => Promise<void>) {
  let booked = 0;
  return {
    /** Waits until `slots` calls can leave at once. */
    book: async (slots: number): Promise<void> => {
      while (booked < slots) { await gate(); booked += 1; }
    },
    gate: async (signal?: AbortSignal): Promise<void> => {
      if (booked > 0) { booked -= 1; return; }
      await gate(signal);
    },
  };
}
