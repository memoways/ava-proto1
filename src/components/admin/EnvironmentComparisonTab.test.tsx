import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { compareEnvironments } from "@/services/environmentComparison";
import { compareWithReference, fingerprint } from "@/services/environmentReference";
import EnvironmentComparisonTab from "./EnvironmentComparisonTab";

const read = vi.hoisted(() => vi.fn());
vi.mock("@/services/environmentComparisonReader", () => ({ readEnvironmentComparison: read }));

describe("EnvironmentComparisonTab", () => {
  it("paints red what is off the reference, in both tables, and not the rest", async () => {
    const settings = [
      { key: "ava_llm_settings", environment_id: "prod", value: { LLM_MAX_TOKENS: 700 } },
      { key: "ava_llm_settings", environment_id: "sandbox-ulrich", value: { LLM_MAX_TOKENS: 360 } },
    ];
    read.mockResolvedValue({
      comparison: compareEnvironments(settings, []),
      reference: await compareWithReference({ settings, profiles: [], prompts: [], versions: [], characters: [] }, {
        environment: "sandbox-ulrich",
        taken_at: "2026-12-08T13:43:22Z",
        admin_settings: { ava_llm_settings: { source: "sandbox-ulrich", fields: { LLM_MAX_TOKENS: await fingerprint(700) } } },
        character_runtime_profiles: {},
        character_prompts: {},
        orchestration: { version_number: 16, config: {}, prompt: await fingerprint("GM") },
      }),
      videoWarnings: [{
        environmentId: "sandbox-benoit",
        warnings: [{ level: "blocking", character: null, message: "Aucune orchestration publiée.", where: "gamemaster" }],
      }],
      recentCalls: [{
        environmentId: "sandbox-benoit",
        calls: [{
          id: "s1", environment_id: "sandbox-benoit", started_at: "2026-12-14T21:08:08Z", active_character: "max",
          output_mode: "streaming_avatar", streaming_avatar_provider: "tavus", streaming_avatar_session_id: "x",
          streaming_avatar_first_frame_ms: 5700, streaming_avatar_fallback_reason: "grid_call",
          calls: [],
        }],
      }],
      emptyTables: [],
      readAt: "2026-12-08T15:00:00Z",
      latestUpdate: null,
    });
    const { container } = render(<EnvironmentComparisonTab />);
    await screen.findByTestId("reference-check");

    const off = (rowSelector: string) => Array.from(
      container.querySelectorAll(`${rowSelector} [data-off-reference]`),
      (cell) => cell.getAttribute("data-environment"),
    );
    expect(off('[data-reference-path="setting:ava_llm_settings|LLM_MAX_TOKENS"]')).toEqual(["sandbox-ulrich"]);
    expect(off('[data-field="llm.maxTokens"]')).toEqual(["sandbox-ulrich"]);
    expect(off('[data-field="llm.model"]')).toEqual([]);

    // What cuts the video, and why the latest call had none.
    const video = within(container.querySelector('[data-environment-video="sandbox-benoit"]') as HTMLElement);
    expect(video.getByText("⚠ 1 réglage à voir")).toBeTruthy();
    expect(video.getByText("1 partie sur 1 finie sans vidéo")).toBeTruthy();
    expect(video.getByText(/2e appel d'une partie jouée avant la vidéo à chaque appel/)).toBeTruthy();
    expect(video.getByRole("link", { name: /Max/ }).getAttribute("href")).toContain("s1");

    // The reference never compares to itself; the others show both values.
    expect(container.querySelector('[data-environment-gaps="sandbox-ulrich"]')).toBeNull();
    const gaps = within(container.querySelector('[data-environment-gaps="sandbox-benoit"]') as HTMLElement);
    expect(gaps.getByText("1 différence pour le joueur")).toBeTruthy();
    expect(gaps.getByText("360")).toBeTruthy();
    expect(gaps.getByText("700")).toBeTruthy();

    // Identical fields stay hidden in the reference table until asked for.
    const card = screen.getByTestId("reference-check");
    expect(within(card).queryByText("LLM_MODEL")).toBeNull();
    fireEvent.click(within(card).getByLabelText("Montrer aussi les champs identiques"));
    expect(within(card).getByText("LLM_MAX_TOKENS")).toBeTruthy();
  });
});
