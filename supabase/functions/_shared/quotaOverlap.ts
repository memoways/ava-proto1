/**
 * Latency audit lot 3 (A3/A4): run the provider call beside the quota check.
 *
 * The quota answer (~55 ms) used to sit in front of every model, voice and
 * memory call. Here the work starts at once, but nothing it produces leaves the
 * function before the quota says yes. A refusal aborts the work, drops any
 * response body it already got, and the caller returns the refusal (429/401/503)
 * unchanged. No import from a remote URL, so the browser test suite can load it.
 */
export type QuotaOutcome<T> =
  | { denied: Response; value?: undefined }
  | { denied?: undefined; value: T };

function dropBody(value: unknown) {
  if (value instanceof Response && value.body && !value.bodyUsed) {
    value.body.cancel("quota refused").catch(() => undefined);
  }
}

export async function besideQuota<T>(
  quota: PromiseLike<Response | null>,
  start: (signal: AbortSignal) => Promise<T>,
  options: { parentSignal?: AbortSignal | null; label?: string } = {},
): Promise<QuotaOutcome<T>> {
  const controller = new AbortController();
  const parent = options.parentSignal;
  const forward = () => controller.abort(parent?.reason);
  if (parent?.aborted) forward();
  else parent?.addEventListener("abort", forward, { once: true });

  let work: Promise<T>;
  try { work = start(controller.signal); }
  catch (error) { work = Promise.reject(error); }
  // A refused or failed quota must never leave an unhandled rejection behind.
  work.catch(() => undefined);

  let denied: Response | null;
  try {
    denied = await quota;
  } catch (error) {
    controller.abort("quota check failed");
    work.then(dropBody, () => undefined);
    parent?.removeEventListener("abort", forward);
    throw error;
  }

  if (denied) {
    controller.abort("quota refused");
    work.then(dropBody, () => undefined);
    parent?.removeEventListener("abort", forward);
    // Paid call already sent: kept visible in the function logs (cost not recorded elsewhere).
    console.warn(`[quota-overlap] ${options.label ?? "call"} aborted after quota refusal (${denied.status})`);
    return { denied };
  }

  // The parent link stays: a caller that leaves mid-stream still aborts the provider.
  return { value: await work };
}
