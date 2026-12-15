import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/components/TavusFaceTrainer", () => ({
  default: ({ onAssign }: { onAssign: (key: string, id: string) => void }) => (
    <button type="button" onClick={() => onAssign("ava", "rAvaFace")}>Attribuer à Ava</button>
  ),
}));
vi.mock("@/services/experienceOrchestration", () => ({
  listCharacterRuntimeProfiles: vi.fn(async () => [
    { id: "p-max", character_key: "max", display_name: "Max", tts_provider: "elevenlabs", tts_voice_id: "mx" },
    { id: "p-emma", character_key: "emma", display_name: "Emma", tts_provider: "elevenlabs", tts_voice_id: "em" },
    { id: "p-ava", character_key: "ava", display_name: "Ava", tts_provider: "gradium", tts_voice_id: null },
    { id: "p-leo", character_key: "leo", display_name: "Léo", tts_provider: null, tts_voice_id: null },
  ]),
  updateCharacterRuntimeVoice: vi.fn(async () => undefined),
}));
vi.mock("@/services/tts/characterVoices", async (original) => ({
  ...(await original<typeof import("@/services/tts/characterVoices")>()),
  loadCharacterVoicesFromDB: vi.fn(async () => ({ max: { elevenlabs: "mx" }, emma: { elevenlabs: "em" } })),
  saveCharacterVoices: vi.fn(async (value: unknown) => value),
}));
vi.mock("@/services/streamingAvatar/settings", async (original) => {
  const actual = await original<typeof import("@/services/streamingAvatar/settings")>();
  const stored = actual.normalizeStreamingAvatarSettings({
    characterLinks: { max: { provider: "tavus" }, emma: { provider: "none" }, ava: { provider: "tavus" } },
    characterIds: { max: { tavus: { faceId: "rMax" } } },
  } as never);
  return {
    ...actual,
    loadStreamingAvatarSettingsFromDB: vi.fn(async () => stored),
    saveCharacterIdsToDB: vi.fn(async (ids: unknown) => ({ ...stored, characterIds: ids })),
  };
});
import { saveCharacterIdsToDB } from "@/services/streamingAvatar/settings";
import { CharacterIdentifiersPanel } from "./CharacterIdentifiersPanel";

describe("Personnages › Identifiants", () => {
  beforeEach(() => vi.clearAllMocks());

  it("shows the four registered characters, one line each, with what is missing", async () => {
    render(<CharacterIdentifiersPanel />);
    expect(await screen.findByTestId("identifiers-max")).toBeInTheDocument();
    for (const key of ["max", "emma", "ava", "leo"]) expect(screen.getByTestId(`identifiers-${key}`)).toBeInTheDocument();
    expect(screen.getByTestId("identifiers-state-max")).toHaveTextContent("✓ complet");
    expect(screen.getByTestId("identifiers-state-emma")).toHaveTextContent("✓ complet");
    expect(screen.getByTestId("identifiers-state-ava")).toHaveTextContent("manque : Tavus : manque Face ID · Voice ID gradium absent");
    expect(screen.getByTestId("identifiers-state-leo")).toHaveTextContent("Choisir un service vidéo ou « Pas de vidéo »");
  });

  it("types a Face once, saves the central IDs and the state turns complete", async () => {
    render(<CharacterIdentifiersPanel />);
    const ava = await screen.findByTestId("identifiers-ava");
    fireEvent.change(within(ava).getByLabelText("Tavus · Face ID Ava"), { target: { value: "rAva1" } });
    fireEvent.change(within(ava).getByLabelText("Voice ID Ava Gradium"), { target: { value: "gr-ava" } });
    expect(screen.getByTestId("identifiers-state-ava")).toHaveTextContent("✓ complet");
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer les identifiants" }));
    await waitFor(() => expect(saveCharacterIdsToDB).toHaveBeenCalledTimes(1));
    expect(saveCharacterIdsToDB).toHaveBeenCalledWith({ max: { tavus: { faceId: "rMax" } }, ava: { tavus: { faceId: "rAva1" } } });
  });

  it("assigns a trained Face from the trainer without copying it by hand", async () => {
    render(<CharacterIdentifiersPanel />);
    fireEvent.click(await screen.findByRole("button", { name: "Attribuer à Ava" }));
    const ava = screen.getByTestId("identifiers-ava");
    expect(within(ava).getByLabelText("Tavus · Face ID Ava")).toHaveValue("rAvaFace");
  });
});
