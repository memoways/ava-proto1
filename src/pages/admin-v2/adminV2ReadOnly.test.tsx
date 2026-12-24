/** Opening the new admin saves nothing (docs/plan_admin_v2.md). Real settings services, in-memory settings table. */
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdminEnvironmentProvider } from "@/contexts/AdminEnvironmentContext";
import { fakeRow, fakeWrites, resetFakeAdminSettings } from "@/test/fakeAdminSettings";
import { hydrateAllSettings } from "@/services/settingsService";
import AdminV2 from "./AdminV2";

vi.mock("@/integrations/supabase/client", async () => ({ supabase: (await import("@/test/fakeAdminSettings")).fakeSupabase }));

/** Saved by an older version of the application: reading it through the current admin rewrites it. */
const OLD = { LLM_MODEL: "ancien/modele-retire", LLM_MAX_TOKENS: 420 };
const profile = { user_id: "u", display_name: "Test", default_environment_id: "sandbox-benoit", email: null } as const;

beforeEach(() => {
  vi.stubGlobal("scrollTo", vi.fn());
  localStorage.clear();
  resetFakeAdminSettings([{ key: "ava_llm_settings", environment_id: "sandbox-benoit", value: OLD }]);
});
afterEach(cleanup);

describe("ouvrir le nouvel admin", () => {
  it("n'écrit rien, même quand une ancienne copie des réglages est à remettre en forme", async () => {
    render(
      <MemoryRouter initialEntries={["/admin/technique/configuration-llm"]}>
        <AdminEnvironmentProvider profile={profile}><AdminV2 onLeave={() => {}} /></AdminEnvironmentProvider>
      </MemoryRouter>,
    );
    expect(await screen.findByText("Les personnages répondent avec", {}, { timeout: 10_000 })).toBeInTheDocument();
    await waitFor(() => expect(localStorage.length).toBeGreaterThan(0));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(fakeWrites()).toEqual([]);
    expect(fakeRow("ava_llm_settings", "sandbox-benoit")).toEqual(OLD);
    expect(document.documentElement.dataset.admin).toBe("v2");
  });

  it("contre-épreuve : la lecture de l'admin actuel réécrit cette copie", async () => {
    await hydrateAllSettings();
    expect(fakeWrites().map(({ key }) => key)).toEqual(["ava_llm_settings"]);
  });
});
