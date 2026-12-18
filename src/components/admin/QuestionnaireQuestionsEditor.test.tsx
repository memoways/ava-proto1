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

import QuestionnaireQuestionsEditor from "./QuestionnaireQuestionsEditor";
import { baseDimensionQuestions } from "@/services/conversationalQuestionnaire";

describe("QuestionnaireQuestionsEditor", () => {
  beforeEach(() => {
    store.load.mockReset().mockImplementation(async (_key: string, defaults: unknown) => defaults);
    store.save.mockReset().mockResolvedValue(undefined);
  });

  it("shows the default questions with empty lists and saves one question per line", async () => {
    render(<QuestionnaireQuestionsEditor />);
    const main = await screen.findAllByLabelText("Question principale");
    expect(main).toHaveLength(6);
    expect(main[0]).toHaveValue(baseDimensionQuestions().start_role);
    const lists = screen.getAllByLabelText(/Questions complémentaires/);
    expect(lists[1]).toHaveValue("");
    const save = screen.getByRole("button", { name: "Enregistrer" });
    expect(save).toBeDisabled();

    fireEvent.change(lists[1], { target: { value: "Une ?\n\nDites-nous en plus.\n" } });
    fireEvent.change(main[5], { target: { value: "Un dernier avis ? Tout est bienvenu." } });
    fireEvent.change(screen.getByLabelText("Réponse courte : au plus"), { target: { value: "5" } });
    fireEvent.click(save);
    await waitFor(() => expect(store.save).toHaveBeenCalledOnce());
    const [key, value] = store.save.mock.calls[0];
    expect(key).toBe("ava_questionnaire_questions");
    expect(value.complementary.interface).toEqual(["Une ?", "Dites-nous en plus."]);
    expect(value.questions.wrap_up).toBe("Un dernier avis ? Tout est bienvenu.");
    expect(value.shortAnswerMaxWords).toBe(5);
    await waitFor(() => expect(screen.getByRole("button", { name: "Enregistrer" })).toBeDisabled());
    expect(lists[1]).toHaveValue("Une ?\nDites-nous en plus.");
  });

  it("keeps the draft when the save is refused", async () => {
    store.save.mockRejectedValue(new Error("refusé"));
    render(<QuestionnaireQuestionsEditor />);
    const main = await screen.findAllByLabelText("Question principale");
    fireEvent.change(main[0], { target: { value: "Nouvelle" } });
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Enregistrer" })).toBeEnabled());
    expect(main[0]).toHaveValue("Nouvelle");
  });

  it("sets how many questions are asked about the videos seen, and says what it adds", async () => {
    render(<QuestionnaireQuestionsEditor />);
    const slider = await screen.findByRole("slider", { name: "Questions sur les vidéos vues" });
    expect(slider).toHaveValue("1");
    expect(slider).toHaveAttribute("min", "0");
    expect(slider).toHaveAttribute("max", "4");
    expect(screen.getByText(/Elle prend la place de la relance/)).toBeInTheDocument();
    fireEvent.change(slider, { target: { value: "0" } });
    expect(screen.getByText(/Aucune question sur une vidéo précise/)).toBeInTheDocument();
    fireEvent.change(slider, { target: { value: "3" } });
    expect(screen.getByText(/3 questions au plus : 2 sur les vidéos les plus douteuses, 1 sur celle qui semble avoir le mieux marché/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(store.save).toHaveBeenCalledOnce());
    expect(store.save.mock.calls[0][1].videoQuestions).toBe(3);
  });
});
