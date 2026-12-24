import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CharacterIdentifiersPanel } from "@/components/admin/CharacterIdentifiersPanel";
import { failFakeReads, fakeRow, fakeWrites, onNextFakeWrite, setFakeRow } from "@/test/fakeAdminSettings";
import { failFake, fakeOtherWrites, resetFakeAdminClient, setFakeTable } from "@/test/fakeAdminClient";
import { missingSettings, renderAdmin, saveBar, TEST_ENVIRONMENT } from "@/test/adminPage";
import * as orchestration from "@/services/experienceOrchestration";
import { STREAMING_AVATAR_SETTINGS_KEY } from "@/services/streamingAvatar/settings";
import { CHARACTER_VOICES_KEY } from "@/services/tts/characterVoices";
import IdentifiersPage from "./IdentifiersPage";

const tavus = vi.hoisted(() => ({ listTavusFaces: vi.fn(), getTavusFaceStatus: vi.fn(), trainTavusFace: vi.fn() }));
vi.mock("@/integrations/supabase/client", async () => ({ supabase: (await import("@/test/fakeAdminClient")).fakeAdminClient }));
vi.mock("@/services/streamingAvatar/api", async (original) => ({ ...(await original<object>()), ...tavus }));
vi.mock("tus-js-client", () => ({ Upload: class {} }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() } }));

const face = (over: object) => ({ faceId: "f1", name: "Visage de test", status: "completed", trainingProgress: null, progressPercent: null, finetuneStatus: null, stage: "ready", errorMessage: null, modelName: "phoenix-4.5", createdAt: null, updatedAt: null, ...over });
const avatar = { characterIds: { max: { tavus: { faceId: "face-max" } } }, characterLinks: { max: { provider: "tavus" }, emma: { provider: "none" }, ava: { provider: "tavus" } } };
const voices = { max: { elevenlabs: "voix-max" }, emma: { elevenlabs: "voix-emma" } };
const base = () => {
  resetFakeAdminClient([
    { key: STREAMING_AVATAR_SETTINGS_KEY, environment_id: "prod", value: avatar },
    { key: CHARACTER_VOICES_KEY, environment_id: "prod", value: voices },
  ]);
  setFakeTable("character_runtime_profiles", [
    { id: "p-max", environment_id: TEST_ENVIRONMENT, character_key: "max", display_name: "Max", tts_provider: "elevenlabs", tts_voice_id: "voix-max" },
    { id: "p-emma", environment_id: TEST_ENVIRONMENT, character_key: "emma", display_name: "Emma", tts_provider: "elevenlabs", tts_voice_id: "voix-emma" },
  ]);
};
const open = async () => { renderAdmin(<IdentifiersPage />); await screen.findByTestId("identifiers-max"); };
const type = (name: string, value: string) => fireEvent.change(screen.getByLabelText(name), { target: { value } });
/** Saves from the bar and answers yes to the question, whose text is returned. */
const saveEverywhere = async () => {
  fireEvent.click(within(await saveBar()).getByRole("button", { name: "Enregistrer" }));
  const question = await screen.findByRole("alertdialog");
  const text = question.textContent;
  fireEvent.click(within(question).getByRole("button", { name: "Enregistrer partout" }));
  return text;
};
const barGone = () => waitFor(() => expect(screen.queryByTestId("unsaved-bar")).toBeNull());
const ids = () => (fakeRow(STREAMING_AVATAR_SETTINGS_KEY, "prod") as typeof avatar).characterIds;

