import type { ReactNode } from "react";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NotionVideoSyncPill } from "@/components/admin/video/NotionVideoSyncPill";
import { CINEMATIC_RULES_KEY, EXTRACT_RULES_KEY } from "@/components/admin/video/useVideoRules";
import { extractFrequencyBlock } from "@/services/extractSelection";
import {
  extractDefaults, saveExtractSettingsToDB, saveVideoTriggerSettingsToDB, videoTriggerDefaults, type ExtractSettings, type VideoTriggerSettings,
} from "@/services/settingsService";
import { missingSettings, openFolds, renderAdmin, saveBar, saveFromBar, TEST_ENVIRONMENT } from "@/test/adminPage";
import { failFake, fakeOtherWrites, fakeTable, resetFakeAdminClient, setFakeTable } from "@/test/fakeAdminClient";
import { failFakeReads, fakeDeletions, fakeRow, fakeWrites, onNextFakeWrite, setFakeRow } from "@/test/fakeAdminSettings";
import CinematicsPage from "./CinematicsPage";
import ExtractsPage from "./ExtractsPage";
import ImportPage from "./ImportPage";
import VideosPage from "./VideosPage";

vi.mock("@/integrations/supabase/client", async () => ({ supabase: (await import("@/test/fakeAdminClient")).fakeAdminClient }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn(), message: vi.fn() } }));
/** Holds the reading of the plays until the test lets it go. */
let playsGate: Promise<void> | null = null;
vi.mock("@/services/videoDecisionLog", async (original) => {
  const real = await original<typeof import("@/services/videoDecisionLog")>();
  return { ...real, loadPlayCounts: async (...args: Parameters<typeof real.loadPlayCounts>) => { await playsGate; return real.loadPlayCounts(...args); } };
});
const { toast } = await import("sonner");

const video = (n: number, over: Record<string, unknown> = {}) => ({
  id: `v${n}`, notion_id: `notion-${n}`, title: `Vidéo ${n}`, type: "interlude", themes: ["attente"], video_url: `https://example.test/${n}.mp4`, context: "Contexte de test", description: "Description de test",
  priority: n, transition_style: "fade_black", post_video_context: null, updated_at: "2026-12-01T10:00:00Z", nature: "transformed", characters: ["max"], ai_description: null,
  transcription: null, dialogue: null, transcription_verified: null, memory_refs: [], after_reply: false, ...over,
});
const videos = [
  video(1), video(2, { characters: ["emma"], themes: [] }), video(3, { video_url: null }),
  video(4, { nature: "extract", dialogue: "silent", memory_refs: ["max:J-1.11"] }),
  video(5, { video_url: "https://play.gumlet.io/embed/6a188e39fdee17a44c1ea049", nature: "extract", dialogue: "spoken", transcription: null, memory_refs: ["max:J-1.12"] }),
  video(6, { video_url: "https://play.gumlet.io/embed/6a188e39fdee17a44c1ea050", nature: "extract", dialogue: "spoken", transcription: "Paroles de test", transcription_verified: true }),
];
const gumlet = (n: number, over = {}) => ({
  asset_id: `g${n}`, title: `Prise ${n}`, description: "", status: "ready", duration_s: 12, width: 1920, height: 1080, aspect_ratio: "16:9", size_bytes: 1, folder: n % 2 ? "Hiver" : "", tags: [], uploaded_at: "2026-12-01T10:00:00Z", thumbnail_url: null, ...over,
});

