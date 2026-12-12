import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { VideoTriggerRow } from "@/services/videoTriggerService";

const row = (over: Partial<VideoTriggerRow>): VideoTriggerRow => ({
  id: "x", notion_id: "n", title: "t", type: "interlude", themes: [], video_url: "https://v/x",
  context: null, description: null, priority: 1, transition_style: null, post_video_context: null,
  updated_at: null, nature: "transformed", characters: ["all"], ...over,
});

const rows = [
  row({ id: "c1", title: "Rêve lumineux", nature: "transformed" }),
  row({ id: "e1", video_url: "https://gumlet.tv/watch/6a3177ccb02ffb1d837801ec", title: "Procès-verbal", nature: "extract", dialogue: "spoken", transcription: "MAX : Signez ici.", transcription_verified: false }),
  row({ id: "e2", video_url: "https://gumlet.tv/watch/6a3177ccb02ffb1d837801ec", title: "Couloir muet", nature: "extract", dialogue: "silent", after_reply: true, memory_refs: ["max:J-1.11", "max:J-9.99"] }),
  row({ id: "e3", video_url: "https://gumlet.tv/watch/6a3177ccb02ffb1d837801ec", title: "Dialogue inconnu", nature: "extract" }),
  row({ id: "e4", notion_id: "n4", video_url: "https://gumlet.tv/watch/6a3177ccbf17ac22ca44a8bc", title: "Cuisine parlée", nature: "extract", dialogue: "spoken" }),
];

vi.mock("@/services/videoTriggerService", () => ({
  listVideoTriggers: vi.fn(async () => rows),
  updateVideoTriggerOnNotion: vi.fn(),
  describeVideoWithAi: vi.fn(),
  transcribeVideoWithAi: vi.fn(async (id: string) => ({ ok: true, written: true, notion_id: id, transcription: "Voix 1 : Bonjour.", audio_bytes: 3 })),
}));
vi.mock("@/services/settingsService", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/services/settingsService")>()),
  loadVideoTriggerSettingsFromDB: vi.fn(async () => (await import("@/services/settingsService")).videoTriggerDefaults),
  loadExtractSettingsFromDB: vi.fn(async () => (await import("@/services/settingsService")).extractDefaults),
}));
vi.mock("@/services/videoSyncHistory", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/services/videoSyncHistory")>()),
  loadVideoSyncHistory: vi.fn(async () => []),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: () => ({ select: () => ({}) }) },
}));
vi.mock("@/services/videoDecisionLog", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/services/videoDecisionLog")>();
  return {
    ...actual,
    loadPlayCounts: vi.fn(async () => ({
      counts: [
        { videoId: "e1", title: "Procès-verbal", plays: 4, sessions: 2, lastPlayedAt: "2026-11-21T08:00:00.000Z" },
        { videoId: "c1", title: "Rêve lumineux", plays: 1, sessions: 1, lastPlayedAt: "2026-11-20T08:00:00.000Z" },
      ],
      zeroRows: false,
      error: null,
    })),
  };
});
vi.mock("@/services/memoryTexts", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/services/memoryTexts")>()),
  loadMemoryTexts: vi.fn(async () => ({
    status: "ready",
    byRef: new Map([["max:J-1.11", [{ title: "SOUVENIR MAX J-1.11 — L'hôtel", period: "Hier", body: "Tu entres dans l'hôtel." }]]]),
  })),
}));
vi.mock("@/components/CinematicPreview", () => ({ default: () => null }));

import VideoTriggersEditor from "@/components/VideoTriggersEditor";

