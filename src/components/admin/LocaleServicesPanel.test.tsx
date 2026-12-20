import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/services/experienceSettings", () => ({ startExperienceSettingsLoad: vi.fn(async () => null) }));
vi.mock("@/services/experienceOrchestration", () => ({
  getCharacterRuntimeReadiness: vi.fn(async (character: string) => ({
    ttsProvider: "elevenlabs",
    ttsVoiceId: character === "max" ? "max-fr-voice" : "emma-fr-voice",
  })),
}));
vi.mock("@/services/locale/services", async (original) => {
  const actual = await original<typeof import("@/services/locale/services")>();
  return {
    ...actual,
    loadLocaleServicesFromDB: vi.fn(async () => actual.defaultLocaleServicesSettings()),
    saveLocaleServicesToDB: vi.fn(async (value: unknown) => actual.normalizeLocaleServices(value)),
  };
});

import { saveLocaleServicesToDB } from "@/services/locale/services";
import LocaleServicesPanel from "./LocaleServicesPanel";

describe("Diffusion › Langues › Écoute et voix", () => {
  beforeEach(() => vi.clearAllMocks());

  it("shows what English plays, takes a language voice and saves the codes, dictionary and pronunciations", async () => {
    render(<LocaleServicesPanel />);
    // English by default: the French voice of the character, the English code sent to ElevenLabs.
    await waitFor(() => expect(screen.getByTestId("effective-voice-desktop-max")).toHaveTextContent("langue en"));
    expect(screen.getByTestId("effective-voice-desktop-max")).toHaveTextContent("max-");

    fireEvent.change(screen.getByLabelText("Voix ElevenLabs", { selector: "#locale-voice-max-elevenlabs" }), { target: { value: "max-en-voice" } });
    await waitFor(() => expect(screen.getByTestId("effective-voice-desktop-max")).toHaveTextContent("(langue)"));
    fireEvent.change(screen.getByLabelText("Noms propres ajoutés au dictionnaire (un par ligne)"), { target: { value: "Agotha\nProtogyne" } });
    fireEvent.change(screen.getByLabelText("Prononciations (une par ligne : écrit = prononcé)"), { target: { value: "Léo = Lay-o" } });
    // One visible listening field, empty by default, its effect said in plain words under it.
    const listened = screen.getByLabelText(/Langue écoutée/, { selector: "#locale-stt-code" });
    expect(listened).toHaveValue("");
    expect(listened).not.toHaveAttribute("placeholder");
    expect(screen.getByTestId("locale-listening-effect")).toHaveTextContent("Le jeu comprend seulement l'anglais.");
    fireEvent.change(listened, { target: { value: "multi" } });
    expect(screen.getByTestId("locale-listening-effect")).toHaveTextContent("Le jeu devine la langue du joueur ; il comprend moins bien, surtout en français.");
    fireEvent.change(listened, { target: { value: "en-GB" } });

    // The folded sections count what differs from « nothing set ».
    expect(screen.getByTestId("locale-services-voice-modified")).toHaveTextContent("2 réglages modifiés");
    expect(screen.getByTestId("locale-services-listening-fine-modified")).toHaveTextContent("1 réglage modifié");

    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(saveLocaleServicesToDB).toHaveBeenCalledTimes(1));
    const saved = vi.mocked(saveLocaleServicesToDB).mock.calls[0][0];
    expect(saved.en.characters.max.voices).toEqual({ elevenlabs: "max-en-voice" });
    expect(saved.en.stt).toMatchObject({ languageCode: "en-GB", dictionary: ["Agotha", "Protogyne"] });
    expect(saved.en.tts.pronunciations).toEqual([{ written: "Léo", spoken: "Lay-o" }]);
    expect(saved.fr.characters.max).toEqual({ engine: null, voices: {} });
  });
});
