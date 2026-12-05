/**
 * « Film pas vu » : on one reply, a film extract and a transformed video are chosen in parallel.
 * The extract has priority: the transformed video waits for this claim before taking the screen.
 */
export interface ExtractTurnClaim {
  /** True once an extract takes the screen on this turn, false once none will. */
  readonly claimed: Promise<boolean>;
  /** The first call wins; later calls are ignored. */
  settle(taken: boolean): void;
}

export function createExtractTurnClaim(extractsEnabled: boolean): ExtractTurnClaim {
  let resolve: (taken: boolean) => void = () => {};
  const claimed = new Promise<boolean>((done) => { resolve = done; });
  if (!extractsEnabled) resolve(false);
  return { claimed, settle: (taken) => resolve(taken) };
}
