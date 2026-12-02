import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const store = vi.hoisted(() => ({ load: vi.fn(), save: vi.fn() }));
vi.mock("@/services/environmentContext", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/services/environmentContext")>()),
  loadEnvironmentSetting: store.load,
  saveEnvironmentSetting: store.save,
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: vi.fn() } }));
vi.mock("@/contexts/AdminEnvironmentContext", () => ({ useAdminEnvironment: () => ({ environmentId: "sandbox-ulrich" }) }));

import QuestionnaireScoreEditor from "./QuestionnaireScoreEditor";

describe("QuestionnaireScoreEditor", () => {
  beforeEach(() => {
    store.load.mockReset().mockImplementation(async (_key: string, defaults: unknown) => defaults);
    store.save.mockReset().mockResolvedValue(undefined);
  });

  it("shows the defaults as placeholders and saves main model, fallback model and delay under questionnaire_score", async () => {
    render(<QuestionnaireScoreEditor />);
    const main = await screen.findByLabelText("Modèle principal");
    expect(main).toHaveValue("");
    expect(main).toHaveAttribute("placeholder", "openai/gpt-5.6-luna");
    expect(screen.getByLabelText("Modèle de secours")).toHaveAttribute("placeholder", "google/gemini-2.5-flash-lite");
    const save = screen.getByRole("button", { name: "Enregistrer" });
    expect(save).toBeDisabled();

    fireEvent.change(screen.getByLabelText("Modèle de secours"), { target: { value: " mistralai/mistral-small-2603 " } });
    fireEvent.change(screen.getByLabelText("Délai par essai (ms)"), { target: { value: "8000" } });
    fireEvent.click(save);
    await waitFor(() => expect(store.save).toHaveBeenCalledOnce());
    const [key, value] = store.save.mock.calls[0];
    expect(key).toBe("ava_questionnaire_score_settings");
    expect(value).toMatchObject({ model: "", fallbackModel: "mistralai/mistral-small-2603", timeoutMs: 8000 });
  });
});
