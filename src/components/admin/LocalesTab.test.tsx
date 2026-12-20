import { render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

// Every database read answers « nothing »; the page must still say what it is, in plain French.
vi.mock("@/integrations/supabase/client", () => {
  const empty = { data: [], error: null, count: 0 };
  const chain: unknown = new Proxy(function stub() {}, {
    get: (_target, prop) => {
      if (prop === "then") return (resolve: (value: unknown) => unknown) => resolve(empty);
      if (prop === "maybeSingle" || prop === "single") return async () => ({ data: null, error: null });
      return () => chain;
    },
  });
  return {
    supabase: {
      from: () => chain,
      rpc: async () => ({ data: null, error: null }),
      functions: { invoke: async () => ({ data: null, error: null }) },
      auth: { getUser: async () => ({ data: { user: { id: "admin" } } }), getSession: async () => ({ data: { session: null } }) },
    },
  };
});
vi.mock("@/services/experienceSettings", () => ({ startExperienceSettingsLoad: vi.fn(async () => null) }));
vi.mock("@/services/experienceOrchestration", () => ({
  getCharacterRuntimeReadiness: vi.fn(async () => ({ ttsProvider: "elevenlabs", ttsVoiceId: "voice" })),
}));

import { AdminEnvironmentProvider } from "@/contexts/AdminEnvironmentContext";
import LocalesTab from "./LocalesTab";

const profile = { user_id: "admin", email: "admin@example.test", display_name: "Admin", default_environment_id: "sandbox-ulrich" as const };

describe("Admin › Diffusion › Langues", () => {
  it("asks its four questions in order, folds the rare, and shows no lot, STT Config or « hérite »", async () => {
    const { container } = render(<AdminEnvironmentProvider profile={profile}><LocalesTab /></AdminEnvironmentProvider>);
    await waitFor(() => expect(screen.getByTestId("locales-status-line")).toHaveTextContent("Anglais : fermée"));

    // 1. status, 2. publication, 3. translations, 4. listening and voice, then expert.
    const sections = [...container.querySelectorAll("details[data-testid^='locales-section-']")].map((node) => node.getAttribute("data-testid"));
    expect(sections).toEqual([
      "locales-section-publication",
      "locales-section-ui",
      "locales-section-character",
      "locales-section-questionnaire",
      "locales-section-video",
      "locales-section-services",
      "locales-section-expert-lipsync",
    ]);
    const open = (id: string) => (screen.getByTestId(`locales-section-${id}`) as HTMLDetailsElement).open;
    expect(open("publication")).toBe(true);
    expect(open("services")).toBe(true);
    expect(open("ui")).toBe(false);
    expect(open("expert-lipsync")).toBe(false);

    // Listening: one visible field, empty, its effect under it; the rest folded with what changed.
    const services = screen.getByTestId("locales-section-services");
    await waitFor(() => expect(within(services).getByTestId("locale-listening-effect")).toHaveTextContent("Le jeu comprend seulement l'anglais."));
    expect(within(services).getByText(/Anglais : écoute la langue de la partie · rien de modifié/)).toBeInTheDocument();
    for (const id of ["listening-fine", "voice", "avatar", "devices"]) {
      expect((within(services).getByTestId(`locale-services-${id}`) as HTMLDetailsElement).open).toBe(false);
    }

    // Visible text only (hover help is an aria-label, not text on screen).
    const text = container.textContent ?? "";
    expect(text).not.toMatch(/lot M/i);
    expect(text).not.toMatch(/\bM\d+[a-c]?\b/);
    expect(text).not.toContain("STT Config");
    expect(text).not.toMatch(/hérite/i);
    expect(text).not.toMatch(/\b(STT|TTS)\b/);
    expect(text).not.toContain("rewrite rules");
  });
});
