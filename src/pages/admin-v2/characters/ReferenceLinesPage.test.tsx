import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ReferenceLinesPanel } from "@/components/admin/ReferenceLinesPanel";
import { missingSettings, openFolds, renderAdmin, saveBar, saveFromBar, TEST_ENVIRONMENT } from "@/test/adminPage";
import { applyFakeWrites, failFake, fakeOtherWrites, resetFakeAdminClient, setFakeTable } from "@/test/fakeAdminClient";
import { fakeRow, fakeWrites } from "@/test/fakeAdminSettings";
import ReferenceLinesPage from "./ReferenceLinesPage";

vi.mock("@/integrations/supabase/client", async () => ({ supabase: (await import("@/test/fakeAdminClient")).fakeAdminClient }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() } }));

const TABLE = "character_reference_lines";
const SWITCH = "Montrer les répliques de référence au personnage";
/** Invented lines only: this repository is public. */
const line = (id: string, character_key: string, question: string, reply: string, environment_id: string = TEST_ENVIRONMENT) =>
  ({ environment_id, notion_page_id: id, character_key, question, reply, sort_order: 0, synced_at: "2026-12-25T10:00:00Z" });
const base = (first = "1. Bof, ça va.\n2. Autre version.") => setFakeTable(TABLE, [
  line("a1", "max", "Ça va ?", first), line("a2", "max", "Tu fais quoi ?", "Rien de spécial."), line("b1", "emma", "Tu dors ?", "Pas encore."),
  line("a1", "max", "Ça va ?", "Texte de production.", "prod"),
]);
const answerSync = (body: unknown = { lines: { max: 2, emma: 1 }, removed: 0, held: [], unticked: 0, empty: 0 }, status = 200) => {
  const call = vi.fn(async (_url: string, _init?: RequestInit) => Response.json(body, { status }));
  vi.stubGlobal("fetch", call);
  return call;
};
const open = async () => { renderAdmin(<ReferenceLinesPage />); await screen.findByRole("textbox", { name: "Ça va ?" }); await screen.findByRole("switch", { name: SWITCH }); };
const field = (name: string) => screen.getByRole("textbox", { name });
const type = (name: string, value: string) => fireEvent.change(field(name), { target: { value } });
const character = (name: RegExp) => within(screen.getByRole("group", { name: "Personnages" })).getByRole("button", { name });
const pressSave = async () => fireEvent.click(within(await saveBar()).getByRole("button", { name: "Enregistrer" }));
const lastError = () => String(vi.mocked(toast.error).mock.calls.at(-1)?.[0]);

