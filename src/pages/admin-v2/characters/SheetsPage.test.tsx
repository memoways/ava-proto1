import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import CharacterEditorTab from "@/components/CharacterEditorTab";
import { clearCharacterPromptCache } from "@/services/characterPromptService";
import { fakeWrites } from "@/test/fakeAdminSettings";
import { failFake, fakeOtherWrites, resetFakeAdminClient, setFakeTable } from "@/test/fakeAdminClient";
import { missingSettings, openFolds, renderAdmin, saveBar, TEST_ENVIRONMENT } from "@/test/adminPage";
import SheetsPage from "./SheetsPage";

vi.mock("@/integrations/supabase/client", async () => ({ supabase: (await import("@/test/fakeAdminClient")).fakeAdminClient }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() } }));

const row = (id: string, name: string, over: Record<string, unknown> = {}) => ({
  character_id: id, environment_id: TEST_ENVIRONMENT, characters: { name }, updated_at: "2026-12-20T10:00:00Z",
  identite_fondamentale: `Identité ${name}`, qui_tu_es: "Portrait", ce_que_tu_ne_fais_jamais: "", ce_que_tu_sais_utilisateur: "", dynamique_conversation: "",
  sujets_sensibles: "", references_intellectuelles: "", maniere_de_parler: "", timeline: "", situation_summary: "Situation de test",
  speech_states: [{ name: "Calme", description: "voix posée" }], ce_que_tu_sais_aujourdhui: "", ...over,
});
const base = () => {
  setFakeTable("characters", [{ id: "id-emma", name: "Emma", system_prompt: "", notion_id: "n-emma" }, { id: "id-max", name: "Max Test", system_prompt: "Ancien texte", notion_id: "n-max" }]);
  setFakeTable("character_prompts", [row("id-emma", "Emma"), row("id-max", "Max Test")]);
};
const answerSync = (body: unknown, ok = true) => {
  const call = vi.fn(async (_url: string, _init: RequestInit) => ({ ok, json: async () => body, text: async () => JSON.stringify(body) }));
  vi.stubGlobal("fetch", call);
  return call;
};
const open = async () => { renderAdmin(<SheetsPage />); return screen.findByTestId("sheet-id-max"); };
const character = (name: RegExp) => within(screen.getByRole("group", { name: "Personnages" })).getByRole("button", { name });
const field = (name: string) => screen.getByRole("textbox", { name });
const type = (name: string, value: string) => fireEvent.change(field(name), { target: { value } });
/** Answers the question on screen and returns its text. */
const answerQuestion = async (name: string) => {
  const question = await screen.findByRole("alertdialog");
  const text = question.textContent;
  fireEvent.click(within(question).getByRole("button", { name }));
  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  return text;
};
const held = () => (screen.getByTestId("sheets-page").parentElement as HTMLElement).inert;
const save = async () => { fireEvent.click(within(await saveBar()).getByRole("button", { name: "Enregistrer" })); await waitFor(() => expect(fakeOtherWrites()).toHaveLength(1)); return fakeOtherWrites()[0]; };

