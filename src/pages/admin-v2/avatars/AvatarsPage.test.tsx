import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import StreamingAvatarConfigTab from "@/components/StreamingAvatarConfigTab";
import { missingSettings, renderAdmin, saveBar, saveFromBar, TEST_ENVIRONMENT } from "@/test/adminPage";
import { failFakeReads, fakeRow, fakeWrites, onNextFakeWrite, setFakeRow } from "@/test/fakeAdminSettings";
import { fakeOtherWrites, resetFakeAdminClient } from "@/test/fakeAdminClient";
import * as orchestration from "@/services/experienceOrchestration";
import { OUTPUT_SETTINGS_KEY, STREAMING_AVATAR_SETTINGS_KEY as KEY } from "@/services/streamingAvatar/settings";
import { DEVICE_SERVICES_KEY } from "@/services/deviceServices";
import AvatarsPage from "./AvatarsPage";
import { isSharedField } from "./avatarGuards";

const api = vi.hoisted(() => ({ getAvatarProviderStatus: vi.fn(), checkTavusConfiguration: vi.fn(), checkAnamConfiguration: vi.fn(), startAvatarSession: vi.fn(), endAvatarSession: vi.fn() }));
const live = vi.hoisted(() => ({ createPRD4Session: vi.fn(), createResponseOutput: vi.fn() }));
vi.mock("@/integrations/supabase/client", async () => ({ supabase: (await import("@/test/fakeAdminClient")).fakeAdminClient }));
vi.mock("@/services/streamingAvatar/api", async (original) => ({ ...(await original<object>()), ...api }));
vi.mock("@/services/streamingAvatar", async (original) => ({ ...(await original<object>()), createResponseOutput: live.createResponseOutput }));
vi.mock("@/services/prd4Session", async (original) => ({ ...(await original<object>()), createPRD4Session: live.createPRD4Session }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() } }));

const prod = {
  activeProvider: "tavus", tavus: { replicaId: "face-general", personaId: "pal-general" }, heygen: { avatarId: "avatar-h", voiceId: "voix-h" },
  anam: { avatarId: "avatar-a", voiceId: "voix-a" }, characterIds: { max: { tavus: { faceId: "face-max" } } },
};
const own = { activeProvider: "tavus", connectionTimeoutMs: 9000, tavus: { emotion: "sadness" }, characterLinks: { max: { provider: "tavus" } } };
const base = (environments: object = { prod, [TEST_ENVIRONMENT]: own }) =>
  resetFakeAdminClient(Object.entries(environments).map(([environment_id, value]) => ({ key: KEY, environment_id, value })));
type Row = Record<string, Record<string, unknown>>;
const row = (environment: string) => fakeRow(KEY, environment) as Row;
const page = () => screen.getByTestId("avatars-page");
const open = async () => { const result = renderAdmin(<AvatarsPage />); await screen.findByText("Service vidéo utilisé"); return result; };
const view = (name: string) => fireEvent.click(within(screen.getByRole("group", { name: "Réglages du service" })).getByRole("button", { name: new RegExp(`^${name}`) }));
const type = (name: string, value: string) => fireEvent.change(screen.getByLabelText(name), { target: { value } });
const pick = (name: string, label: string) => {
  const select = screen.getByLabelText(name) as HTMLSelectElement;
  fireEvent.change(select, { target: { value: [...select.options].find((option) => option.text.startsWith(label))!.value } });
};
const pressSave = async () => fireEvent.click(within(await saveBar()).getByRole("button", { name: "Enregistrer" }));
const answer = async (name: string) => {
  const question = await screen.findByRole("alertdialog");
  const text = question.textContent;
  fireEvent.click(within(question).getByRole("button", { name }));
  return text;
};
const barGone = () => waitFor(() => expect(screen.queryByTestId("unsaved-bar")).toBeNull());