describe("VideoTriggersEditor sections", () => {
  beforeEach(() => vi.clearAllMocks());

  it("lists only film extracts, with transcript status and their own rules, in the Extraits section", async () => {
    render(<VideoTriggersEditor scope="extracts" />);
    await waitFor(() => expect(screen.getByText("Procès-verbal")).toBeTruthy());
    expect(screen.queryByText("Rêve lumineux")).toBeNull();
    expect(screen.getByText("Couloir muet")).toBeTruthy();
    const statuses = screen.getAllByTestId("extract-transcript-status").map((el) => el.textContent);
    expect(statuses).toEqual(expect.arrayContaining(["Parlé · transcription à vérifier", "Sans dialogue", "Dialogue non renseigné"]));
    expect(screen.getByText("MAX : Signez ici.")).toBeTruthy();
    expect(await screen.findByTestId("extract-rules")).toBeTruthy();
    expect(screen.getAllByTestId("video-play-count").map((el) => el.textContent)).toEqual([
      "4 lectures · 2 sessions",
      "jamais jouée",
      "jamais jouée",
      "jamais jouée",
    ]);
    expect(screen.getByText(/dernière lecture/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "ouvrir l'onglet Décisions vidéo" }).getAttribute("href")).toBe("/admin/video/decisions-video");
    expect(screen.queryByText("Historique des décisions")).toBeNull();
  });

  it("states the souvenir rule and offers no other way to link", async () => {
    render(<VideoTriggersEditor scope="extracts" />);
    await screen.findByTestId("extract-rules");
    expect(screen.queryByRole("radio", { name: "Préférence" })).toBeNull();
    expect(screen.getByText(/code exact du souvenir que le personnage raconte/)).toBeTruthy();
  });

  it("shows the state of the « Après la réplique » box on each extract", async () => {
    render(<VideoTriggersEditor scope="extracts" />);
    const badges = (await screen.findAllByTestId("extract-after-reply")).map((el) => el.textContent);
    expect(badges.filter((text) => text === "Après la réplique : cochée")).toHaveLength(1);
    expect(badges.length).toBeGreaterThan(1);
  });

  it("lists the souvenirs of each extract with their text, and says which has none", async () => {
    render(<VideoTriggersEditor scope="extracts" />);
    expect(await screen.findByText("Max J-1.11")).toBeTruthy();
    const text = await screen.findByTestId("video-memory-text");
    expect(text).toHaveTextContent("Tu entres dans l'hôtel.");
    expect(text.closest("details")).not.toHaveAttribute("open");
    expect(screen.getByTestId("video-memory-missing")).toHaveTextContent("aucun texte indexé");
    expect(screen.getAllByText(/Aucun souvenir relié/)).toHaveLength(3);
  });

  it("says when the souvenir texts cannot be read, and keeps the references", async () => {
    const { loadMemoryTexts } = await import("@/services/memoryTexts");
    vi.mocked(loadMemoryTexts).mockResolvedValueOnce({ status: "empty" });
    render(<VideoTriggersEditor scope="extracts" />);
    expect(await screen.findByTestId("video-memories-unreadable")).toHaveTextContent("droits d'accès insuffisants ou index vide");
    expect(screen.getByText("Max J-9.99")).toBeTruthy();
    expect(screen.queryByTestId("video-memory-missing")).toBeNull();
  });

  it("states the cue timing the code applies", async () => {
    render(<VideoTriggersEditor scope="extracts" />);
    await screen.findByTestId("extract-rules");
    fireEvent.click(screen.getByRole("radio", { name: "À la phrase repère" }));
    expect(screen.getByText(/Phrase introuvable : après la première vraie phrase/)).toBeTruthy();
  });

  it("keeps extracts out of the cinematics section", async () => {
    render(<VideoTriggersEditor />);
    await waitFor(() => expect(screen.getByText("Rêve lumineux")).toBeTruthy());
    expect(screen.queryByText("Procès-verbal")).toBeNull();
    expect(screen.queryByTestId("extract-rules")).toBeNull();
    expect(screen.queryByTestId("video-memories")).toBeNull();
  });

  it("folds the smartphone presentation trial, apart from the durable cinematic rules", async () => {
    render(<VideoTriggersEditor />);
    const fold = await screen.findByTestId("test-settings-cinematics");
    expect(fold.tagName).toBe("DETAILS");
    expect(fold).not.toHaveAttribute("open");
    expect(fold).toContainElement(screen.getByTestId("smartphone-video-mode"));
    expect(fold).toHaveTextContent("en mesure");
    expect(fold).not.toContainElement(screen.getByTestId("cinematic-presentation"));
    expect(fold).not.toContainElement(screen.getByTestId("cinematic-mute-smartphone"));
  });

  it("offers Transcrire only on spoken extracts and says why the others cannot", async () => {
    render(<VideoTriggersEditor scope="extracts" />);
    await waitFor(() => expect(screen.getByText("Cuisine parlée")).toBeTruthy());
    expect(screen.getAllByTestId("extract-transcribe-one").map((b) => b.textContent)).toEqual(["Retranscrire", "Transcrire"]);
    const reasons = screen.getAllByTestId("extract-transcribe-blocked").map((el) => el.textContent);
    expect(reasons).toEqual(expect.arrayContaining([expect.stringMatching(/silencieux/), expect.stringMatching(/non renseigné/)]));
  });

  it("counts spoken extracts without transcription, confirms, then transcribes them", async () => {
    const { transcribeVideoWithAi } = await import("@/services/videoTriggerService");
    vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<VideoTriggersEditor scope="extracts" />);
    fireEvent.click(await screen.findByTestId("video-ai-menu"));
    const bulk = await screen.findByTestId("extract-transcribe-bulk");
    expect(bulk.textContent).toContain("(1)");
    fireEvent.click(bulk);
    await waitFor(() => expect(transcribeVideoWithAi).toHaveBeenCalledWith("n4", { reanalyze: false }));
    expect(window.confirm).toHaveBeenCalledWith(expect.stringContaining("1 vidéo(s) envoyée(s) à l'IA"));
    await waitFor(() => expect(screen.getByText("Voix 1 : Bonjour.")).toBeTruthy());
  });

  it("keeps Notion sync folded until the toggle is opened", async () => {
    render(<VideoTriggersEditor />);
    await waitFor(() => expect(screen.getByText("Rêve lumineux")).toBeTruthy());
    const toggle = screen.getByTestId("notion-video-sync-toggle");
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("button", { name: "Synchroniser avec Notion" })).toBeNull();
    fireEvent.click(toggle);
    expect(await screen.findByRole("button", { name: "Synchroniser avec Notion" })).toBeTruthy();
  });

  it("shows no transcription panel in the cinematics section", async () => {
    render(<VideoTriggersEditor />);
    fireEvent.click(await screen.findByTestId("video-ai-menu"));
    expect(screen.getByRole("button", { name: /Analyser les vidéos sans description/ })).toBeTruthy();
    expect(screen.queryByTestId("extract-transcribe-panel")).toBeNull();
  });

  it("opens and edits nothing without writing, and shows the action bar only for a change", async () => {
    const settings = await import("@/services/settingsService");
    const save = vi.spyOn(settings, "saveVideoTriggerSettingsToDB");
    render(<VideoTriggersEditor />);
    await screen.findByTestId("cinematic-choice");
    expect(screen.queryByTestId("admin-action-bar")).toBeNull();
    expect(screen.queryByRole("button", { name: "Enregistrer" })).toBeNull();
    fireEvent.click(screen.getByRole("switch", { name: "Cinématiques actives" }));
    expect(screen.getByTestId("admin-action-bar")).toHaveTextContent("1 changement non enregistré");
    fireEvent.click(screen.getByRole("button", { name: "Annuler les changements" }));
    expect(screen.queryByTestId("admin-action-bar")).toBeNull();
    expect(save).not.toHaveBeenCalled();
  });

  it("groups the cinematic settings in four shooting blocks; the story spacing stays off and its number locked", async () => {
    render(<VideoTriggersEditor />);
    for (const id of ["cinematic-choice", "cinematic-rhythm", "cinematic-start", "cinematic-sound"]) expect(await screen.findByTestId(id)).toBeTruthy();
    expect(screen.getByText("Le choix du plan")).toBeTruthy();
    expect(screen.getByText("Le rythme du montage")).toBeTruthy();
    expect(screen.getByTestId("cinematic-recount-spacing")).toHaveAttribute("aria-checked", "false");
    expect(screen.getByTestId("cinematic-recount-between")).toBeDisabled();
    fireEvent.click(screen.getByTestId("cinematic-recount-spacing"));
    expect(screen.getByTestId("cinematic-recount-between")).not.toBeDisabled();
    expect(screen.getByTestId("admin-action-bar")).toHaveTextContent("1 changement non enregistré");
  });

  it("searches the catalogue and offers a compact list", async () => {
    render(<VideoTriggersEditor scope="extracts" />);
    await screen.findByText("Procès-verbal");
    fireEvent.change(screen.getByRole("searchbox", { name: "Rechercher une vidéo" }), { target: { value: "proces" } });
    expect(screen.getByTestId("video-count")).toHaveTextContent("1 sur 4");
    expect(screen.queryByText("Couloir muet")).toBeNull();
    fireEvent.click(screen.getByTestId("video-view-list"));
    expect(screen.getAllByTestId("video-row")).toHaveLength(1);
    fireEvent.change(screen.getByRole("searchbox", { name: "Rechercher une vidéo" }), { target: { value: "zzz" } });
    expect(screen.getByText("Aucune vidéo ne correspond à cette recherche.")).toBeTruthy();
  });
});