describe("Fiches, nouvel admin", () => {
  beforeEach(() => { localStorage.clear(); clearCharacterPromptCache(); resetFakeAdminClient(); base(); });
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

  it("montre les quatre personnages dans l'ordre et chaque réglage, sans rien écrire", async () => {
    await open();
    expect(within(screen.getByRole("group", { name: "Personnages" })).getAllByRole("button").map((button) => button.querySelector("strong")?.textContent)).toEqual(["Max", "Emma", "Ava", "Léo"]);
    expect(character(/Léo/)).toHaveTextContent("Pas de fiche");
    expect(missingSettings("personnages", screen.getByTestId("sheets-page"), (id) => (!id.startsWith("personnages-fiche-") || id === "personnages-fiche-envoyee") && id !== "personnages-ancien-prompt")).toEqual([]);
    const page = screen.getByTestId("sheets-page");
    for (const text of ["La prochaine synchronisation les remplace", "Calme", "Situation de test", "Conditions de sujet", "Noyau rich_v2", "Sections envoyées au personnage", "Pas encore de comparaison", "Dernière modification :"]) expect(page).toHaveTextContent(text);
    expect(fakeWrites()).toEqual([]);
    expect(fakeOtherWrites()).toEqual([]);
  });

  it("enregistre le même objet que l'admin actuel", async () => {
    await open();
    type("Qui tu es, Max", "Nouveau portrait");
    const mine = await save();

    cleanup();
    clearCharacterPromptCache();
    resetFakeAdminClient();
    base();
    renderAdmin(<CharacterEditorTab />);
    fireEvent.change(await screen.findByDisplayValue("Portrait"), { target: { value: "Nouveau portrait" } });
    expect(await save()).toEqual(mine);
  });

  it("contrôle ce personnage, et lui seul, après un enregistrement et après une relecture", async () => {
    await open();
    expect(screen.queryByRole("region", { name: "Contrôle des fiches" })).toBeNull();
    type("Qui tu es, Max", "Nouveau portrait");
    await save();
    const card = await screen.findByRole("region", { name: "Contrôle des fiches" });
    await waitFor(() => expect(within(card).getAllByRole("listitem")).toHaveLength(1));
    // This database has no playable sheet for Max: said at once, before anyone calls him.
    expect(card).toHaveTextContent("Max ne peut pas répondreAucune fiche utilisable dans cet environnement.");
    vi.mocked(toast.error).mockClear();
    answerSync({ per_character: [{ prompt_fields_filled: 9, summary_chars: 100 }] });
    fireEvent.click(screen.getByRole("button", { name: "Relire dans Notion" }));
    await answerQuestion("Relire dans Notion");
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(expect.stringContaining("Max ne peut pas répondre"), expect.anything()));
  });

  it("garde le champ qu'une autre personne a changé entre-temps", async () => {
    await open();
    type("Qui tu es, Max", "Nouveau portrait");
    setFakeTable("character_prompts", [row("id-max", "Max Test", { timeline: "Chronologie d'un collègue" })]);
    expect((await save()).value).toMatchObject({ qui_tu_es: "Nouveau portrait", timeline: "Chronologie d'un collègue", identite_fondamentale: "Identité Max Test" });
  });

  it("s'arrête quand une autre personne a changé le même champ, montre les deux textes, puis garde le nôtre", async () => {
    await open();
    type("Qui tu es, Max", "Mon portrait");
    setFakeTable("character_prompts", [row("id-max", "Max Test", { qui_tu_es: "Portrait d'un collègue", timeline: "Chronologie d'un collègue" })]);
    fireEvent.click(within(await saveBar()).getByRole("button", { name: "Enregistrer" }));
    const conflict = await screen.findByRole("alert", { name: "Modifié par quelqu’un d’autre" });
    for (const text of ["Qui tu es", "Portrait d'un collègue", "Mon portrait"]) expect(conflict).toHaveTextContent(text);
    expect(conflict).not.toHaveTextContent("Chronologie");
    const { toast } = await import("sonner");
    expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/Rien n’a été enregistré : quelqu’un d’autre a changé.*« Qui tu es »/));
    expect(fakeOtherWrites()).toEqual([]);
    expect(field("Qui tu es, Max")).toHaveValue("Mon portrait");
    expect((await save()).value).toMatchObject({ qui_tu_es: "Mon portrait", timeline: "Chronologie d'un collègue" });
  });

  it("après un conflit, reprend le texte de l'autre personne", async () => {
    await open();
    type("Qui tu es, Max", "Mon portrait");
    setFakeTable("character_prompts", [row("id-max", "Max Test", { qui_tu_es: "Portrait d'un collègue" })]);
    fireEvent.click(within(await saveBar()).getByRole("button", { name: "Enregistrer" }));
    fireEvent.click(await screen.findByRole("button", { name: "Reprendre son texte : Qui tu es" }));
    expect(field("Qui tu es, Max")).toHaveValue("Portrait d'un collègue");
    expect(screen.queryByRole("alert", { name: "Modifié par quelqu’un d’autre" })).toBeNull();
    await waitFor(() => expect(screen.queryByTestId("unsaved-bar")).toBeNull());
  });

  it("première correction d'un bac à sable : la situation et les états de parole de la production suivent", async () => {
    setFakeTable("character_prompts", [row("id-max", "Max Test", { environment_id: "prod" })]);
    await open();
    type("Qui tu es, Max", "Nouveau portrait");
    expect((await save()).value).toMatchObject({ environment_id: TEST_ENVIRONMENT, situation_summary: "Situation de test", speech_states: [{ name: "Calme", description: "voix posée" }] });
  });

  it("n'enregistre rien quand la fiche ne peut pas être relue, et garde le texte", async () => {
    await open();
    type("Qui tu es, Max", "Nouveau portrait");
    failFake("character_prompts");
    fireEvent.click(within(await saveBar()).getByRole("button", { name: "Enregistrer" }));
    const { toast } = await import("sonner");
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(fakeOtherWrites()).toEqual([]);
    expect(field("Qui tu es, Max")).toHaveValue("Nouveau portrait");
  });

  it("garde le texte en cours quand on change de personnage", async () => {
    await open();
    type("Qui tu es, Max", "Texte en cours");
    fireEvent.click(character(/Emma/));
    await screen.findByTestId("sheet-id-emma");
    expect(screen.getByRole("textbox", { name: "Qui tu es, Emma" })).toBeVisible();
    fireEvent.click(character(/Max/));
    expect(field("Qui tu es, Max")).toHaveValue("Texte en cours");
    expect(await saveBar()).toHaveTextContent("Fiche de Max Test");
  });

  it("l'ancien texte s'enregistre à part, sans les champs", async () => {
    await open();
    openFolds();
    type("Ancien texte d’instructions, Max", "Texte de secours");
    type("Qui tu es, Max", "Relu");
    fireEvent.click(screen.getByRole("button", { name: "Relire la liste" }));
    expect(field("Ancien texte d’instructions, Max")).toHaveValue("Texte de secours");
    const button = screen.getByRole("button", { name: "Enregistrer l’ancien texte" });
    expect(button.closest("section")).toHaveTextContent("Partagé avec la production");
    expect(button.closest("section")).toHaveTextContent("Le jeu ne lit plus ce texte");
    fireEvent.click(button);
    await answerQuestion("Annuler");
    expect(fakeOtherWrites()).toEqual([]);
    fireEvent.click(button);
    expect(await answerQuestion("Enregistrer partout")).toContain("Ce texte est partagé avec la production");
    await waitFor(() => expect(fakeOtherWrites()).toEqual([{ table: "characters", op: "update", value: { system_prompt: "Texte de secours" }, filters: [["id", "id-max"]] }]));
  });

  it("relire la fiche garde l'ancien texte en cours de frappe", async () => {
    answerSync({ per_character: [{ prompt_fields_filled: 9, summary_chars: 20 }] });
    await open();
    openFolds();
    type("Ancien texte d’instructions, Max", "Texte de secours");
    fireEvent.click(screen.getByRole("button", { name: "Relire dans Notion" }));
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Relire dans Notion" }));
    const { toast } = await import("sonner");
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith(expect.stringContaining("Fiche relue dans Notion")));
    expect(field("Ancien texte d’instructions, Max")).toHaveValue("Texte de secours");
  });

  it("relire dans Notion demande d'abord, puis ne relit que cette fiche", async () => {
    const call = answerSync({ per_character: [{ prompt_fields_filled: 9, summary_chars: 20, mapping_warnings: [{ message: "Champ de test vide" }] }] });
    await open();
    type("Qui tu es, Max", "Texte en cours");
    fireEvent.click(screen.getByRole("button", { name: "Relire dans Notion" }));
    let question = await screen.findByRole("alertdialog");
    expect(question).toHaveTextContent("ce que vous venez d’écrire sans l’enregistrer");
    fireEvent.click(within(question).getByRole("button", { name: "Annuler" }));
    expect(call).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Relire dans Notion" }));
    question = await screen.findByRole("alertdialog");
    fireEvent.click(within(question).getByRole("button", { name: "Relire dans Notion" }));
    expect(await screen.findByText("Champ de test vide")).toBeInTheDocument();
    expect(JSON.parse(String(call.mock.calls[0][1].body))).toMatchObject({ only_notion_id: "n-max", mode: "fields_only", environment_id: TEST_ENVIRONMENT });
    expect(field("Qui tu es, Max")).toHaveValue("Portrait");
  });

  it("aucune saisie possible pendant la relecture dans Notion", async () => {
    let arrive = (_answer: unknown) => {};
    vi.stubGlobal("fetch", vi.fn(() => new Promise((resolve) => { arrive = resolve; })));
    await open();
    expect(held()).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Relire dans Notion" }));
    await answerQuestion("Relire dans Notion");
    await waitFor(() => expect(held()).toBe(true));
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    arrive({ ok: true, json: async () => ({ per_character: [{ prompt_fields_filled: 11, summary_chars: 20 }] }) });
    await waitFor(() => expect(held()).toBe(false));
    const { toast } = await import("sonner");
    expect(toast.success).toHaveBeenLastCalledWith(expect.stringContaining("11 champs remplis"));
  });

  it("garde le texte en cours quand Notion n'a rien donné", async () => {
    answerSync({ per_character: [], sync_errors: ["Max Test : refus"] });
    await open();
    type("Qui tu es, Max", "Texte en cours");
    fireEvent.click(screen.getByRole("button", { name: "Relire dans Notion" }));
    await answerQuestion("Relire dans Notion");
    expect(await screen.findByText("Max Test : refus")).toBeInTheDocument();
    await waitFor(() => expect(held()).toBe(false));
    expect(field("Qui tu es, Max")).toHaveValue("Texte en cours");
    expect(await saveBar()).toBeInTheDocument();
  });

  it("« Réessayer » demande avant de perdre un texte en cours", async () => {
    answerSync({ per_character: [{ prompt_fields_filled: 9, summary_chars: 20 }] });
    await open();
    type("Qui tu es, Max", "Texte en cours");
    failFake("character_prompts");
    fireEvent.click(screen.getByRole("button", { name: "Relire dans Notion" }));
    await answerQuestion("Relire dans Notion");
    fireEvent.click(await screen.findByRole("button", { name: "Réessayer" }));
    await answerQuestion("Rester ici");
    expect(field("Qui tu es, Max")).toHaveValue("Texte en cours");
  });

  it("dit une relecture échouée", async () => {
    answerSync({ error: "Notion refuse" }, false);
    await open();
    fireEvent.click(screen.getByRole("button", { name: "Relire dans Notion" }));
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Relire dans Notion" }));
    expect(await screen.findByText(/Relecture échouée : Notion refuse/)).toBeInTheDocument();
  });

  it("montre l'écart après une synchronisation", async () => {
    await open();
    cleanup();
    clearCharacterPromptCache();
    setFakeTable("character_prompts", [row("id-max", "Max Test", { timeline: "Douze signes", updated_at: "2026-12-21T10:00:00Z" })]);
    await open();
    const table = screen.getAllByRole("table")[0];
    expect(table).toHaveTextContent("Chronologie012+12");
  });

  it("dit une lecture en échec, jamais une fiche vide", async () => {
    failFake("character_prompts");
    renderAdmin(<SheetsPage />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Fiches non lues");
    expect(screen.queryByText(/n’a pas encore/)).toBeNull();
    expect(screen.queryByText(/Aucun personnage/)).toBeNull();
  });
});