/** A video session of which the test decides each step. */
function fakeOutput() {
  let speak: (value: unknown) => void = () => {};
  let connect: () => void = () => {};
  const output = {
    externalSessionId: "session-service-1", attachMedia: vi.fn(), interrupt: vi.fn(() => speak({ status: "interrupted", started: true, playedSegments: 0, generatedSegments: 1, firstPlaybackStartMs: null, playbackTotalMs: null })),
    dispose: vi.fn(async () => {}),
    prepare: vi.fn(() => new Promise<void>((resolve) => { connect = resolve; })),
    renderText: vi.fn((_text: string, { signal }: { signal: AbortSignal }) => new Promise((resolve, reject) => { speak = resolve; signal.addEventListener("abort", () => reject(new Error("stop"))); })),
  };
  live.createResponseOutput.mockResolvedValue(output);
  return { output, connect: () => act(async () => connect()), speak: () => act(async () => speak({ status: "played", started: true, playedSegments: 1, generatedSegments: 1, firstPlaybackStartMs: 420, playbackTotalMs: 3000 })) };
}
const startTest = async () => { fireEvent.click(screen.getByRole("button", { name: "Tester l’avatar" })); return answer("Ouvrir et tester"); };

describe("Avatars vidéo, nouvel admin", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    api.getAvatarProviderStatus.mockResolvedValue({ heygen: true, tavus: true, anam: true, lemonslice: false, nuance: false });
    live.createPRD4Session.mockResolvedValue("11111111-2222-4333-8444-555555555555");
    base();
  });
  afterEach(() => { cleanup(); vi.restoreAllMocks(); });

  it("montre les 92 réglages, un service à la fois, sans rien écrire", async () => {
    await open();
    let missing = missingSettings("avatars", page());
    const look = () => { const now = missingSettings("avatars", page()); missing = missing.filter((id) => now.includes(id)); };
    const engine = (name: string) => { fireEvent.click(within(screen.getByRole("group", { name: "Moteur de voix affiché" })).getByRole("button", { name })); look(); };
    for (const name of ["HeyGen", "LemonSlice", "Nuance", "Anam"]) {
      view(name); look();
      if (name === "HeyGen" || name === "Anam") for (const one of ["ElevenLabs", "Cartesia", "Fish"]) engine(one);
    }
    pick("Style de jeu", "Pré"); look();
    pick("Lèvres et voix ensemble", "Manuel"); look();
    expect(missing).toEqual([]);
    expect(page()).toHaveTextContent("Partagé avec la production");
    expect(fakeWrites()).toEqual([]);
    expect(fakeOtherWrites()).toEqual([]);
  });

  it("dit d'abord qui utilise quoi, les secrets et les manques", async () => {
    await open();
    await waitFor(() => expect(page()).toHaveTextContent("Secret configuré"));
    expect(screen.getAllByText("Secret absent")).toHaveLength(2);
    expect(within(screen.getByRole("region", { name: "Tavus par personnage" })).getByText("face-max")).toBeInTheDocument();
    view("LemonSlice");
    expect(screen.getByRole("region", { name: "Essentiel : LemonSlice" })).toHaveTextContent("Manque le visage ou l’image");
    cleanup();
    api.getAvatarProviderStatus.mockRejectedValue(new Error("coupé"));
    await open();
    await waitFor(() => expect(screen.getAllByText("Statut inconnu")).toHaveLength(5));
    expect(page()).toHaveTextContent("Présence des secrets non lue.");
  });

  it("nomme les appareils quand l'un d'eux a son propre service, comme le jeu", async () => {
    vi.spyOn(orchestration, "getCharacterRuntimeReadiness").mockResolvedValue({ ttsProvider: "elevenlabs", ttsVoiceId: "voix-x" } as never);
    resetFakeAdminClient([
      { key: KEY, environment_id: "prod", value: { ...prod, characterLinks: {} } },
      { key: OUTPUT_SETTINGS_KEY, environment_id: "prod", value: { mode: "streaming_avatar" } },
      { key: DEVICE_SERVICES_KEY, environment_id: "prod", value: { version: 2, tablet: { output: "settings" }, desktop: { output: "settings", avatarProvider: "anam" } } },
    ]);
    await open();
    const state = screen.getByRole("region", { name: "Au prochain appel" });
    await waitFor(() => expect(state).toHaveTextContent("Max en Tavus sur tablette et en Anam sur ordinateur, Emma en voix seule"));
    const services = screen.getByRole("region", { name: "Service vidéo utilisé" });
    expect(services).toHaveTextContent("Max (tablette)");
    expect(services).toHaveTextContent("Max (ordinateur)");
    expect(page()).toHaveTextContent("Utilisé par Max (tablette)");
    const table = screen.getByRole("region", { name: "Voix réellement jouée" });
    for (const name of [/^Avec la vidéo allumée/, /^Ordinateur/]) expect(within(table).getByRole("row", { name })).toHaveTextContent("Anam");
  });

  it("garde la saisie de chaque service et enregistre le même objet que l'admin actuel, changement d'un collègue compris", async () => {
    await open();
    type("Durée maximale de la vidéo", "1200");
    view("HeyGen");
    type("Langue", "en");
    fireEvent.click(screen.getByRole("radio", { name: /Anam/ }));
    view("Tavus");
    expect(screen.getByLabelText("Durée maximale de la vidéo")).toHaveValue(1200);
    expect(within(screen.getByRole("group", { name: "Réglages du service" })).getByRole("button", { name: "HeyGen · 1 modifié" })).toBeInTheDocument();
    // Another page saves the delay meanwhile.
    setFakeRow(KEY, TEST_ENVIRONMENT, { ...own, connectionTimeoutMs: 15000 });
    await saveFromBar();
    const mine = [row(TEST_ENVIRONMENT), row("prod")];
    expect(mine[0]).toMatchObject({ activeProvider: "anam", connectionTimeoutMs: 15000, tavus: { maxDurationSeconds: 1200, emotion: "sadness" }, heygen: { language: "en" }, characterLinks: { max: { provider: "tavus" } } });
    expect(mine[1]).toMatchObject({ activeProvider: "tavus", tavus: { replicaId: "face-general", personaId: "pal-general" }, heygen: { avatarId: "avatar-h" } });
    expect(JSON.stringify(mine[0])).not.toContain("face-general");

    cleanup();
    localStorage.clear();
    base({ prod, [TEST_ENVIRONMENT]: { ...own, connectionTimeoutMs: 15000 } });
    const { container } = renderAdmin(<StreamingAvatarConfigTab />);
    const change = (label: string, value: string) => fireEvent.change([...container.querySelectorAll("label")].find((node) => node.textContent === label)!.parentElement!.querySelector("input")!, { target: { value } });
    await screen.findByText("Streaming Avatar Config");
    await waitFor(() => expect(container.textContent).toContain("Face ID (ex-Replica ID)"));
    change("Durée maximale (s)", "1200");
    fireEvent.click(screen.getByText("HeyGen LiveAvatar").closest("button")!);
    change("Langue", "en");
    fireEvent.click(screen.getByText("Anam").closest("button")!);
    await saveFromBar();
    expect([row(TEST_ENVIRONMENT), row("prod")]).toEqual(mine);
  });

  it("demande avant de changer un identifiant partagé, et ne l'écrit pas si on refuse", async () => {
    await open();
    type("Visage", "face-neuve");
    await pressSave();
    expect(await answer("Annuler")).toContain("Visage (face-general → face-neuve)");
    expect(fakeWrites()).toEqual([]);
    await pressSave();
    await answer("Enregistrer partout");
    await barGone();
    expect(row("prod").tavus).toMatchObject({ replicaId: "face-neuve", personaId: "pal-general" });
    expect(row(TEST_ENVIRONMENT).tavus).not.toHaveProperty("replicaId");
  });

  it("connaît tous les champs partagés de l'inventaire", () => {
    for (const path of [["heygen", "contextId"], ["anam", "avatarModel"], ["lemonslice", "agentImageUrl"], ["nuance", "personaId"], ["tavus", "personaId"]]) expect(isSharedField(path)).toBe(true);
    for (const path of [["activeProvider"], ["tavus", "emotion"], ["anam", "voiceGenerationOptions", "engine"], ["connectionTimeoutMs"]]) expect(isSharedField(path)).toBe(false);
  });

  it("dit une lecture ratée, même de la seule production, et n'affiche alors aucun réglage", async () => {
    failFakeReads((key, environments) => key === KEY && environments.includes("prod"));
    renderAdmin(<AvatarsPage />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Réglages vidéo non lus");
    expect(screen.queryByLabelText("Visage")).toBeNull();
    failFakeReads(() => false);
    fireEvent.click(screen.getByRole("button", { name: "Réessayer" }));
    expect(await screen.findByLabelText("Visage")).toHaveValue("face-general");
  });

  it("refuse d'enregistrer si la production n'est plus lisible : rien n'est vidé", async () => {
    await open();
    type("Durée maximale de la vidéo", "1200");
    failFakeReads((key, environments) => key === KEY && environments.includes("prod"));
    await pressSave();
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(fakeWrites()).toEqual([]);
    expect(row("prod")).toEqual(prod);
    expect(screen.getByLabelText("Durée maximale de la vidéo")).toHaveValue(1200);
  });

  it("montre le conflit quand un collègue a changé le même champ, sans écraser ni l'un ni l'autre", async () => {
    await open();
    type("Visage", "face-moi");
    setFakeRow(KEY, "prod", { ...prod, tavus: { ...prod.tavus, replicaId: "face-collegue" } });
    await pressSave();
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(expect.stringContaining("« Visage »"), expect.anything()));
    expect(fakeWrites()).toEqual([]);
    expect(screen.getByLabelText("Visage")).toHaveValue("face-moi");
    expect(await saveBar()).toHaveTextContent("face-collegue");
    await pressSave();
    expect(await answer("Enregistrer partout")).toContain("face-collegue → face-moi");
    await barGone();
    expect(row("prod").tavus.replicaId).toBe("face-moi");
  });

  it("nomme ce qui est enregistré quand la deuxième écriture échoue", async () => {
    await open();
    type("Visage", "face-neuve");
    type("Durée maximale de la vidéo", "1200");
    onNextFakeWrite(() => onNextFakeWrite(() => { throw new Error("réseau coupé"); }));
    await pressSave();
    await answer("Enregistrer partout");
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    const message = String(vi.mocked(toast.error).mock.calls[0][0]);
    expect(message).toContain("Enregistré, production comprise : « Visage »");
    expect(message).toContain("Pas enregistré : « Durée maximale de la vidéo »");
    expect(row("prod").tavus.replicaId).toBe("face-neuve");
    const bar = await saveBar();
    expect(bar).toHaveTextContent("Durée maximale de la vidéo");
    expect(bar).not.toHaveTextContent("face-neuve");
  });

  it("remet les expressions par défaut après question, et signale un sourire", async () => {
    await open();
    view("Anam");
    pick("Expression pour chaque émotion, Max, Neutre", "[happy]");
    expect(page()).toHaveTextContent("Max sourit pour : Neutre.");
    fireEvent.click(screen.getByRole("button", { name: "Remettre Max par défaut" }));
    await answer("Remettre par défaut");
    await barGone();
    expect(page()).not.toHaveTextContent("Max sourit");
    expect(fakeWrites()).toEqual([]);
  });

  it("vérifie la configuration affichée et dit quand elle a changé depuis", async () => {
    api.checkTavusConfiguration.mockResolvedValue({ ok: true, conversationStatus: "ended", palVoice: { tts_engine: "cartesia" } });
    await open();
    type("Durée maximale de la vidéo", "1200");
    fireEvent.click(screen.getByRole("button", { name: "Vérifier" }));
    expect(await screen.findByText("Accepté par Tavus")).toBeInTheDocument();
    expect(api.checkTavusConfiguration).toHaveBeenCalledWith(expect.objectContaining({ maxDurationSeconds: 1200 }));
    expect(screen.getByLabelText("Voix du PAL")).toHaveTextContent("cartesia");
    type("Durée maximale de la vidéo", "1300");
    expect(page()).toHaveTextContent("Réglages changés depuis cette vérification");
  });

  describe("essai payant", () => {
    it("n'ouvre rien sans accord", async () => {
      await open();
      fireEvent.click(screen.getByRole("button", { name: "Tester l’avatar" }));
      expect(await answer("Annuler")).toContain("payante chez Tavus");
      await waitFor(() => expect(screen.getByRole("button", { name: "Tester l’avatar" })).toBeEnabled());
      expect(live.createPRD4Session).not.toHaveBeenCalled();
      expect(live.createResponseOutput).not.toHaveBeenCalled();
    });

    it("montre la durée, le résultat, et ferme la session", async () => {
      const { output, connect, speak } = fakeOutput();
      await open();
      await startTest();
      expect(await screen.findByRole("timer")).toHaveTextContent("0:00");
      expect(live.createResponseOutput).toHaveBeenCalledWith(expect.objectContaining({ avatarSettings: expect.objectContaining({ tavus: expect.objectContaining({ replicaId: "face-general" }) }) }));
      await connect();
      await speak();
      expect(await screen.findByText("Mode final : vidéo")).toBeInTheDocument();
      expect(page()).toHaveTextContent("420 ms");
      expect(output.dispose).toHaveBeenCalled();
      expect(screen.queryByRole("timer")).toBeNull();
      expect(fakeOtherWrites()).toEqual([expect.objectContaining({ table: "sessions", op: "update" })]);
    });

    it.each([
      ["en quittant la page", () => cleanup()],
      ["en fermant l'onglet", () => { window.dispatchEvent(new Event("pagehide")); }],
      ["en interrompant", () => { fireEvent.click(screen.getByRole("button", { name: "Interrompre" })); }],
      ["en changeant de service", () => { fireEvent.click(screen.getByRole("radio", { name: /HeyGen/ })); }],
    ])("ferme la session %s", async (_name, leave) => {
      const { output, connect } = fakeOutput();
      await open();
      await startTest();
      await screen.findByRole("timer");
      await connect();
      await act(async () => leave());
      await waitFor(() => expect(output.dispose).toHaveBeenCalled());
      await waitFor(() => expect(fakeOtherWrites()).toEqual([expect.objectContaining({ table: "sessions", op: "update" })]));
    });

    it.each([
      ["Tavus", "en interrompant", () => { fireEvent.click(screen.getByRole("button", { name: "Interrompre" })); }],
      ["LemonSlice", "en interrompant", () => { fireEvent.click(screen.getByRole("button", { name: "Interrompre" })); }],
      ["Tavus", "en quittant la page", () => cleanup()],
    ])("%s, %s pendant l'ouverture : la session créée ensuite est quand même fermée", async (name, _how, leave) => {
      const { createResponseOutput } = await vi.importActual<typeof import("@/services/streamingAvatar")>("@/services/streamingAvatar");
      live.createResponseOutput.mockImplementation(createResponseOutput);
      const provider = name.toLowerCase();
      let answerStart: (value: unknown) => void = () => {};
      let answerEnd: () => void = () => {};
      api.startAvatarSession.mockReturnValue(new Promise((resolve) => { answerStart = resolve; }));
      api.endAvatarSession.mockReturnValue(new Promise<void>((resolve) => { answerEnd = resolve; }));
      base({ prod: { ...prod, activeProvider: provider } });
      await open();
      await startTest();
      await waitFor(() => expect(api.startAvatarSession).toHaveBeenCalled());
      expect(api.startAvatarSession.mock.calls[0][0].signal).toBeUndefined();
      const here = page();
      await act(async () => leave());
      if (here.isConnected) {
        expect(here).toHaveTextContent("Fermeture demandée");
        expect(screen.getByRole("button", { name: "Interrompre" })).toBeDisabled();
      }
      expect(here).not.toHaveTextContent("Session de test fermée");
      expect(api.endAvatarSession).not.toHaveBeenCalled();
      await act(async () => answerStart({ provider, externalSessionId: "tardive" }));
      expect(api.endAvatarSession).toHaveBeenCalledWith(expect.objectContaining({ provider, externalSessionId: "tardive" }));
      if (here.isConnected) expect(screen.getByRole("timer")).toBeInTheDocument();
      await act(async () => answerEnd());
      if (!here.isConnected) return;
      expect(await screen.findByText("Essai interrompu", { selector: ".adm2-tag" })).toBeInTheDocument();
      expect(here).toHaveTextContent("qui ne la confirme pas ici");
    });

    it("ferme la session sur une erreur et la dit", async () => {
      const { output } = fakeOutput();
      output.prepare.mockRejectedValue(new Error("place refusée"));
      await open();
      await startTest();
      expect(await screen.findByText("Mode final : voix seule")).toBeInTheDocument();
      expect(page()).toHaveTextContent("place refusée");
      expect(output.dispose).toHaveBeenCalled();
    });

    it("attend l'enregistrement, et n'ouvre rien si la lecture échoue", async () => {
      await open();
      type("Durée maximale de la vidéo", "1200");
      expect(screen.getByRole("button", { name: "Tester l’avatar" })).toBeDisabled();
      type("Durée maximale de la vidéo", "900");
      failFakeReads(() => true);
      fireEvent.click(screen.getByRole("button", { name: "Tester l’avatar" }));
      expect(await screen.findByText("Essai non lancé")).toBeInTheDocument();
      expect(live.createPRD4Session).not.toHaveBeenCalled();
    });
  });
});
