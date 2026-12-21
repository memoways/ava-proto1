import { beforeEach, describe, expect, it, vi } from "vitest";

const authenticatedFunctionFetch = vi.hoisted(() => vi.fn());

vi.mock("@/services/gameAuth", () => ({ authenticatedFunctionFetch }));

import { getSTTRuntimeConfig, resetSTTRuntimeConfigCache } from "./runtimeConfig";

describe("STT runtime provider contract", () => {
  beforeEach(() => {
    resetSTTRuntimeConfigCache();
    authenticatedFunctionFetch.mockReset();
  });

  it("keeps only provider booleans: no credential, Gamilab unwired (22 Dec 2026)", async () => {
    authenticatedFunctionFetch.mockResolvedValue(new Response(JSON.stringify({
      gamilabPortalId: "42",
      gamilabPortalToken: "leaked-by-an-old-server",
      configured: { deepgram: true, gamilab: true },
    }), { status: 200, headers: { "Content-Type": "application/json" } }));

    const config = await getSTTRuntimeConfig();

    expect(config).toEqual({
      configured: { deepgram: true, openai_whisper: false, assemblyai: false, gradium: false },
    });
    expect(JSON.stringify(config)).not.toContain("leaked");
  });
});
