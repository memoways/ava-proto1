import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { compareEnvironments } from "@/services/environmentComparison";
import { compareWithReference, fingerprint } from "@/services/environmentReference";
import EnvironmentComparisonTab from "./EnvironmentComparisonTab";

const read = vi.hoisted(() => vi.fn());
vi.mock("@/services/environmentComparisonReader", () => ({ readEnvironmentComparison: read }));

describe("EnvironmentComparisonTab", () => {
  it("paints red what is off the frozen reference, in both tables, and not the rest", async () => {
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

    // Identical fields stay hidden in the reference table until asked for.
    const card = screen.getByTestId("reference-check");
    expect(within(card).queryByText("LLM_MODEL")).toBeNull();
    fireEvent.click(within(card).getByLabelText("Montrer aussi les champs identiques"));
    expect(within(card).getByText("LLM_MAX_TOKENS")).toBeTruthy();
  });
});
