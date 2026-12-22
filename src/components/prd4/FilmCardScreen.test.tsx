import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const loadUiTranslations = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/services/locale/translations", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/services/locale/translations")>()),
  loadUiTranslations,
}));

import { UiTextProvider } from "@/services/locale/uiText";
import FilmCardScreen from "./FilmCardScreen";

const paragraphs = () => [...screen.getByTestId("film-card").querySelectorAll("p")]
  .map((p) => [...p.querySelectorAll("span")].map((line) => line.textContent));

const START = [
  "La protogynie est un phénomène mondial.",
  "Les services officiels sont débordés, même la police.",
  "Tu fais partie d’un groupe de bénévoles qui apporte un soutien aux personnes traumatisées.",
];

afterEach(cleanup);

describe("FilmCardScreen", () => {
  it("shows Romed's text for each answer, line by line", () => {
    const { rerender } = render(<FilmCardScreen answer="vu" onContinue={vi.fn()} />);
    expect(paragraphs()).toEqual([START, [
      "Hier, la famille a appelé la police pour tout avouer.",
      "Le procès-verbal correspond au film.",
      "Ils ont besoin de parler.",
      "Aborde les thèmes qui te semblent importants.",
    ]]);
    rerender(<FilmCardScreen answer="pas_vu" onContinue={vi.fn()} />);
    expect(paragraphs()).toEqual([START, [
      "Hier, la famille a appelé la police pour tout avouer.",
      "Ils ont besoin de parler.",
      "Pose-leur des questions pour comprendre ce qui s’est passé.",
      "Et approfondis les thèmes qui te semblent importants.",
    ]]);
  });

  it("continues and goes back, but ignores the second click of a double click on the answer", () => {
    const onContinue = vi.fn();
    const onBack = vi.fn();
    render(<FilmCardScreen answer="vu" onContinue={onContinue} onBack={onBack} />);
    fireEvent.click(screen.getByRole("button", { name: "Continuer" }), { detail: 2 });
    fireEvent.click(screen.getByRole("button", { name: "Retour" }), { detail: 2 });
    expect(onContinue).not.toHaveBeenCalled();
    expect(onBack).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Continuer" }), { detail: 1 });
    fireEvent.click(screen.getByRole("button", { name: "Retour" }), { detail: 0 });
    expect(onContinue).toHaveBeenCalledTimes(1);
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it("offers no way back on a replay", () => {
    render(<FilmCardScreen answer="vu" onContinue={vi.fn()} />);
    expect(screen.queryByRole("button", { name: "Retour" })).toBeNull();
  });

  it("shows the French line when its translation is missing", async () => {
    loadUiTranslations.mockResolvedValue(new Map([["filmCard.world", "Protogyny is a worldwide phenomenon."]]));
    const onMissing = vi.fn();
    render(<UiTextProvider locale="en" environmentId="sandbox" onMissing={onMissing}><FilmCardScreen answer="vu" onContinue={vi.fn()} /></UiTextProvider>);
    await waitFor(() => expect(paragraphs()[0][0]).toBe("Protogyny is a worldwide phenomenon."));
    expect(paragraphs()[0].slice(1)).toEqual(START.slice(1));
    expect(onMissing).toHaveBeenCalled();
  });
});
