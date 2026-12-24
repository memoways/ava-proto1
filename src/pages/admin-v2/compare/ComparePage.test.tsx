import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openFolds, renderAdmin } from "@/test/adminPage";
import { compareEnvironments } from "@/services/environmentComparison";
import type { EnvironmentComparisonRead } from "@/services/environmentComparisonReader";
import { ENVIRONMENTS } from "@/services/environmentContext";
import { compareWithReference, REFERENCE_ENVIRONMENT, referenceFromEnvironment } from "@/services/environmentReference";
import ComparePage from "./ComparePage";

const read = vi.hoisted(() => vi.fn());
vi.mock("@/services/environmentComparisonReader", () => ({ readEnvironmentComparison: read }));

const tokens = (environment_id: string, value: number) => ({ key: "ava_llm_settings", environment_id, value: { LLM_MAX_TOKENS: value } });
const everywhere = ENVIRONMENTS.map(({ id }) => tokens(id, id === "sandbox-benoit" ? 700 : 360));

async function answer(settings = everywhere, over: Partial<EnvironmentComparisonRead> = {}): Promise<EnvironmentComparisonRead> {
  const input = { settings, profiles: [], prompts: [], versions: settings.map(({ environment_id }) => ({ environment_id, version_number: 1, config: { note: "a" }, prompt: "Consigne" })), characters: [] };
  return {
    comparison: compareEnvironments(settings, [...input.versions]),
    reference: await compareWithReference(input, await referenceFromEnvironment(input, REFERENCE_ENVIRONMENT, "2026-12-08T15:00:00Z")),
    videoWarnings: [{ environmentId: "sandbox-benoit", warnings: [
      { level: "blocking", character: null, message: "Aucune orchestration publiée.", where: "gamemaster" },
      { level: "check", character: null, message: "Le réglage général est sur « Voix ».", where: "streaming-avatar" },
    ] }],
    recentCalls: [],
    emptyTables: [],
    readAt: "2026-12-08T15:00:00Z",
    latestUpdate: null,
    ...over,
  } as EnvironmentComparisonRead;
}
async function open() {
  renderAdmin(<ComparePage />);
  await screen.findByRole("region", { name: "La vidéo sort-elle ?" });
  openFolds();
  return { video: within(screen.getByRole("region", { name: "La vidéo sort-elle ?" })), gaps: within(screen.getByRole("region", { name: "Qui ne suit pas la sandbox d’Ulrich ?" })), table: within(screen.getByRole("region", { name: "Réglages vus ou entendus par le joueur" })) };
}

