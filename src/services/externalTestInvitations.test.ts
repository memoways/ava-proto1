import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/services/gameAuth", () => ({ ensureAnonymousTestAuth: vi.fn() }));

import { externalTestAccessErrorMessage } from "./externalTestInvitations";

const httpError = (status: number, headers: Record<string, string> = {}) => ({
  context: new Response("{}", { status, headers }),
});

describe("externalTestAccessErrorMessage", () => {
  it("names the attempt limit and the wait instead of « quelques instants »", () => {
    expect(externalTestAccessErrorMessage(httpError(429, { "Retry-After": "540" })))
      .toBe("Trop d’essais depuis ce navigateur. Patientez 9 minutes, puis entrez le mot de passe une seule fois.");
    expect(externalTestAccessErrorMessage(httpError(429, { "Retry-After": "20" })))
      .toBe("Trop d’essais depuis ce navigateur. Patientez 1 minute, puis entrez le mot de passe une seule fois.");
    expect(externalTestAccessErrorMessage(httpError(429))).toContain("Patientez 10 minutes");
  });

  it("keeps the generic message for other failures", () => {
    const generic = "Impossible de vérifier l’invitation. Réessayez dans quelques instants.";
    expect(externalTestAccessErrorMessage(httpError(503))).toBe(generic);
    expect(externalTestAccessErrorMessage(new Error("network"))).toBe(generic);
    expect(externalTestAccessErrorMessage(null)).toBe(generic);
  });
});
