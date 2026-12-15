import { describe, expect, it, vi } from "vitest";
import { closePreviousAvatarSession } from "../../supabase/functions/_shared/previousAvatarSession";

const deps = (responses: Response[] = []) => ({
  fetch: vi.fn(async () => responses.shift()!) as unknown as typeof fetch & ReturnType<typeof vi.fn>,
  tavusApiKey: "test-key",
  terminateLemonSlice: vi.fn(async () => {}),
  deleteLemonSliceRoom: vi.fn(async () => {}),
});
const tavus = { provider: "tavus", externalSessionId: "c 1" };
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

describe("the server closes the previous room before a new one", () => {
  it("ends the previous Tavus conversation", async () => {
    const d = deps([json(200, {})]);
    await closePreviousAvatarSession(tavus, d);
    expect(d.fetch).toHaveBeenCalledExactlyOnceWith("https://tavusapi.com/v2/conversations/c%201/end", expect.objectContaining({ method: "POST" }));
  });

  it("accepts one that is already over, refuses one that may still stream", async () => {
    await expect(closePreviousAvatarSession(tavus, deps([json(404, {})]))).resolves.toBeUndefined();
    await expect(closePreviousAvatarSession(tavus, deps([json(400, {}), json(200, { status: "ended" })]))).resolves.toBeUndefined();
    await expect(closePreviousAvatarSession(tavus, deps([json(500, {}), json(200, { status: "active" })]))).rejects.toThrow(/still open/);
    await expect(closePreviousAvatarSession(tavus, deps([json(500, {}), json(500, {})]))).rejects.toThrow(/still open/);
  });

  it("LemonSlice: the room must be deleted, the agent end is best effort", async () => {
    const d = deps();
    d.terminateLemonSlice.mockRejectedValueOnce(new Error("gone"));
    await closePreviousAvatarSession({ provider: "lemonslice", externalSessionId: "l1" }, d);
    expect(d.deleteLemonSliceRoom).toHaveBeenCalledOnce();
    d.deleteLemonSliceRoom.mockRejectedValueOnce(new Error("Daily down"));
    await expect(closePreviousAvatarSession({ provider: "lemonslice", externalSessionId: "l1" }, d)).rejects.toThrow("Daily down");
  });

  it("calls nothing for the services closed by the browser", async () => {
    const d = deps();
    for (const provider of ["heygen", "anam", "nuance"]) await closePreviousAvatarSession({ provider, externalSessionId: "x" }, d);
    expect(d.fetch).not.toHaveBeenCalled();
  });
});