describe("Comparer les environnements, nouvel admin", () => {
  beforeEach(() => { read.mockReset(); });
  afterEach(cleanup);

  it("répond d'abord : ce qui bloque la vidéo et qui s'écarte", async () => {
    read.mockResolvedValue(await answer());
    const { video, gaps } = await open();
    expect(video.getByText("Un réglage bloque : Benoît.")).toBeInTheDocument();
    expect(video.getByText("2 réglages à voir")).toHaveClass("adm2-tag-bad");
    expect(video.getAllByText("réglages vidéo corrects")).toHaveLength(4);
    // The settings are on these pages of the new admin, not on those of the old tabs.
    expect(video.getByRole("link", { name: "Game Master" })).toHaveAttribute("href", "/admin/conversation/reglages-game-master");
    expect(video.getByRole("link", { name: "Appareils" })).toHaveAttribute("href", "/admin/diffusion/appareils");
    expect(gaps.getByText("Différent pour le joueur : Benoît.")).toBeInTheDocument();
    expect(gaps.getByText("360")).toBeInTheDocument();
    expect(gaps.getByText("700")).toBeInTheDocument();
    expect(gaps.getAllByText("suit la référence")).toHaveLength(3);
  });

  it("montre d'abord les réglages différents, puis filtre par statut, domaine et mot", async () => {
    read.mockResolvedValue(await answer());
    const { table } = await open();
    const rows = () => [...document.querySelectorAll("[data-field]")].map((row) => row.getAttribute("data-field"));
    expect(rows()).toEqual(["llm.maxTokens"]);
    expect([...document.querySelectorAll('[data-field="llm.maxTokens"] [data-off-reference]')].map((cell) => cell.getAttribute("data-environment"))).toEqual(["sandbox-benoit"]);
    fireEvent.click(table.getByRole("button", { name: /^Tous \(/ }));
    const all = rows().length;
    expect(table.getByRole("button", { name: `Tous (${all})` })).toHaveAttribute("aria-pressed", "true");
    const domain = table.getByLabelText("Domaine") as HTMLSelectElement;
    fireEvent.change(domain, { target: { value: domain.options[1].value } });
    expect(rows().length).toBeLessThan(all);
    fireEvent.change(domain, { target: { value: "" } });
    fireEvent.change(table.getByLabelText("Chercher un réglage"), { target: { value: "llm_max_tokens" } });
    expect(rows()).toEqual(["llm.maxTokens"]);
    fireEvent.change(table.getByLabelText("Chercher un réglage"), { target: { value: "introuvable" } });
    expect(table.getByText("Aucun réglage pour ces filtres.")).toBeInTheDocument();
  });

  it("cache les champs identiques du tableau technique tant qu'on ne les demande pas", async () => {
    read.mockResolvedValue(await answer(ENVIRONMENTS.map(({ id }) => tokens(id, 360))));
    await open();
    const table = within(screen.getByRole("region", { name: "Écarts à la sandbox d’Ulrich, champ par champ" }));
    expect(table.queryByText("LLM_MAX_TOKENS")).toBeNull();
    fireEvent.click(table.getByLabelText("Montrer aussi les champs identiques"));
    expect(table.getByText("LLM_MAX_TOKENS")).toBeInTheDocument();
  });

  it("ne dit jamais « corrects » ni « suit la référence » d'un environnement non lu", async () => {
    read.mockResolvedValue(await answer([tokens("prod", 360), tokens("sandbox-benoit", 360)], { videoWarnings: [] }));
    const { video, gaps } = await open();
    expect(screen.getByRole("alert")).toHaveTextContent("Aucune donnée lue pour Ulrich, Romed, Julien.");
    expect(video.getByText("Non confirmé : Ulrich, Romed, Julien.")).toBeInTheDocument();
    expect(video.getAllByText("lecture non confirmée")).toHaveLength(3);
    // The reference itself was not read: nobody can be said to follow it.
    expect(gaps.queryByText("suit la référence")).toBeNull();
    expect(gaps.getByText(/Lecture incomplète : à confirmer\./)).toBeInTheDocument();
  });

  it("signale les tables rendues vides", async () => {
    read.mockResolvedValue(await answer(everywhere, { emptyTables: ["character_prompts"], videoWarnings: [] }));
    const { video } = await open();
    expect(screen.getByRole("alert")).toHaveTextContent("Aucune ligne lue : character_prompts.");
    expect(video.queryByText("réglages vidéo corrects")).toBeNull();
  });

  it("dit une lecture impossible, et garde l'ancienne lecture datée", async () => {
    read.mockRejectedValueOnce(new Error("lecture refusée"));
    renderAdmin(<ComparePage />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Lecture impossible. lecture refusée");
    expect(screen.queryByRole("region", { name: "La vidéo sort-elle ?" })).toBeNull();
    read.mockResolvedValueOnce(await answer());
    fireEvent.click(screen.getByRole("button", { name: "Relire les réglages" }));
    await screen.findByRole("region", { name: "La vidéo sort-elle ?" });
    expect(screen.queryByRole("alert")).toBeNull();
    read.mockRejectedValueOnce(new Error("réseau coupé"));
    fireEvent.click(screen.getByRole("button", { name: "Relire les réglages" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Ce qui suit date de la lecture du 8 déc. 2026");
    expect(screen.getByRole("region", { name: "La vidéo sort-elle ?" })).toBeInTheDocument();
  });
});
