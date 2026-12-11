import { fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const writes = vi.hoisted(() => ({ update: vi.fn(), create: vi.fn(), publish: vi.fn(), archive: vi.fn() }));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/services/experienceOrchestration", async (original) => ({
  ...await original<typeof import("@/services/experienceOrchestration")>(),
  updateOrchestrationDraft: writes.update,
  createOrchestrationDraft: writes.create,
  publishOrchestrationVersion: writes.publish,
  archiveOrchestrationVersion: writes.archive,
}));

import GameMasterSettingsTab from "./GameMasterSettingsTab";
import { DEFAULT_DIRECTOR_CONFIG, type ExperienceOrchestrationVersion } from "@/services/experienceOrchestration";

const AT = "2026-12-11T10:00:00.000Z";
const DRAFT: ExperienceOrchestrationVersion = {
  id: "draft", version_number: 14, status: "draft", name: "Brouillon", prompt: "builtin://experience-director/v1",
  config: DEFAULT_DIRECTOR_CONFIG, source_version_id: null, published_at: null, archived_at: null,
  created_at: AT, updated_at: AT, environment_id: "sandbox-ulrich",
};

afterEach(() => { Object.values(writes).forEach((write) => write.mockReset()); });

describe("GameMasterSettingsTab layout", () => {
  it("shows the essentials unfolded, texts and expert folded", async () => {
    render(<GameMasterSettingsTab previewVersions={[DRAFT]} />);
    const essential = await screen.findByTestId("gm-section-essential");
    expect(essential.tagName).toBe("SECTION");
    expect(within(essential).getByRole("group", { name: "Mode du GM" })).toBeInTheDocument();
    expect(within(essential).getByLabelText("Activer le cadre commun")).toBeInTheDocument();
    expect(screen.getByTestId("gm-section-texts")).not.toHaveAttribute("open");
    expect(screen.getByTestId("gm-section-expert")).not.toHaveAttribute("open");
    expect(screen.getByTestId("gm-priority-safety")).toBeInTheDocument();
  });

  it("writes nothing for a draft opened without any change", async () => {
    render(<GameMasterSettingsTab previewVersions={[DRAFT]} />);
    const save = await screen.findByRole("button", { name: "Enregistrer" });
    expect(save).toBeDisabled();
    expect(screen.queryByTestId("admin-action-bar")).toBeNull();
    fireEvent.click(save);
    Object.values(writes).forEach((write) => expect(write).not.toHaveBeenCalled());
  });

  it("shows the action bar on a change and goes back to the saved values", async () => {
    render(<GameMasterSettingsTab previewVersions={[DRAFT]} />);
    fireEvent.click(await screen.findByRole("radio", { name: "GM léger" }));
    const bar = screen.getByTestId("admin-action-bar");
    expect(bar).toHaveTextContent("1 changement non enregistré");
    expect(screen.getByTestId("gm-section-essential-modified")).toHaveTextContent("1 réglage modifié");
    fireEvent.click(within(bar).getByRole("button", { name: "Réinitialiser" }));
    expect(screen.queryByTestId("admin-action-bar")).toBeNull();
    expect(writes.update).not.toHaveBeenCalled();
  });
});
