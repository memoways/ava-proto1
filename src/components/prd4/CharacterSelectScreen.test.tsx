import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import CharacterSelectScreen from "./CharacterSelectScreen";

vi.mock("@/services/experienceOrchestration", () => ({
  getCharacterRuntimeReadiness: vi.fn(),
}));

import { getCharacterRuntimeReadiness } from "@/services/experienceOrchestration";

describe("CharacterSelectScreen", () => {
  beforeEach(() => {
    vi.mocked(getCharacterRuntimeReadiness).mockImplementation(async (characterKey) => ({
      characterKey,
      displayName: characterKey === "emma" ? "Emma" : "Max",
      enabled: true,
      ready: false,
      characterId: null,
      notionPageId: null,
      environmentId: null,
      promptUpdatedAt: null,
      openingLine: null,
      portraitUrl: characterKey === "emma" ? "https://portraits.example/emma-runtime.jpg" : "https://portraits.example/max-runtime.jpg",
      ttsProvider: null,
      ttsVoiceId: null,
      situationSummary: null,
    }));
  });

  it("offers Max and Emma even when the runtime checklist is incomplete", async () => {
    render(<CharacterSelectScreen onSelect={vi.fn()} />);
    await waitFor(() => expect(screen.getByRole("img", { name: "Portrait d’Emma" })).toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Appeler Max" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Appeler Emma" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Ava indisponible" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Léo indisponible" })).toBeInTheDocument();
  });

  it("hides Emma only when Orchestration has disabled her", async () => {
    vi.mocked(getCharacterRuntimeReadiness).mockResolvedValue({
      characterKey: "emma",
      displayName: "Emma",
      enabled: false,
      ready: false,
      characterId: null,
      notionPageId: null,
      environmentId: null,
      promptUpdatedAt: null,
      openingLine: null,
      portraitUrl: null,
      ttsProvider: null,
      ttsVoiceId: null,
      situationSummary: null,
    });
    render(<CharacterSelectScreen onSelect={vi.fn()} />);
    await waitFor(() => expect(screen.getByRole("button", { name: "Emma indisponible" })).toBeInTheDocument());
  });

  it("starts with Emma when the player picks her", async () => {
    const onSelect = vi.fn();
    render(<CharacterSelectScreen onSelect={onSelect} />);
    await waitFor(() => expect(screen.getByRole("img", { name: "Portrait d’Emma" })).toBeInTheDocument());
    screen.getByRole("button", { name: "Appeler Emma" }).click();
    expect(onSelect).toHaveBeenCalledWith("emma", expect.objectContaining({ characterKey: "emma" }));
  });

  it("uses the runtime portrait configured for Emma", async () => {
    render(<CharacterSelectScreen onSelect={vi.fn()} />);

    await waitFor(() => expect(screen.getByRole("img", { name: "Portrait d’Emma" }))
      .toHaveAttribute("src", "https://portraits.example/emma-runtime.jpg"));
  });

  it("keeps the selection cards focused on availability", async () => {
    vi.mocked(getCharacterRuntimeReadiness).mockImplementation(async (characterKey) => ({
      characterKey,
      displayName: characterKey === "emma" ? "Emma" : "Max",
      enabled: true,
      ready: true,
      characterId: null,
      notionPageId: null,
      environmentId: null,
      promptUpdatedAt: null,
      openingLine: null,
      portraitUrl: null,
      ttsProvider: null,
      ttsVoiceId: null,
      situationSummary: "Emma est dans l'appartement de Lausanne.",
    }));
    render(<CharacterSelectScreen onSelect={vi.fn()} />);

    await waitFor(() => expect(screen.getByRole("button", { name: "Appeler Emma" })).toBeInTheDocument());
    expect(screen.getAllByText("Disponible")).toHaveLength(2);
    expect(screen.queryByText("Emma est dans l'appartement de Lausanne.")).not.toBeInTheDocument();
  });
});

describe("CharacterSelectScreen — touch-first (tablet)", () => {
  it("enlarges « Revoir la vidéo d’introduction » only when touchFirst is set", () => {
    const { rerender } = render(<CharacterSelectScreen onSelect={vi.fn()} onReviewIntroduction={vi.fn()} />);
    const link = () => screen.getByRole("button", { name: "Revoir la vidéo d’introduction" });
    expect(link().className.split(" ")).not.toContain("min-h-11");
    rerender(<CharacterSelectScreen onSelect={vi.fn()} onReviewIntroduction={vi.fn()} touchFirst />);
    expect(link().className.split(" ")).toContain("min-h-11");
  });
});

describe("CharacterSelectScreen — end of experience", () => {
  it("shows a button leading to the questionnaire only when the experience can end", () => {
    const onEndExperience = vi.fn();
    const { rerender } = render(<CharacterSelectScreen onSelect={vi.fn()} />);
    const name = "Terminer et répondre au questionnaire";
    expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
    rerender(<CharacterSelectScreen onSelect={vi.fn()} onEndExperience={onEndExperience} />);
    screen.getByRole("button", { name }).click();
    expect(onEndExperience).toHaveBeenCalledTimes(1);
  });
});
