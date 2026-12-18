import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: vi.fn() } }));

import ToldMomentMissingList from "./ToldMomentMissingList";

const reading = {
  lines: [{ sessionId: "s1", turnIndex: 6, eventType: "cinematic_blocked", blockedReason: "overlay_told_moment_no_image", videoId: null, toldRefs: ["max:J-3.13"] }],
  titles: new Map([["max:J-3.13", "Dans la grange"]]),
};

describe("ToldMomentMissingList", () => {
  it("lists the souvenir by its title and copies the table", async () => {
    const writeText = vi.fn(async () => {});
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    const load = async () => reading;
    render(<ToldMomentMissingList days={7} catalog={[]} load={load} />);
    expect((await screen.findByText("Dans la grange", { exact: false })).closest("tr")?.textContent).toBe("MaxJ-3.13 · Dans la grange11aucune vidéo : à créer");
    fireEvent.click(screen.getByRole("button", { name: "Copier en Markdown" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Tableau Markdown copié.");
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining("7 derniers jours"));
  });

  it("says when nothing is missing and when the journal cannot be read", async () => {
    const empty = async () => ({ lines: [], titles: new Map<string, string>() });
    const { unmount } = render(<ToldMomentMissingList days={7} catalog={[]} load={empty} />);
    expect(await screen.findByText(/Aucun moment sans image/)).toBeInTheDocument();
    unmount();
    const refused = async () => { throw new Error("refusé"); };
    render(<ToldMomentMissingList days={7} catalog={[]} load={refused} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("refusé");
  });
});
