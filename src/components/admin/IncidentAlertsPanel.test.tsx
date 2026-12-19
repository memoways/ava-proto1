import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { IncidentReport, IncidentSettings } from "@/services/incidentAlerts";

const load = vi.hoisted(() => vi.fn());
const save = vi.hoisted(() => vi.fn());
const test = vi.hoisted(() => vi.fn());
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/contexts/AdminEnvironmentContext", () => ({ useAdminEnvironment: () => ({ environmentId: "prod" }) }));
vi.mock("@/components/admin/unsaved/context", () => ({ useUnsavedChanges: () => {}, useConfirmLeave: () => () => true }));
vi.mock("@/services/incidentAlerts", async (original) => ({
  ...await original<typeof import("@/services/incidentAlerts")>(), loadIncidentReport: load, saveIncidentSettings: save, sendTestAlert: test,
}));

import { incidentDefaults } from "@/services/incidentAlerts";
import IncidentAlertsPanel from "./IncidentAlertsPanel";

const report = (settings: Partial<IncidentSettings> = {}, extra: Partial<IncidentReport> = {}): IncidentReport =>
  ({ settings: { ...incidentDefaults, ...settings }, lastTickAt: new Date().toISOString(), lastError: null, incidents: [], ...extra });

describe("Telegram alerts panel", () => {
  afterEach(() => { cleanup(); vi.resetAllMocks(); });

  it("saves the switch and a number typed digit by digit, within bounds", async () => {
    load.mockResolvedValue(report());
    save.mockImplementation(async (_env: string, settings: IncidentSettings) => report(settings));
    render(<IncidentAlertsPanel />);
    fireEvent.click(await screen.findByRole("switch"));
    const field = screen.getByLabelText("Réponses ratées de suite") as HTMLInputElement;
    fireEvent.change(field, { target: { value: "1" } });
    expect(field.value).toBe("1");
    fireEvent.change(field, { target: { value: "15" } });
    fireEvent.click(screen.getByRole("button", { name: /Enregistrer/ }));
    await waitFor(() => expect(save).toHaveBeenCalledWith("prod", { ...incidentDefaults, enabled: true, mutedReplies: 10 }));
  });

  it("warns when alerts are on but nothing watches", async () => {
    load.mockResolvedValue(report({ enabled: true }, { lastTickAt: null }));
    render(<IncidentAlertsPanel />);
    expect((await screen.findByRole("alert")).textContent).toContain("La surveillance ne tourne pas");
  });

  it("shows why a test message did not leave", async () => {
    load.mockResolvedValue(report());
    test.mockRejectedValue(new Error("Le bot Telegram n'est pas encore configuré dans Lovable."));
    render(<IncidentAlertsPanel />);
    fireEvent.click(await screen.findByRole("button", { name: /message d'essai/ }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Le bot Telegram n'est pas encore configuré dans Lovable."));
  });

  it("says when the server part is missing", async () => {
    load.mockRejectedValue(new Error("function not found"));
    render(<IncidentAlertsPanel />);
    expect((await screen.findByRole("alert")).textContent).toContain("pas encore en ligne");
  });
});