/** Server functions, by name; each test may change an answer. Nothing leaves the test. */
let edge: Record<string, (body: Record<string, unknown>) => unknown>;
let calls: Array<{ name: string; body: Record<string, unknown> }>;
const callsTo = (name: string) => calls.filter((call) => call.name === name).map(({ body }) => body);

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  playsGate = null;
  resetFakeAdminClient([
    { key: CINEMATIC_RULES_KEY, environment_id: TEST_ENVIRONMENT, value: { ...videoTriggerDefaults, MIN_TURNS_BETWEEN: 4, LIVE_TEST_MODE: true } },
    { key: EXTRACT_RULES_KEY, environment_id: TEST_ENVIRONMENT, value: { ...extractDefaults, ENABLED: true } },
  ]);
  setFakeTable("video_triggers", videos);
  calls = [];
  edge = {
    "update-notion-video": ({ notion_id, ...patch }) => { setFakeTable("video_triggers", fakeTable("video_triggers").map((row) => (row.notion_id === notion_id ? { ...row, ...patch } : row))); return {}; },
    "sync-notion": () => ({ videos_synced: 6, videos_skipped: 1, per_video: [], video_sync_errors: [], latency_ms: 900 }),
    "import-gumlet-videos": ({ action }) => (action === "list"
      ? { total_gumlet: 5, already_in_notion: 2, unreadable: [], not_shown: 0, videos: [gumlet(1), gumlet(2), gumlet(3, { status: "processing" })] }
      : { created: [{ asset_id: "g1", title: "Prise 1", notion_url: "https://example.test/fiche" }], skipped: [], failed: [{ asset_id: "g2", error: "boom" }], ignored_properties: [] }),
  };
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: { body?: string }) => {
    const name = String(url).split("/").pop()!;
    const body = JSON.parse(init?.body ?? "{}");
    calls.push({ name, body });
    if (!edge[name]) throw new Error(`Appel non prévu : ${name}`);
    try { return new Response(JSON.stringify(edge[name](body)), { status: 200 }); } catch (error) { return new Response(JSON.stringify({ error: (error as Error).message }), { status: 500 }); }
  }));
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const open = async (node: ReactNode, ready: string) => { renderAdmin(node); await screen.findByText(ready); };
const cinematics = async () => { await open(<CinematicsPage />, "Vidéo 1"); await screen.findByTestId("cinematic-rules"); };
const extracts = async () => { await open(<ExtractsPage />, "Vidéo 4"); await screen.findByTestId("extract-rules"); };
const field = (name: string | RegExp) => screen.getByLabelText(name, { selector: "input, select, textarea" }) as HTMLInputElement;
const type = (name: string | RegExp, value: string) => fireEvent.change(field(name), { target: { value } });
const openVideo = (n: number) => fireEvent.click(screen.getByRole("button", { name: `Ouvrir la fiche de Vidéo ${n}` }));
const answerDialog = async (button: string) => { fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: button })); };
const sorted = (value: object) => Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)));
const HISTORY = "ava_video_sync_history";
const run = (synced: number, over = {}) => ({ at: "2026-12-01T10:00:00Z", synced, skipped: 0, titles: [], added: [], removed: [], missingMedia: 0, errors: [], latencyMs: 900, ...over });
const play = (n: number, id = `e${n}`) => ({ id, session_id: "s1", created_at: "2026-12-02T10:00:00Z", event_type: "cinematic_played", turn_id: null, turn_index: 1, character_key: "max", payload: { videoId: `v${n}` } });
const said = (kind: "success" | "error" | "warning") => JSON.stringify(vi.mocked(toast[kind]).mock.calls);
const sync = async () => { fireEvent.click(screen.getByRole("button", { name: "Synchroniser avec Notion" })); await answerDialog("Synchroniser"); };
const figure = (label: string) => screen.getAllByText(label).map((node) => node.closest(".adm2-stat")).find(Boolean) as HTMLElement;

