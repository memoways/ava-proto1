import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const { upsert } = vi.hoisted(() => ({ upsert: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: vi.fn(() => ({ select: vi.fn(() => ({ eq: vi.fn(async () => ({ data: [], error: null })) })), upsert })),
    auth: { getUser: vi.fn(async () => ({ data: { user: null } })) },
  },
}));
vi.mock("@/services/experienceOrchestration", () => ({
  getCharacterRuntimeReadiness: vi.fn(async () => ({ openingLine: "Allô. Max à l’appareil. Je vous écoute." })),
}));
const { generateLineDrafts } = vi.hoisted(() => ({ generateLineDrafts: vi.fn() }));
vi.mock("@/services/locale/translationDrafts", async (original) => ({
  ...await original<typeof import("@/services/locale/translationDrafts")>(),
  generateLineDrafts,
}));
vi.mock("@/components/admin/unsaved/context", () => ({ useUnsavedChanges: vi.fn() }));

import CharacterLinesPanel from "./CharacterLinesPanel";

afterEach(cleanup);

describe("Diffusion › Langues › scripted lines", () => {
  it("lists the French lines, warns about production and shows the cost before any call or write", async () => {
    render(<CharacterLinesPanel />);
    await waitFor(() => expect(screen.getByText("Reprenez, je vous écoute.")).toBeTruthy());
    expect(screen.getByText(/Une réplique validée est dite aussitôt,\s+production comprise/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Brouillons des répliques .*coût estimé/ }));
    expect(screen.getByText(/Un appel à l'IA, coût estimé/)).toBeTruthy();
    expect(generateLineDrafts).not.toHaveBeenCalled();
    expect(upsert).not.toHaveBeenCalled();
  });
});
