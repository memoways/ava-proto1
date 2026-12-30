import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { failFake, fakeAdminClient, resetFakeAdminClient, setFakeTable } from "@/test/fakeAdminClient";
import { setActiveEnvironment, writeEnvironmentStorage } from "./environmentContext";
import { getReferenceLinesSettings, loadReferenceLinesStatus, REFERENCE_LINES_KEY, startReferenceBlocks } from "./characterReferenceLines";
import { trackEvent } from "./posthogService";

vi.mock("@/integrations/supabase/client", async () => ({ supabase: (await import("@/test/fakeAdminClient")).fakeAdminClient }));
vi.mock("./posthogService", () => ({ trackEvent: vi.fn() }));

/** Invented lines only: this repository is public. */
const line = (environment_id: string, character_key: string, reply: string) =>
  ({ environment_id, character_key, notion_page_id: reply, question: "Question inventée ?", reply, sort_order: 0, synced_at: "2026-12-25T10:00:00Z" });
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
const switchOn = () => writeEnvironmentStorage(REFERENCE_LINES_KEY, JSON.stringify({ enabled: true }));

describe("reference lines of a call", () => {
  beforeEach(() => {
    localStorage.clear();
    resetFakeAdminClient();
    vi.mocked(trackEvent).mockClear();
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    setActiveEnvironment("sandbox-ulrich");
    setFakeTable("character_reference_lines", [line("sandbox-ulrich", "max", "1. Bof, ça va.\n2. Autre."), line("sandbox-ulrich", "emma", "Je sais pas."), line("sandbox-ulrich", "ava", "Attends."), line("sandbox-ulrich", "leo", "Ouais."), line("prod", "max", "Ligne de production.")]);
  });
  afterEach(() => { vi.restoreAllMocks(); setActiveEnvironment("prod"); });

  it("are off by default, and nothing is read", async () => {
    const from = vi.spyOn(fakeAdminClient, "from");
    expect(getReferenceLinesSettings()).toEqual({ enabled: false });
    const blocks = startReferenceBlocks("fr");
    await settle();
    expect(blocks).toEqual({});
    expect(from).not.toHaveBeenCalled();
    expect(trackEvent).not.toHaveBeenCalled();
  });

  it("arrive without making the call wait, first version only, from this environment only", async () => {
    switchOn();
    const blocks = startReferenceBlocks("fr");
    expect(blocks).toEqual({});
    await settle();
    expect(blocks.max).toContain("« Bof, ça va. »");
    expect(blocks.max).not.toMatch(/Autre|production|Je sais pas/);
    expect(blocks.emma).toContain("« Je sais pas. »");
    expect(trackEvent).not.toHaveBeenCalled();
    expect(await loadReferenceLinesStatus()).toEqual({ max: 1, emma: 1, ava: 1, leo: 1, syncedAt: "2026-12-25T10:00:00Z" });
  });

  it("are not shown in English or German", async () => {
    switchOn();
    for (const locale of ["en", "de"] as const) {
      const blocks = startReferenceBlocks(locale);
      await settle();
      expect(blocks).toEqual({});
    }
  });

  it("leave today's prompt and a trace when the table is empty or cannot be read", async () => {
    switchOn();
    setFakeTable("character_reference_lines", [line("sandbox-ulrich", "max", "Bof.")]);
    const partial = startReferenceBlocks("fr");
    await settle();
    expect(Object.keys(partial)).toEqual(["max"]);
    expect(trackEvent).toHaveBeenLastCalledWith("reference_lines_unavailable", { reason: "empty", detail: "emma, ava, leo" });
    failFake("character_reference_lines");
    const failed = startReferenceBlocks("fr");
    await settle();
    expect(failed).toEqual({});
    expect(trackEvent).toHaveBeenLastCalledWith("reference_lines_unavailable", { reason: "error", detail: "lecture refusée" });
  });
});
