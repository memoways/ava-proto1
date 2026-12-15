/**
 * One video room at a time, across the calls of a page.
 *
 * Hanging up closes its room in the background so the grid shows at once. The next call asks
 * this gate first: it opens its own room only once every earlier opening and closing is over.
 */

/** Longest the next call waits for the previous room; past it, the call goes on in voice. */
export const PREVIOUS_ROOM_CLOSE_MS = 8_000;

export interface CallRoomGate {
  /** An opening or a closing in progress. A failure counts as over. */
  track(work: Promise<unknown>): void;
  /** True once everything tracked so far is over, false when it takes longer than `timeoutMs`. */
  settled(timeoutMs?: number): Promise<boolean>;
}

export function createCallRoomGate(): CallRoomGate {
  const pending = new Set<Promise<void>>();
  return {
    track(work) {
      const done: Promise<void> = work.then(() => {}, () => {}).then(() => { pending.delete(done); });
      pending.add(done);
    },
    async settled(timeoutMs = PREVIOUS_ROOM_CLOSE_MS) {
      if (pending.size === 0) return true;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const late = new Promise<boolean>((resolve) => { timer = setTimeout(() => resolve(false), timeoutMs); });
      try {
        return await Promise.race([Promise.all([...pending]).then(() => true), late]);
      } finally {
        clearTimeout(timer);
      }
    },
  };
}
