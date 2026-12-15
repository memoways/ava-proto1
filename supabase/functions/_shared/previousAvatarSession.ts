/**
 * Second call of one Ava session: the provider session of the previous call is closed
 * before a new one starts, so an experience never streams two video rooms at once.
 */
export interface BoundAvatarSession {
  provider: string;
  externalSessionId: string;
}

export interface PreviousSessionDeps {
  fetch: typeof fetch;
  tavusApiKey?: string;
  /** LemonSlice: terminates the agent, best effort. */
  terminateLemonSlice: (externalSessionId: string) => Promise<void>;
  /** LemonSlice: deletes the private Daily room; without it nothing can stream. */
  deleteLemonSliceRoom: () => Promise<void>;
}

/**
 * Resolves once the previous session is known to be closed, throws when it may still stream.
 *
 * HeyGen, Anam and Nuance give the server nothing to end a session with: their stream only lives
 * in the browser connection, which the client closes before it asks for a new start.
 */
export async function closePreviousAvatarSession(
  previous: BoundAvatarSession,
  deps: PreviousSessionDeps,
): Promise<void> {
  if (previous.provider === "lemonslice") {
    await deps.terminateLemonSlice(previous.externalSessionId).catch(() => {});
    await deps.deleteLemonSliceRoom();
    return;
  }
  if (previous.provider !== "tavus") return;
  if (!deps.tavusApiKey) throw new Error("Tavus is not configured");
  const url = `https://tavusapi.com/v2/conversations/${encodeURIComponent(previous.externalSessionId)}`;
  const headers = { "x-api-key": deps.tavusApiKey };
  const ended = await deps.fetch(`${url}/end`, { method: "POST", headers });
  await ended.body?.cancel();
  if (ended.ok || ended.status === 404 || ended.status === 409) return;
  // The browser normally ended it already: a refusal is fine once Tavus says it is over.
  const read = await deps.fetch(url, { headers });
  const status = read.ok ? ((await read.json()) as { status?: unknown }).status : null;
  if (status !== "ended") throw new Error(`Previous Tavus conversation still open [${ended.status}]`);
}
