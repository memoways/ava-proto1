import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { missingSettings, renderAdmin } from "@/test/adminPage";
import type { ExternalTestInvitationSummary } from "@/services/externalTestInvitations";

const calls = vi.hoisted(() => ({ list: vi.fn(), create: vi.fn(), revoke: vi.fn(), renew: vi.fn(), reveal: vi.fn() }));
vi.mock("@/integrations/supabase/client", async () => ({ supabase: (await import("@/test/fakeAdminClient")).fakeAdminClient }));
vi.mock("@/services/externalTestInvitations", async (original) => ({
  ...await original<typeof import("@/services/externalTestInvitations")>(),
  listExternalTestInvitations: calls.list, createExternalTestInvitation: calls.create, revokeExternalTestInvitation: calls.revoke,
  renewExternalTestInvitationCode: calls.renew, revealExternalTestInvitation: calls.reveal,
}));

import AccessPage from "./AccessPage";

const invitation: ExternalTestInvitationSummary = {
  id: "i1", environment_id: "sandbox-ulrich", tester_label: "Testeur A", created_at: "2026-12-20T08:00:00Z", valid_from: null,
  expires_at: "2026-12-28T18:00:00Z", redeemed_at: null, revoked_at: null, status: "available", sessionCount: 0, codeRecoverable: true,
};

describe("Accès & invitations, nouvel admin", () => {
  beforeEach(() => { vi.clearAllMocks(); calls.list.mockResolvedValue([invitation]); });
  afterEach(cleanup);

  it("montre chaque réglage de l'inventaire et la liste", async () => {
    renderAdmin(<AccessPage production={false} />);
    expect(await screen.findByText(/Testeur A/)).toBeInTheDocument();
    expect(missingSettings("acces", screen.getByTestId("access-page"))).toEqual([]);
  });

  it("demande avant de révoquer, et ne fait rien si on annule", async () => {
    renderAdmin(<AccessPage production={false} />);
    await screen.findByText(/Testeur A/);
    fireEvent.click(screen.getByRole("button", { name: "Autres actions pour Testeur A" }));
    fireEvent.click(screen.getByRole("button", { name: /Révoquer/ }));
    const dialog = await screen.findByRole("alertdialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Annuler" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(calls.revoke).not.toHaveBeenCalled();
  });

  it("supporte une année mal tapée : le dernier jour est vide, la page reste", async () => {
    renderAdmin(<AccessPage production={false} />);
    const last = await screen.findByLabelText("Dernier jour de validité");
    fireEvent.change(last, { target: { value: "20261-01-22" } });
    expect(screen.getByTestId("access-page")).toBeInTheDocument();
  });
});