describe("Identifiants, nouvel admin", () => {
  beforeEach(() => { localStorage.clear(); vi.clearAllMocks(); tavus.listTavusFaces.mockResolvedValue([]); base(); });
  afterEach(cleanup);

  it("montre chaque réglage pour les quatre personnages et dit la portée, sans rien écrire", async () => {
    await open();
    const page = screen.getByTestId("identifiers-page");
    expect(missingSettings("personnages", page, (id) => !/^personnages-(id|voix)-/.test(id) || id === "personnages-voix-id")).toEqual([]);
    for (const name of ["Max", "Emma", "Ava", "Léo"]) expect(screen.getByLabelText(`Tavus : visage, ${name}`)).toBeInTheDocument();
    expect(page).toHaveTextContent("Partagé avec la production");
    expect(screen.getByTestId("identifiers-max")).toHaveTextContent("Complet");
    expect(screen.getByTestId("identifiers-ava")).toHaveTextContent("ManqueTavus : manque Face ID");
    expect(screen.getByRole("link", { name: "Choisir le service" })).toHaveAttribute("href", expect.stringContaining("reglages-personnages"));
    expect(fakeWrites()).toEqual([]);
    expect(fakeOtherWrites()).toEqual([]);
  });

  it("enregistre les mêmes objets que l'admin actuel, voix recopiée dans le profil technique", async () => {
    await open();
    type("HeyGen : avatar, Ava", " avatar-ava ");
    type("Voix ElevenLabs, Max", "voix-neuve");
    await saveEverywhere();
    await barGone();
    const mine = [ids(), fakeRow(CHARACTER_VOICES_KEY, "prod"), fakeOtherWrites().map(({ table, op, value, filters }) => ({ table, op, voice: (value as { tts_voice_id: string }).tts_voice_id, filters }))];
    expect(mine[1]).toEqual({ ...voices, max: { elevenlabs: "voix-neuve" } });
    expect(mine[2]).toHaveLength(1);
    expect(mine[2]).toEqual([expect.objectContaining({ table: "character_runtime_profiles", op: "update", voice: "voix-neuve" })]);
    const places = () => [...new Set(fakeWrites().map(({ key, environment_id }) => `${key} ${environment_id}`))].sort();
    const mineAt = places();
    const sandbox = fakeRow(STREAMING_AVATAR_SETTINGS_KEY, TEST_ENVIRONMENT);

    cleanup();
    localStorage.clear();
    base();
    renderAdmin(<CharacterIdentifiersPanel />);
    const label = "HeyGen · Avatar ID Ava";
    fireEvent.change(await screen.findByLabelText(label), { target: { value: "avatar-ava" } });
    fireEvent.change(screen.getByLabelText("Voice ID Max ElevenLabs"), { target: { value: "voix-neuve" } });
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer les identifiants" }));
    await waitFor(() => expect(ids()).toEqual(mine[0]));
    expect(places()).toEqual(mineAt);
    expect(fakeRow(STREAMING_AVATAR_SETTINGS_KEY, TEST_ENVIRONMENT)).toEqual(sandbox);
    expect(fakeRow(CHARACTER_VOICES_KEY, "prod")).toEqual(mine[1]);
  });

  it("garde les identifiants saisis entre-temps par une autre personne", async () => {
    await open();
    type("Tavus : visage, Ava", "face-ava");
    type("Voix Gradium, Ava", "voix-ava");
    setFakeRow(STREAMING_AVATAR_SETTINGS_KEY, "prod", { ...avatar, characterIds: { max: { tavus: { faceId: "face-collegue" } }, ava: { anam: { avatarId: "anam-collegue" } } } });
    setFakeRow(CHARACTER_VOICES_KEY, "prod", { ...voices, ava: { fish: "fish-collegue" } });
    await saveEverywhere();
    await barGone();
    expect(ids()).toEqual({ max: { tavus: { faceId: "face-collegue" } }, ava: { tavus: { faceId: "face-ava" }, anam: { avatarId: "anam-collegue" } } });
    expect(fakeRow(CHARACTER_VOICES_KEY, "prod")).toEqual({ ...voices, ava: { fish: "fish-collegue", gradium: "voix-ava" } });
  });

  it("refuse un identifiant invalide, le dit, et n'écrit rien", async () => {
    await open();
    type("Tavus : visage, Max", "deux mots");
    type("LemonSlice : image, Max", "http://exemple.test/a.png");
    expect(screen.getByText("Un identifiant ne contient pas d’espace.")).toBeInTheDocument();
    expect(screen.getByText("L’image doit être une URL https.")).toBeInTheDocument();
    type("Tavus : visage, Max", "x".repeat(129));
    expect(screen.getByText("Identifiant trop long.")).toBeInTheDocument();
    expect(within(await saveBar()).getByRole("button", { name: "Enregistrer" })).toBeDisabled();
    expect(fakeWrites()).toEqual([]);
  });

  it("n'enregistre aucune voix quand les profils ne peuvent pas être relus", async () => {
    await open();
    type("Voix ElevenLabs, Max", "voix-neuve");
    failFake("character_runtime_profiles", "profils refusés");
    await saveEverywhere();
    expect(await screen.findByText(/profils refusés/)).toBeInTheDocument();
    expect(fakeWrites()).toEqual([]);
    expect(screen.getByLabelText("Voix ElevenLabs, Max")).toHaveValue("voix-neuve");
  });

  it("dit que les voix sont enregistrées mais pas reprises quand la copie échoue, et laisse recommencer", async () => {
    await open();
    type("Voix ElevenLabs, Max", "voix-neuve");
    onNextFakeWrite(() => failFake("character_runtime_profiles", "copie refusée"));
    await saveEverywhere();
    expect(await screen.findByText(/Voix enregistrées, mais pas encore reprises par le jeu : copie refusée/)).toBeInTheDocument();
    // The voices are saved: nothing left to undo, only the copy to do again.
    expect(await saveBar()).toHaveTextContent("Voix enregistrées, à faire reprendre par le jeu");
    expect(await saveBar()).not.toHaveTextContent("Voir le changement");
    const settingsWrites = fakeWrites().length;
    failFake("character_runtime_profiles", "");
    fireEvent.click(within(await saveBar()).getByRole("button", { name: "Enregistrer" }));
    await barGone();
    expect(fakeWrites()).toHaveLength(settingsWrites);
    expect(fakeOtherWrites()).toEqual([expect.objectContaining({ table: "character_runtime_profiles", op: "update", value: expect.objectContaining({ tts_voice_id: "voix-neuve" }) })]);
  });

  it("quand la suite échoue après les voix, ne montre plus que ce qui reste à enregistrer", async () => {
    await open();
    type("Voix ElevenLabs, Max", "voix-neuve");
    type("Tavus : visage, Max", "face-neuve");
    // Refuses the IDs once the voices are written.
    onNextFakeWrite(() => failFakeReads((key) => key === STREAMING_AVATAR_SETTINGS_KEY));
    await saveEverywhere();
    expect(await screen.findByText("Tout n’est pas enregistré.")).toBeInTheDocument();
    failFakeReads(() => false);
    const bar = await saveBar();
    expect(bar).toHaveTextContent("face-max");
    expect(bar).not.toHaveTextContent("voix-neuve");
    fireEvent.click(within(bar).getByRole("button", { name: "Tout annuler" }));
    expect(screen.getByLabelText("Tavus : visage, Max")).toHaveValue("face-max");
    expect(screen.getByLabelText("Voix ElevenLabs, Max")).toHaveValue("voix-neuve");
    await barGone();
  });

  it("demande avant de changer la production depuis une sandbox, avec chaque case changée", async () => {
    await open();
    type("Tavus : visage, Max", "face-neuve");
    type("Voix ElevenLabs, Max", "voix-neuve");
    fireEvent.click(within(await saveBar()).getByRole("button", { name: "Enregistrer" }));
    const question = await screen.findByRole("alertdialog");
    for (const text of ["production comprise", "2 identifiants", "Tavus : visage, Max (face-max → face-neuve)", "(voix-max → voix-neuve)"]) expect(question).toHaveTextContent(text);
    fireEvent.click(within(question).getByRole("button", { name: "Annuler" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(fakeWrites()).toEqual([]);
    expect(screen.getByLabelText("Tavus : visage, Max")).toHaveValue("face-neuve");
    expect(await saveBar()).toBeInTheDocument();
  });

  it("en quittant la page avec « Enregistrer et continuer », la question reste répondable", async () => {
    const { router } = renderAdmin(<IdentifiersPage />);
    await screen.findByTestId("identifiers-max");
    type("Tavus : visage, Max", "face-neuve");
    void router.navigate("/admin/ailleurs");
    fireEvent.click(await screen.findByRole("button", { name: "Enregistrer et continuer" }));
    fireEvent.click(await screen.findByRole("button", { name: "Enregistrer partout" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/admin/ailleurs"));
    expect(ids().max.tavus.faceId).toBe("face-neuve");
  });

  it("dit que tout est enregistré quand seule la relecture finale échoue", async () => {
    await open();
    type("Voix ElevenLabs, Max", "voix-neuve");
    const update = vi.spyOn(orchestration, "updateCharacterRuntimeVoice").mockImplementation(async () => { failFakeReads(() => true); });
    await saveEverywhere();
    expect(await screen.findByText(/Tout est enregistré, mais la page n’a pas pu être relue/)).toBeInTheDocument();
    expect(screen.queryByText("Tout n’est pas enregistré.")).toBeNull();
    await barGone();
    update.mockRestore();
    failFakeReads(() => false);
    fireEvent.click(screen.getByRole("button", { name: "Relire" }));
    await waitFor(() => expect(screen.queryByText(/Tout est enregistré, mais/)).toBeNull());
    expect(screen.getByLabelText("Voix ElevenLabs, Max")).toHaveValue("voix-neuve");
  });

  it("dit une lecture en échec, avec de quoi réessayer", async () => {
    failFakeReads(() => true);
    renderAdmin(<IdentifiersPage />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Identifiants non lus");
    expect(screen.queryByLabelText("Tavus : visage, Max")).toBeNull();
    failFakeReads(() => false);
    failFake("character_runtime_profiles", "profils refusés");
    fireEvent.click(screen.getByRole("button", { name: "Réessayer" }));
    expect(await screen.findByText(/Services de voix non lus/)).toBeInTheDocument();
    expect(screen.getByTestId("identifiers-max")).toHaveTextContent("Non lu");
  });

  it("l'entraînement ne part qu'après un oui, qui dit le coût", async () => {
    tavus.trainTavusFace.mockResolvedValue(face({ faceId: "f2", name: "Neuf", status: "started", stage: "training" }));
    await open();
    const launch = screen.getByRole("button", { name: "Lancer l’entraînement", hidden: true });
    expect(launch).toBeDisabled();
    type("Ou adresse publique de la vidéo", "https://exemple.test/video.mp4");
    fireEvent.click(launch);
    let question = await screen.findByRole("alertdialog");
    expect(question).toHaveTextContent("Le quota et le budget du compte Tavus sont consommés, et il n’y a pas d’annulation depuis Ava.");
    fireEvent.click(within(question).getByRole("button", { name: "Annuler" }));
    expect(tavus.trainTavusFace).not.toHaveBeenCalled();
    fireEvent.click(launch);
    question = await screen.findByRole("alertdialog");
    fireEvent.click(within(question).getByRole("button", { name: "Lancer l’entraînement" }));
    await waitFor(() => expect(tavus.trainTavusFace).toHaveBeenCalledTimes(1));
    expect(await screen.findByTestId("face-f2")).toHaveTextContent("Entraînement en cours");
    expect(screen.getByText(/Suivi automatique toutes les 30 secondes/)).toBeInTheDocument();
  });

  it("attribuer un visage remplit le tableau, sans enregistrer", async () => {
    tavus.listTavusFaces.mockResolvedValue([face({}), face({ faceId: "f3", stage: "preview" }), face({ faceId: "f4", status: "error", stage: "error", errorMessage: "vidéo refusée" })]);
    await open();
    const one = await screen.findByTestId("face-f1");
    fireEvent.click(within(one).getByRole("button", { hidden: true }));
    expect(screen.getByLabelText("Tavus : visage, Max")).toHaveValue("f1");
    expect(one).toHaveTextContent("Attribué à Max");
    expect(screen.getByTestId("face-f3")).toHaveTextContent("Aperçu filigrané");
    expect(within(screen.getByTestId("face-f4")).getByRole("button", { hidden: true })).toBeDisabled();
    expect(screen.getByTestId("face-f4")).toHaveTextContent("vidéo refusée");
    expect(fakeWrites()).toEqual([]);
  });

  it("dit une liste de visages non lue et une vidéo refusée", async () => {
    tavus.listTavusFaces.mockRejectedValue(new Error("Tavus refuse"));
    await open();
    expect(await screen.findByText(/Tavus refuse/)).toBeInTheDocument();
    expect(screen.queryByText("Aucun visage créé sur le compte Tavus.")).toBeNull();
    fireEvent.change(document.querySelector("input[type=file]")!, { target: { files: [new File(["a"], "photo.png", { type: "image/png" })] } });
    expect(within(screen.getByRole("region", { name: "Nouveau visage", hidden: true })).getByRole("alert", { hidden: true })).toBeInTheDocument();
  });
});
