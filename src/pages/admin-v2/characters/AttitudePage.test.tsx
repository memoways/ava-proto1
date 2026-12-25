import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ReferenceLinesPanel } from "@/components/admin/ReferenceLinesPanel";
import GameMasterConfigTab from "@/components/GameMasterConfigTab";
import { missingSettings, openFolds, renderAdmin, saveBar, saveFromBar, TEST_ENVIRONMENT } from "@/test/adminPage";
import { failFake, fakeOtherWrites, setFakeTable } from "@/test/fakeAdminClient";
import { fakeRow, fakeWrites, setFakeRow } from "@/test/fakeAdminSettings";
import { getDefaultGameplaySettings, type GameplaySettings } from "@/services/settingsService";
import { base, elsewhere, online, resetVersions, row, version, withEditor } from "../gm/gmTestVersions";
import AttitudePage from "./AttitudePage";

vi.mock("@/integrations/supabase/client", async () => ({ supabase: (await import("@/test/fakeAdminClient")).fakeAdminClient }));

const KEY = "ava_gameplay_settings";
const frameOn = { ...base, frame: { ...base.frame!, enabled: true } };
const open = async () => {
  renderAdmin(<AttitudePage />);
  await screen.findByLabelText("Dire au personnage qui l’appelle");
  await screen.findByLabelText("Au début : mots environ");
  openFolds();
};
const field = (name: string) => screen.getByLabelText(name);
const change = (name: string, value: string) => fireEvent.change(field(name), { target: { value } });
const pace = () => (fakeRow(KEY, TEST_ENVIRONMENT) as GameplaySettings).SPEECH_PACE;

describe("Attitude et parole", () => {
  beforeEach(() => resetVersions());
  afterEach(cleanup);

  it("montre les réglages communs à tous les personnages, sans rien écrire", async () => {
    await open();
    const page = screen.getByTestId("attitude-page");
    const missing = missingSettings("personnages", page, (id) => !/^(appel-parole-|gm-|personnages-repliques-)/.test(id) || id === "gm-active-characters");
    expect(missing).toEqual([]);
    expect(page).toHaveTextContent("Ces réglages valent pour tous les personnages");
    expect(screen.getByRole("link", { name: "Publier dans Game Master" })).toHaveAttribute("href", expect.stringContaining("reglages-game-master"));
    expect(fakeWrites()).toEqual([]);
    expect(fakeOtherWrites()).toEqual([]);
  });

  it("enregistre l'attitude dans la version, sans effacer ce que Game Master vient d'enregistrer", async () => {
    await open();
    fireEvent.click(field("Dire au personnage qui l’appelle"));
    fireEvent.click(screen.getByRole("button", { name: "Ouvert dès le départ" }));
    change("Vitesse à laquelle il se confie", "2");
    elsewhere({ config: withEditor({ tone: "directive" }) });
    await saveFromBar();
    expect(row().config).toMatchObject({ frame: { enabled: true, posture: "open" }, editor: { tone: "directive", guardrails: { opennessPace: "fast" } } });
    expect(fakeWrites()).toEqual([]);
  });

  it("enregistre les longueurs dans les réglages de l'appel, comme l'admin actuel", async () => {
    await open();
    setFakeRow(KEY, TEST_ENVIRONMENT, { ...getDefaultGameplaySettings(), RAG_TOP_K: 17 });
    change("Au début : mots environ", "55");
    change("Confiance au plus tôt à l’échange", "3");
    expect(screen.getByText(/Sera ajusté à l’enregistrement/)).toHaveTextContent("5");
    await saveFromBar();
    const mine = pace();
    expect(fakeOtherWrites()).toEqual([]);
    expect(fakeRow(KEY, TEST_ENVIRONMENT)).toMatchObject({ RAG_TOP_K: 17 });

    cleanup();
    resetVersions();
    renderAdmin(<GameMasterConfigTab />);
    fireEvent.change(await screen.findByLabelText("Début : mots environ"), { target: { value: "55" } });
    change("Confiance au plus tôt à l’échange", "3");
    fireEvent.blur(field("Confiance au plus tôt à l’échange"));
    await saveFromBar();
    expect(mine).toEqual(pace());
  });

  it("dit quand un réglage est sans effet", async () => {
    resetVersions([version({ config: { ...frameOn, editor: { ...base.editor, gmMode: "light" } } }), online]);
    await open();
    expect(screen.getByText(/La vitesse est sans effet/)).toBeInTheDocument();
    expect(screen.queryByText(/L’attitude est sans effet/)).toBeNull();
    fireEvent.click(field("Dire au personnage qui l’appelle"));
    expect(screen.getByText(/L’attitude est sans effet/)).toBeInTheDocument();
  });

  it("garde chaque partie utilisable quand l'autre n'est pas lue", async () => {
    failFake("experience_orchestration_versions");
    renderAdmin(<AttitudePage />);
    expect(await screen.findByText(/Versions du Game Master non lues/)).toBeInTheDocument();
    expect(await screen.findByLabelText("Au début : mots environ")).toBeEnabled();
    expect(screen.queryByLabelText("Dire au personnage qui l’appelle")).toBeNull();
  });

  it("allume les répliques de référence, comme l'admin actuel, et dit ce qui est en place et retenu", async () => {
    setFakeTable("character_reference_lines", [
      { environment_id: TEST_ENVIRONMENT, character_key: "max", question: "Question ?", reply: "Réponse inventée.", synced_at: "2026-12-25T10:00:00Z" },
    ]);
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ lines: { max: 1, emma: 0 }, removed: 0, held: [{ character: "Max", question: "Autre ?" }], unticked: 0, empty: 0 })));
    try {
      const label = "Montrer les répliques de référence au personnage";
      await open();
      expect(await screen.findByText(/1 réplique pour Max, 0 réplique pour Emma/)).toBeInTheDocument();
      fireEvent.click(await screen.findByRole("switch", { name: label }));
      await saveFromBar();
      expect(fakeRow("ava_reference_lines", TEST_ENVIRONMENT)).toEqual({ enabled: true });
      fireEvent.click(screen.getByRole("button", { name: "Synchroniser les répliques" }));
      expect(await screen.findByText(/Retenue, à corriger dans Notion : Max, « Autre \? »/)).toBeInTheDocument();
      expect(JSON.parse(String(vi.mocked(fetch).mock.calls[0][1]?.body))).toEqual({ environment_id: TEST_ENVIRONMENT });

      cleanup();
      resetVersions();
      renderAdmin(<ReferenceLinesPanel />);
      const toggle = await screen.findByRole("switch", { name: label });
      expect(await screen.findByText(/Aucune réplique ici/)).toBeInTheDocument();
      fireEvent.click(toggle);
      await saveFromBar();
      expect(fakeRow("ava_reference_lines", TEST_ENVIRONMENT)).toEqual({ enabled: true });
    } finally { vi.unstubAllGlobals(); }
  });

  it("annule tout depuis la barre, attitude et longueurs", async () => {
    await open();
    fireEvent.click(field("Dire au personnage qui l’appelle"));
    change("Au début : mots environ", "55");
    fireEvent.click(within(await saveBar()).getByRole("button", { name: "Tout annuler", hidden: true }));
    await waitFor(() => expect(screen.queryByTestId("unsaved-bar")).toBeNull());
    expect(field("Au début : mots environ")).toHaveValue(40);
  });
});
