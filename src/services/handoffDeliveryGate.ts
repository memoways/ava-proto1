/**
 * Latency lot 2: a turn's handoff write runs beside the model instead of before it. The gate holds what the
 * model streams (segments, intent, completion) until that write succeeded, then forwards it in order. A failed
 * or refused write (`HandoffConflictError`), or a turn that ends first, drops everything held: nothing of that
 * turn reaches an output. Batch delivery awaits `ready` before rendering.
 */
export interface HandoffDeliveryGate<Event, Saved> {
  /** Settles with the write: the saved snapshot, or its error. Await it before any non-streamed delivery. */
  readonly ready: Promise<Saved>;
  /** Forwards at once when the write succeeded, holds while it runs, drops after a failure or `dispose`. */
  push(event: Event): void;
  /** How long the first held event waited for the write, or null when nothing waited. */
  heldMs(): number | null;
  /** The turn ended: anything still held is dropped and the gate never opens. */
  dispose(): void;
}

/** Abort reason of a turn whose handoff write failed or was refused: a failure, not a cancellation. */
export const HANDOFF_WRITE_FAILED = "handoff-write-failed";

export function createHandoffDeliveryGate<Event, Saved>(write: Promise<Saved>, forward: (event: Event) => void,
  now: () => number = () => performance.now()): HandoffDeliveryGate<Event, Saved> {
  let state: "pending" | "open" | "closed" = "pending";
  let queue: Event[] = [];
  let heldSince: number | null = null;
  let held: number | null = null;
  const ready = write.then(saved => {
    if (state !== "pending") return saved;
    if (heldSince !== null) held = Math.max(0, now() - heldSince);
    const waiting = queue;
    queue = [];
    for (const event of waiting) forward(event);
    state = "open";
    return saved;
  }, error => {
    if (state === "pending") { state = "closed"; queue = []; }
    throw error;
  });
  ready.catch(() => {});
  return {
    ready,
    push(event) {
      if (state === "open") forward(event);
      else if (state === "pending") { heldSince ??= now(); queue.push(event); }
    },
    heldMs: () => held,
    dispose() { if (state === "pending") { state = "closed"; queue = []; } },
  };
}