describe("Répliques, nouvel admin", () => {
  beforeEach(() => { localStorage.clear(); resetFakeAdminClient(); vi.clearAllMocks(); base(); });
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

  it("montre les répliques de chaque personnage, de cet environnement seulement, sans rien écrire", async () => {
    await open();
    const page = screen.getByTestId("lines-page");
    expect(within(screen.getByRole("group", { name: "Personnages" })).getAllByRole("button").map((button) => button.querySelector("strong")?.textContent)).toEqual(["Max", "Emma", "Ava", "Léo"]);
    expect(character(/Max/)).toHaveTextContent("2 répliques");
    expect(field("Ça va ?")).toHaveValue("1. Bof, ça va.\n2. Autre version.");
    expect(page).not.toHaveTextContent("Texte de production");
    expect(page).toHaveTextContent("Éteint ici.");
    expect(page).toHaveTextContent("provisoire");
    expect(missingSettings("personnages", page, (id) => id !== "personnages-repliques-reference")).toEqual([]);
    expect(screen.getByRole("link", { name: "Ouvrir dans Notion : Ça va ?" })).toHaveAttribute("href", "https://www.notion.so/a1");
    expect(screen.getByRole("link", { name: "Ouvrir la base dans Notion" })).toHaveAttribute("href", expect.stringContaining("notion.so/"));
    openFolds();
    // As in a call: the first version only.
    expect(screen.getByLabelText("Texte des exemples")).toHaveTextContent("Bof, ça va.");
    expect(screen.getByLabelText("Texte des exemples")).not.toHaveTextContent("Autre version");

    fireEvent.click(character(/Emma/));
    expect(field("Tu dors ?")).toHaveValue("Pas encore.");
    expect(screen.queryByRole("textbox", { name: "Ça va ?" })).toBeNull();
    fireEvent.click(character(/Léo/));
    expect(page).toHaveTextContent("Aucune réplique de Léo ici. Cochez « À synchroniser » dans Notion");
    expect(fakeWrites()).toEqual([]);
    expect(fakeOtherWrites()).toEqual([]);
  });

  it("enregistre seulement la réplique corrigée, dans cet environnement, et garde la saisie en changeant de personnage", async () => {
    await open();
    type("Ça va ?", "Ouais, ouais.");
    fireEvent.click(character(/Emma/));
    fireEvent.click(character(/Max/));
    expect(field("Ça va ?")).toHaveValue("Ouais, ouais.");
    await saveFromBar();
    expect(fakeOtherWrites()).toEqual([{ table: TABLE, op: "update", value: { reply: "Ouais, ouais." }, filters: [["environment_id", TEST_ENVIRONMENT], ["notion_page_id", "a1"]] }]);
    expect(field("Ça va ?")).toHaveValue("Ouais, ouais.");
    expect(fakeWrites()).toEqual([]);
  });

  it("s'arrête quand une autre personne a changé la même réplique, montre son texte, puis garde le nôtre", async () => {
    await open();
    type("Ça va ?", "Mon texte.");
    base("Texte d'un collègue.");
    await pressSave();
    expect(await screen.findByRole("alert")).toHaveTextContent("Texte d'un collègue.");
    expect(lastError()).toMatch(/Rien n’a été enregistré : quelqu’un d’autre a changé.*« Ça va \? »/);
    expect(fakeOtherWrites()).toEqual([]);
    expect(field("Ça va ?")).toHaveValue("Mon texte.");
    await saveFromBar();
    expect(fakeOtherWrites()).toMatchObject([{ value: { reply: "Mon texte." } }]);
  });

  it("refuse une réplique vide, et une correction que la base n'accepte pas", async () => {
    await open();
    type("Ça va ?", "  ");
    await pressSave();
    await waitFor(() => expect(lastError()).toContain("réplique vide : « Ça va ? »"));
    expect(fakeOtherWrites()).toEqual([]);

    // Without the right to write, the database answers no line and no error.
    applyFakeWrites(TABLE);
    type("Ça va ?", "Autre texte.");
    await pressSave();
    await waitFor(() => expect(lastError()).toContain("n’a pas accepté"));
    expect(field("Ça va ?")).toHaveValue("Autre texte.");
    expect(await saveBar()).toBeInTheDocument();
  });

  it("synchronise après avoir demandé, puis montre les textes de Notion et ce qui est retenu", async () => {
    const call = answerSync({ lines: { max: 2, emma: 1 }, removed: 0, held: [{ character: "Max", question: "Autre ?" }], unticked: 0, empty: 0 });
    await open();
    type("Ça va ?", "Correction pas enregistrée.");
    base("Texte de Notion.");
    const button = () => screen.getByRole("button", { name: "Synchroniser les répliques" });
    fireEvent.click(button());
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Annuler" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(call).not.toHaveBeenCalled();
    expect(field("Ça va ?")).toHaveValue("Correction pas enregistrée.");

    fireEvent.click(button());
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Synchroniser" }));
    expect(await screen.findByText(/Retenue, à corriger dans Notion : Max, « Autre \? »/)).toBeInTheDocument();
    await waitFor(() => expect(field("Ça va ?")).toHaveValue("Texte de Notion."));
    expect(JSON.parse(String(call.mock.calls[0][1]?.body))).toEqual({ environment_id: TEST_ENVIRONMENT });
  });

  it("garde les textes et la saisie quand la synchronisation échoue", async () => {
    answerSync({ error: "Lecture Notion refusée (404) : rien n'a été changé" }, 500);
    await open();
    type("Tu fais quoi ?", "En cours.");
    fireEvent.click(screen.getByRole("button", { name: "Synchroniser les répliques" }));
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Synchroniser" }));
    await waitFor(() => expect(lastError()).toContain("404"));
    await screen.findByRole("button", { name: "Synchroniser les répliques" });
    expect(field("Tu fais quoi ?")).toHaveValue("En cours.");
  });

  it("allume les répliques comme l'admin actuel", async () => {
    await open();
    fireEvent.click(screen.getByRole("switch", { name: SWITCH }));
    await saveFromBar();
    expect(fakeRow("ava_reference_lines", TEST_ENVIRONMENT)).toEqual({ enabled: true });
    expect(screen.getByTestId("lines-page")).not.toHaveTextContent("Éteint ici.");

    cleanup();
    localStorage.clear();
    resetFakeAdminClient();
    renderAdmin(<ReferenceLinesPanel />);
    expect(await screen.findByText(/Aucune réplique ici/)).toBeInTheDocument();
    fireEvent.click(await screen.findByRole("switch", { name: SWITCH }));
    await saveFromBar();
    expect(fakeRow("ava_reference_lines", TEST_ENVIRONMENT)).toEqual({ enabled: true });
  });

  it("dit que les répliques ne sont pas lues, jamais qu'il n'y en a pas", async () => {
    failFake(TABLE);
    renderAdmin(<ReferenceLinesPage />);
    expect(await screen.findByText("Répliques non lues.")).toBeInTheDocument();
    expect(screen.queryByText(/Aucune réplique/)).toBeNull();
  });
});
