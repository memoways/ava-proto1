import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import CharacterSelectScreen from "./CharacterSelectScreen";

vi.mock("@/services/experienceOrchestration", () => ({
  getCharacterRuntimeReadiness: vi.fn(),
  fetchPublishedActiveCharacters: vi.fn(async () => ["max", "emma"]),
  fetchPinnedDirectorRuntime: vi.fn(async () => ({ config: { activeCharacters: ["max", "emma"] } })),
}));

import { fetchPinnedDirectorRuntime, fetchPublishedActiveCharacters, getCharacterRuntimeReadiness, type CharacterRuntimeReadiness } from "@/services/experienceOrchestration";

const NAMES = { max: "Max", emma: "Emma", ava: "Ava", leo: "Léo" } as const;
const profileOf = (characterKey: keyof typeof NAMES, over: Partial<CharacterRuntimeReadiness> = {}): CharacterRuntimeReadiness => ({
  characterKey, displayName: NAMES[characterKey], enabled: true, ready: true, characterId: null, notionPageId: null, environmentId: null,
  promptUpdatedAt: null, openingLine: null, portraitUrl: `https://portraits.example/${characterKey}-runtime.jpg`, ttsProvider: null, ttsVoiceId: null, situationSummary: null, ...over,
});

describe("CharacterSelectScreen", () => {
  beforeEach(() => {
    vi.mocked(fetchPublishedActiveCharacters).mockResolvedValue(["max", "emma"]);
    vi.mocked(getCharacterRuntimeReadiness).mockImplementation(async (characterKey) => profileOf(characterKey, { ready: false }));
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
    vi.mocked(getCharacterRuntimeReadiness).mockImplementation(async (characterKey) => profileOf(characterKey, { enabled: characterKey !== "emma", ready: false }));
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
    vi.mocked(getCharacterRuntimeReadiness).mockImplementation(async (characterKey) => profileOf(characterKey, { situationSummary: "Emma est dans l'appartement de Lausanne." }));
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

describe("CharacterSelectScreen — Ava, opened by the data of the environment", () => {
  const ava = (over: Partial<CharacterRuntimeReadiness> = {}) => vi.mocked(getCharacterRuntimeReadiness)
    .mockImplementation(async (characterKey) => profileOf(characterKey, characterKey === "ava" ? over : {}));
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

  beforeEach(() => {
    vi.mocked(fetchPublishedActiveCharacters).mockReset().mockResolvedValue(["max", "emma", "ava"]);
    vi.mocked(fetchPinnedDirectorRuntime).mockClear();
    ava();
  });

  it("offers her when her profile is complete and the Game Master lists her, Léo staying closed", async () => {
    const onSelect = vi.fn();
    render(<CharacterSelectScreen onSelect={onSelect} />);
    await waitFor(() => expect(screen.getByRole("button", { name: "Appeler Ava" })).toBeEnabled());
    expect(screen.getByRole("img", { name: "Portrait d’Ava" })).toHaveAttribute("src", "https://portraits.example/ava-runtime.jpg");
    expect(screen.getByRole("button", { name: "Léo indisponible" })).toBeInTheDocument();
    screen.getByRole("button", { name: "Appeler Ava" }).click();
    expect(onSelect).toHaveBeenCalledWith("ava", expect.objectContaining({ characterKey: "ava" }));
  });

  it.each([
    ["not in the Game Master list", () => vi.mocked(fetchPublishedActiveCharacters).mockResolvedValue(["max", "emma"])],
    ["a list that cannot be read", () => vi.mocked(fetchPublishedActiveCharacters).mockResolvedValue(null)],
    ["a disabled profile", () => ava({ enabled: false, ready: false })],
    ["an incomplete profile", () => ava({ ready: false })],
  ])("keeps her closed with %s, Max and Emma unchanged", async (_case, arrange) => {
    arrange();
    render(<CharacterSelectScreen onSelect={vi.fn()} />);
    await settle();
    expect(screen.getByRole("button", { name: "Ava indisponible" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Portrait d’Ava" }).getAttribute("src")).not.toContain("runtime");
    expect(screen.getByRole("button", { name: "Appeler Max" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Appeler Emma" })).toBeEnabled();
  });

  it("follows the version of the open session, not the one published since", async () => {
    vi.mocked(fetchPinnedDirectorRuntime).mockResolvedValueOnce({ config: { activeCharacters: ["max", "emma"] } } as never);
    render(<CharacterSelectScreen onSelect={vi.fn()} sessionId="session-1" />);
    await settle();
    expect(fetchPinnedDirectorRuntime).toHaveBeenCalledWith("session-1");
    expect(fetchPublishedActiveCharacters).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Ava indisponible" })).toBeInTheDocument();
  });
});