describe("Cinématiques et extraits, nouvel admin", () => {
  it("montrent chaque réglage de l'inventaire, sans rien écrire", async () => {
    await cinematics();
    let missing = missingSettings("cinematiques", screen.getByTestId("cinematics-page"));
    cleanup();
    await extracts();
    const second = missingSettings("cinematiques", screen.getByTestId("extracts-page"));
    missing = missing.filter((id) => second.includes(id));
    cleanup();
    await open(<VideosPage />, "Vidéo 1");
    openVideo(1);
    const third = missingSettings("cinematiques", screen.getByTestId("videos-page"));
    expect(missing.filter((id) => third.includes(id))).toEqual([]);
    cleanup();
    await open(<ImportPage />, "Prise 1");
    expect(calls).toEqual([{ name: "import-gumlet-videos", body: { action: "list" } }]);
    expect([fakeWrites(), fakeOtherWrites(), fakeDeletions()]).toEqual([[], [], []]);
  });

  it("disent quand le réglage d'ambiance ne compte pas", async () => {
    const message = /^Sans effet : .* permet déjà l’ambiance/;
    for (const [rules, text] of [[{ TOLD_MOMENT: true, MEMORY_LINK: true }, "L’image suit le moment raconté"], [{ MEMORY_LINK: true }, "Montrer le souvenir raconté"]] as const) {
      setFakeRow(CINEMATIC_RULES_KEY, TEST_ENVIRONMENT, { ...videoTriggerDefaults, PRESENTATION: "overlay", ...rules });
      await cinematics();
      expect(screen.getByText(message)).toHaveTextContent(text);
      cleanup();
    }
    setFakeRow(CINEMATIC_RULES_KEY, TEST_ENVIRONMENT, { ...videoTriggerDefaults, PRESENTATION: "overlay" });
    await cinematics();
    expect(screen.queryByText(message)).toBeNull();
    const card = () => within(screen.getByRole("region", { name: "Réglages experts" }));
    expect(card().queryByText(/^Seulement « pendant la réponse »/)).toBeNull();
    cleanup();
    // After the reply, no story rule and no ambiance setting is read at all.
    setFakeRow(CINEMATIC_RULES_KEY, TEST_ENVIRONMENT, { ...videoTriggerDefaults, PRESENTATION: "interrupt", TOLD_MOMENT: true });
    await cinematics();
    expect(screen.queryByText(message)).toBeNull();
    expect(card().getAllByText(/^Seulement « pendant la réponse »/)).toHaveLength(2);
  });

  it("disent d'abord l'état des vidéos", async () => {
    await cinematics();
    expect(figure("Cinématiques prêtes à jouer")).toHaveTextContent("2 sur 3");
    expect(figure("À compléter")).toHaveTextContent("Sans thème : 1");
    expect(figure("À compléter")).toHaveTextContent("Média absent : 1");
    // Plays not readable (no line at all): never « 0 ».
    expect(figure("Jamais jouées")).toHaveTextContent("Pas de mesure");
    cleanup();
    await extracts();
    expect(figure("Extraits prêts à jouer")).toHaveTextContent("1 sur 3");
    expect(figure("Transcriptions à traiter")).toHaveTextContent("1");
    expect(figure("Sans souvenir relié")).toHaveTextContent("1");
  });

  it("enregistrent les mêmes règles que l'admin actuel et gardent ce qu'un collègue a changé", async () => {
    await cinematics();
    const colleague = { ...videoTriggerDefaults, MIN_TURNS_BETWEEN: 4, MUTE_CINEMATICS_ON_SMARTPHONE: true, LIVE_TEST_MODE: true };
    setFakeRow(CINEMATIC_RULES_KEY, TEST_ENVIRONMENT, colleague);
    type("Première cinématique à partir du tour", "5");
    type("Son de la vidéo sous la voix", "-90");
    expect(field("Son de la vidéo sous la voix").value).toBe("-60");
    await saveFromBar();
    const mine = fakeRow(CINEMATIC_RULES_KEY, TEST_ENVIRONMENT) as VideoTriggerSettings;
    expect(mine).toMatchObject({ MIN_TURNS_BEFORE_FIRST: 5, OVERLAY_VIDEO_GAIN_DB: -60, MUTE_CINEMATICS_ON_SMARTPHONE: true, MIN_TURNS_BETWEEN: 4, LIVE_TEST_MODE: true });
    await saveVideoTriggerSettingsToDB({ ...colleague, MIN_TURNS_BEFORE_FIRST: 5, OVERLAY_VIDEO_GAIN_DB: -60 });
    expect(sorted(mine)).toEqual(sorted(fakeRow(CINEMATIC_RULES_KEY, TEST_ENVIRONMENT) as object));
    cleanup();

    await extracts();
    const other = { ...extractDefaults, ENABLED: true, MAX_PER_SESSION: 7 };
    setFakeRow(EXTRACT_RULES_KEY, TEST_ENVIRONMENT, other);
    type("Tours entre deux extraits", "6");
    fireEvent.change(field("Moment d’un extrait silencieux"), { target: { value: "2" } });
    await saveFromBar();
    const rules = fakeRow(EXTRACT_RULES_KEY, TEST_ENVIRONMENT) as ExtractSettings;
    expect(rules).toMatchObject({ MIN_TURNS_BETWEEN: 6, PLACEMENT: "cue", MAX_PER_SESSION: 7 });
    await saveExtractSettingsToDB({ ...other, MIN_TURNS_BETWEEN: 6, PLACEMENT: "cue" });
    expect(sorted(rules)).toEqual(sorted(fakeRow(EXTRACT_RULES_KEY, TEST_ENVIRONMENT) as object));
  });

  it("bloquent les réglages qui dépendent d'un autre", async () => {
    await cinematics();
    fireEvent.change(field("Comment la vidéo apparaît"), { target: { value: "0" } });
    expect(field("Montrer le souvenir raconté, dans l’ordre")).toBeEnabled();
    fireEvent.click(field("L’image suit le moment raconté"));
    expect(field("Montrer le souvenir raconté, dans l’ordre")).toBeDisabled();
    fireEvent.change(field("Comment la vidéo apparaît"), { target: { value: "1" } });
    for (const name of ["L’image suit le moment raconté", "Attendre la phrase illustrée", "Préparer les vidéos à l’avance", "Son de la vidéo sous la voix"]) expect(field(name)).toBeDisabled();
    const spacing = field("Écart plus court pendant un récit");
    expect(field("Tours entre deux vidéos du même récit").disabled).toBe(!spacing.checked);
    fireEvent.click(spacing);
    expect(field("Tours entre deux vidéos du même récit").disabled).toBe(!spacing.checked);
  });

  it("montrent les modes de test sans les modifier, et les nomment avant « Valeurs par défaut »", async () => {
    setFakeRow(CINEMATIC_RULES_KEY, "prod", { ...videoTriggerDefaults, MIN_TURNS_BETWEEN: 9 });
    await cinematics();
    expect(screen.getByRole("region", { name: "Mode test actif" })).toHaveTextContent("Noter les vidéos pendant l’appel : Allumé");
    expect(screen.queryByRole("switch", { name: /Noter les vidéos/ })).toBeNull();
    const button = screen.getByRole("button", { name: "Valeurs par défaut (modes de test vidéo compris)" });
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent("Tours entre deux cinématiques : 4 tours → 9 tours");
    expect(dialog).toHaveTextContent("Noter les vidéos pendant l’appel (mode de test) : Allumé → Éteint");
    fireEvent.click(within(dialog).getByRole("button", { name: "Annuler" }));
    expect(fakeDeletions()).toEqual([]);
    fireEvent.click(button);
    await answerDialog("Revenir aux valeurs par défaut");
    await waitFor(() => expect(fakeDeletions()).toEqual([{ key: CINEMATIC_RULES_KEY, environment_id: TEST_ENVIRONMENT }]));
    await waitFor(() => expect(field("Tours entre deux cinématiques").value).toBe("9"));
    expect(screen.queryByRole("region", { name: "Mode test actif" })).toBeNull();
  });

  it("gardent les brouillons de plusieurs vidéos malgré le filtre et le tri, et n'enregistrent que ce qui a changé", async () => {
    await cinematics();
    openVideo(1);
    type("Titre de la vidéo", "Titre neuf");
    openVideo(2);
    fireEvent.change(field("Thèmes de la vidéo"), { target: { value: " Pluie " } });
    fireEvent.keyDown(field("Thèmes de la vidéo"), { key: "Enter" });
    type("Rechercher une vidéo", "introuvable");
    fireEvent.change(field("Trier"), { target: { value: "catalogue" } });
    // Edited videos stay on screen, whatever the search says.
    expect(screen.getAllByTestId("video-line")).toHaveLength(2);
    expect(screen.getAllByText("Modifiée, non enregistrée")).toHaveLength(2);
    openVideo(1);
    expect(field("Titre de la vidéo").value).toBe("Titre neuf");
    const bar = await saveBar();
    fireEvent.click(within(bar).getByText("Voir les 2 changements"));
    expect(bar).toHaveTextContent("Titre de la vidéo (Vidéo 1)");
    // A colleague changes another field of the same video and another video.
    setFakeTable("video_triggers", videos.map((row) => (row.id === "v1" ? { ...row, priority: 8 } : row.id === "v3" ? { ...row, title: "Vidéo d’un collègue" } : row)));
    await saveFromBar();
    expect(callsTo("update-notion-video")).toEqual([{ notion_id: "notion-1", title: "Titre neuf" }, { notion_id: "notion-2", themes: ["pluie"] }]);
    expect(fakeTable("video_triggers").slice(0, 3).map(({ title, priority }) => [title, priority])).toEqual([["Titre neuf", 8], ["Vidéo 2", 2], ["Vidéo d’un collègue", 3]]);
    await waitFor(() => expect(field("Priorité de la vidéo").value).toBe("8"));
  });

  it("gardent le brouillon refusé par Notion, et celui d'une vidéo retirée", async () => {
    await cinematics();
    openVideo(1);
    type("Titre de la vidéo", "");
    const save = () => screen.getByRole("button", { name: "Enregistrer sur Notion" });
    expect(save()).toBeDisabled();
    expect(screen.getByTestId("video-sheet")).toHaveTextContent("Le titre est vide.");
    type("Titre de la vidéo", "Titre refusé");
    edge["update-notion-video"] = () => { throw new Error("refus de test"); };
    fireEvent.click(save());
    await waitFor(() => expect(JSON.stringify(vi.mocked(toast.error).mock.calls)).toContain("refus de test"));
    expect(field("Titre de la vidéo").value).toBe("Titre refusé");
    setFakeTable("video_triggers", videos.slice(1));
    fireEvent.click(screen.getByRole("button", { name: "Actualiser" }));
    expect(await screen.findByText(/a des changements non enregistrés mais n’est plus dans cette liste/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Abandonner ces changements" }));
    await waitFor(() => expect(screen.queryByTestId("unsaved-bar")).toBeNull());
  });

  it("filtrent, changent d'affichage et lisent une vidéo à la fois", async () => {
    await cinematics();
    fireEvent.change(field("Filtrer"), { target: { value: "noMedia" } });
    expect(screen.getAllByTestId("video-line").map((line) => within(line).getByRole("heading").textContent)).toEqual(["Vidéo 3"]);
    fireEvent.change(field("Filtrer"), { target: { value: "all" } });
    fireEvent.change(field("Personnage"), { target: { value: "emma" } });
    expect(screen.getAllByTestId("video-line")).toHaveLength(1);
    expect(screen.getByText("1 sur 3")).toBeInTheDocument();
    fireEvent.change(field("Personnage"), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Cartes" }));
    expect(screen.getByRole("button", { name: "Cartes" })).toHaveAttribute("aria-pressed", "true");
    openVideo(1);
    fireEvent.click(screen.getByRole("button", { name: "Lire Vidéo 1" }));
    expect(document.querySelectorAll("video")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Fermer la lecture de Vidéo 1" }));
    expect(document.querySelector("video")).toBeNull();
  });

  it("demandent avant de synchroniser et avant tout envoi à l'IA", async () => {
    edge["describe-video"] = () => ({ notion_id: "notion-1", ai_description: "Vu par l'IA de test" });
    edge["transcribe-video"] = () => ({ written: true, transcription: "Texte transcrit", verified_cleared: false });
    await cinematics();
    fireEvent.click(screen.getByRole("button", { name: "Synchroniser avec Notion" }));
    expect(await screen.findByRole("alertdialog")).toHaveTextContent("sont retirées du jeu");
    await answerDialog("Annuler");
    openVideo(1);
    fireEvent.click(screen.getByRole("button", { name: "Analyser l’image par l’IA" }));
    await answerDialog("Annuler");
    expect(calls).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: "Analyser l’image par l’IA" }));
    await answerDialog("Analyser");
    expect(await screen.findByText("Vu par l'IA de test")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Synchroniser avec Notion" }));
    await answerDialog("Synchroniser");
    await waitFor(() => expect(screen.getByTestId("notion-video-sync")).toHaveTextContent("6 en ligne · 1 ignorée"));
    expect(Object.keys(callsTo("sync-notion")[0].databases as object)).toEqual(["videos"]);
    cleanup();

    calls = [];
    await extracts();
    openFolds();
    fireEvent.click(screen.getByRole("button", { name: "Transcrire les extraits parlés sans transcription (1)" }));
    await answerDialog("Annuler");
    openVideo(6);
    fireEvent.click(screen.getByRole("button", { name: "Retranscrire" }));
    expect(await screen.findByRole("alertdialog")).toHaveTextContent("transcription VÉRIFIÉE");
    await answerDialog("Annuler");
    expect(calls).toEqual([]);
    openVideo(5);
    fireEvent.click(screen.getByRole("button", { name: "Transcrire" }));
    await answerDialog("Transcrire");
    expect(await screen.findByText("Texte transcrit")).toBeInTheDocument();
    expect(callsTo("transcribe-video")).toHaveLength(1);
  });

  it("disent ce qui n'a pas pu être lu, jamais zéro", async () => {
    failFakeReads(() => true);
    failFake("video_triggers");
    renderAdmin(<CinematicsPage />);
    expect(await screen.findByText(/Règles non lues/)).toBeInTheDocument();
    expect(await screen.findByText(/Vidéos non lues \(/)).toHaveTextContent("Le nombre de vidéos n’est pas connu.");
    expect(screen.getByTestId("notion-video-sync")).toHaveTextContent("Historique non lu");
    for (const name of ["Pendant l’appel", "Cinématiques prêtes à jouer", "À compléter", "Jamais jouées"]) expect(figure(name)).toHaveTextContent("Pas de mesure");
    expect(screen.queryByText(/Aucune cinématique en base/)).toBeNull();
    cleanup();
    edge["import-gumlet-videos"] = () => { throw new Error("panne de test"); };
    renderAdmin(<ImportPage />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Gumlet ou Notion non lu");
    expect(figure("À importer")).toHaveTextContent("Pas de mesure");
  });

  it("importent les vidéos cochées après accord, avec les valeurs choisies", async () => {
    await open(<ImportPage />, "Prise 1");
    expect(figure("À importer")).toHaveTextContent("3");
    expect(field("Sélectionner Prise 3")).toBeDisabled();
    fireEvent.change(field("Dossier Gumlet"), { target: { value: "Hiver" } });
    expect(screen.queryByText("Prise 2")).toBeNull();
    fireEvent.change(field("Dossier Gumlet"), { target: { value: (field("Dossier Gumlet") as unknown as HTMLSelectElement).options[0].value } });
    fireEvent.click(field("Tout cocher (2)"));
    fireEvent.change(field("Nature"), { target: { value: "Extrait du film" } });
    fireEvent.click(field("Max"));
    const button = screen.getByRole("button", { name: "Importer dans Notion (2)" });
    fireEvent.click(button);
    expect(await screen.findByRole("alertdialog")).toHaveTextContent("Nature : Extrait du film. Dialogue : à remplir dans Notion. Personnages : Max.");
    await answerDialog("Annuler");
    expect(callsTo("import-gumlet-videos")).toHaveLength(1);
    fireEvent.click(button);
    await answerDialog("Importer dans Notion");
    const report = await screen.findByRole("status", { name: "Résultat de l’import" });
    expect(report).toHaveTextContent("1 créée · 0 déjà présente · 1 échec");
    expect(callsTo("import-gumlet-videos").find(({ action }) => action === "import")).toMatchObject({ asset_ids: ["g1", "g2"] });
  });

  it("disent que l'IA en lot est payante et ce qu'elle remplace", async () => {
    const media = (n: number) => `https://play.gumlet.io/embed/6a188e39fdee17a44c1ea05${n}`;
    setFakeTable("video_triggers", [
      video(1, { description: "", video_url: media(1) }), video(2, { description: "", ai_description: "Déjà vue", video_url: media(2) }),
      video(5, { nature: "extract", dialogue: "spoken", video_url: media(5) }), video(6, { nature: "extract", dialogue: "spoken", video_url: media(6), transcription: "Non relue" }),
    ]);
    await cinematics();
    openFolds();
    fireEvent.click(screen.getByRole("button", { name: "Analyser les vidéos sans description (1)" }));
    let dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent("payante");
    expect(dialog).not.toHaveTextContent("remplacée");
    await answerDialog("Annuler");
    fireEvent.click(field(/Réanalyser/));
    expect(screen.queryByRole("button", { name: /Analyser les vidéos sans description \(/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Analyser toutes les vidéos sans description humaine (2)" }));
    expect(await screen.findByRole("alertdialog")).toHaveTextContent("1 Description IA existante sera remplacée.");
    await answerDialog("Annuler");
    cleanup();
    await open(<ExtractsPage />, "Vidéo 5");
    openFolds();
    fireEvent.click(field(/Retranscrire/));
    fireEvent.click(screen.getByRole("button", { name: "Transcrire les extraits parlés sans transcription vérifiée (2)" }));
    dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent("payante");
    expect(dialog).toHaveTextContent("1 transcription existante non vérifiée sera remplacée.");
    await answerDialog("Annuler");
    expect(calls).toEqual([]);
  });

  it("relisent les règles avant « Valeurs par défaut », et n'effacent rien si la lecture échoue", async () => {
    // Shown: the defaults. A colleague saves afterwards.
    setFakeRow(EXTRACT_RULES_KEY, TEST_ENVIRONMENT, extractDefaults);
    await extracts();
    const button = screen.getByRole("button", { name: /^Valeurs par défaut/ });
    await waitFor(() => expect(button).toBeEnabled());
    setFakeRow(EXTRACT_RULES_KEY, TEST_ENVIRONMENT, { ...extractDefaults, MAX_PER_SESSION: extractDefaults.MAX_PER_SESSION + 3 });
    fireEvent.click(button);
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent("Reviennent en arrière :");
    expect(dialog).toHaveTextContent(String(extractDefaults.MAX_PER_SESSION + 3));
    await answerDialog("Annuler");
    failFakeReads((key) => key === EXTRACT_RULES_KEY);
    fireEvent.click(button);
    await waitFor(() => expect(said("error")).toContain("Rien n’est effacé"));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(fakeDeletions()).toEqual([]);
  });

  it("annoncent un sync réussi même si son historique n'est pas écrit, et relisent la liste", async () => {
    setFakeRow(HISTORY, TEST_ENVIRONMENT, { runs: [run(3)] });
    await cinematics();
    const card = screen.getByTestId("notion-video-sync");
    await waitFor(() => expect(card).toHaveTextContent("Dernier sync lancé depuis cet environnement"));
    edge["sync-notion"] = () => { setFakeTable("video_triggers", [video(9)]); return { videos_synced: 1, videos_skipped: 0, per_video: [{ title: "Vidéo 9", has_url: true }] }; };
    onNextFakeWrite(() => { throw new Error("écriture refusée"); });
    await sync();
    expect(await screen.findByText("Vidéo 9")).toBeInTheDocument();
    await waitFor(() => expect(said("warning")).toContain("écriture refusée"));
    expect(said("success")).toContain("1 vidéo(s) « En ligne »");
    expect(toast.error).not.toHaveBeenCalled();
    expect(card).toHaveTextContent("3 en ligne");
  });

  it("n'écrivent jamais par-dessus un historique non lu", async () => {
    setFakeRow(HISTORY, TEST_ENVIRONMENT, { runs: [run(3), run(2)] });
    failFakeReads((key) => key === HISTORY);
    await cinematics();
    const card = screen.getByTestId("notion-video-sync");
    await waitFor(() => expect(card).toHaveTextContent("Historique non lu"));
    await sync();
    await waitFor(() => expect(said("warning")).toContain("historique non lu"));
    expect(toast.error).not.toHaveBeenCalled();
    expect(fakeWrites()).toEqual([]);
    // Readable again: the runs already there are kept.
    failFakeReads(() => false);
    await waitFor(() => expect(screen.getByRole("button", { name: "Synchroniser avec Notion" })).toBeEnabled());
    await sync();
    await waitFor(() => expect((fakeRow(HISTORY, TEST_ENVIRONMENT) as { runs: Array<{ synced: number }> }).runs.map(({ synced }) => synced)).toEqual([6, 3, 2]));
    await waitFor(() => expect(card).toHaveTextContent("6 en ligne"));
  });

  it("ne prennent pas les syncs de la production pour ceux de cet environnement", async () => {
    setFakeRow(HISTORY, "prod", { runs: [run(5)] });
    await cinematics();
    await waitFor(() => expect(screen.getByTestId("notion-video-sync")).toHaveTextContent("Aucun sync lancé depuis cet environnement."));
    expect(screen.getByTestId("notion-video-sync")).not.toHaveTextContent("5 en ligne");
    cleanup();
    // The current admin still shows them.
    renderAdmin(<NotionVideoSyncPill onSynced={() => {}} />);
    expect(await screen.findByText(/5 en ligne/)).toBeInTheDocument();
  });

  it("attendent les lectures avant de compter les jamais jouées, et les relisent avec « Actualiser »", async () => {
    setFakeTable("experience_events", [play(1)]);
    let release = () => {};
    playsGate = new Promise((resolve) => { release = resolve; });
    await cinematics();
    expect(figure("Jamais jouées")).toHaveTextContent("…");
    expect(screen.getAllByText("lectures : …")).toHaveLength(3);
    expect(within(field("Filtrer")).queryByRole("option", { name: /jamais/i })).toBeNull();
    release();
    await waitFor(() => expect(figure("Jamais jouées")).toHaveTextContent("2"));
    fireEvent.change(field("Filtrer"), { target: { value: "never" } });
    expect(screen.getAllByTestId("video-line")).toHaveLength(2);
    setFakeTable("experience_events", [play(1), play(2)]);
    const refresh = () => fireEvent.click(screen.getByRole("button", { name: "Actualiser" }));
    refresh();
    await waitFor(() => expect(figure("Jamais jouées")).toHaveTextContent("1"));
    failFake("experience_events");
    await waitFor(() => expect(screen.getByRole("button", { name: "Actualiser" })).toBeEnabled());
    refresh();
    await waitFor(() => expect(figure("Jamais jouées")).toHaveTextContent("Lectures non lues."));
    expect(figure("Jamais jouées")).toHaveTextContent("Pas de mesure");
    // The filter on plays is gone: every video is back.
    await waitFor(() => expect(field("Filtrer").value).toBe("all"));
    expect(screen.getAllByTestId("video-line")).toHaveLength(3);
  });

  it("ne disent pas Notion à jour quand des vidéos de Gumlet manquent à la liste", async () => {
    const answer = (over: object) => { edge["import-gumlet-videos"] = () => ({ total_gumlet: 5, already_in_notion: 3, unreadable: [], not_shown: 0, videos: [], ...over }); };
    answer({ unreadable: ["g8"], not_shown: 2 });
    await open(<ImportPage />, "Aucune vidéo à afficher, mais il en reste sur Gumlet : 1 illisible, 2 non affichées.");
    expect(screen.queryByText(/Notion est à jour/)).toBeNull();
    cleanup();
    answer({ already_in_notion: 5 });
    await open(<ImportPage />, "Aucune nouvelle vidéo : Notion est à jour.");
  });

  it("nomment le premier tour possible d'un extrait comme le jeu le compte", async () => {
    setFakeRow(EXTRACT_RULES_KEY, TEST_ENVIRONMENT, { ...extractDefaults, ENABLED: true, MIN_TURNS_BEFORE_FIRST: 4 });
    const rules = { ...extractDefaults, ENABLED: true, MIN_TURNS_BEFORE_FIRST: 4 };
    expect([3, 4].map((userTurn) => extractFrequencyBlock(rules, { userTurn, lastExtractTurn: null, extractsShown: 0 }))).toEqual(["extract_first_turn", null]);
    await extracts();
    await waitFor(() => expect(figure("Pendant l’appel")).toHaveTextContent("À partir du tour 4"));
  });

  it("disent dans la barre qu'une fiche change aussi la production", async () => {
    await cinematics();
    openVideo(1);
    type("Titre de la vidéo", "Titre neuf");
    expect(await saveBar()).toHaveTextContent("Fiche Notion « Vidéo 1 » (change aussi la production)");
    openVideo(2);
    type("Titre de la vidéo", "Autre titre");
    await waitFor(async () => expect(await saveBar()).toHaveTextContent("2 fiches Notion (change aussi la production)"));
  });
});
