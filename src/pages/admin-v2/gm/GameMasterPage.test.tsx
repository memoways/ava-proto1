import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import GameMasterSettingsTab from "@/components/GameMasterSettingsTab";
import { evaluatePostTurnPRD4 } from "@/agents/gameMasterPRD4";
import { missingSettings, openFolds, renderAdmin, saveBar, saveFromBar } from "@/test/adminPage";
import { failFake, fakeAdminClient, fakeOtherWrites, setFakeAnswer } from "@/test/fakeAdminClient";
import { fakeWrites } from "@/test/fakeAdminSettings";
import { ActiveCharacters } from "./ActiveCharacters";
import GameMasterPage from "./GameMasterPage";
import { base, elsewhere, online, resetVersions, row, version, withEditor } from "./gmTestVersions";

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() }));
vi.mock("sonner", () => ({ toast }));
vi.mock("@/integrations/supabase/client", async () => ({ supabase: (await import("@/test/fakeAdminClient")).fakeAdminClient }));
vi.mock("@/agents/gameMasterPRD4", async (original) => ({ ...(await original<object>()), evaluatePostTurnPRD4: vi.fn() }));

const PUBLISH = "publish_experience_orchestration_version";
const open = async () => {
  renderAdmin(<GameMasterPage />);
  await screen.findByRole("combobox", { name: "Version affichée" });
  await screen.findAllByText(/partie/);
  openFolds();
};
/** The three pages remember the version last opened: each test starts from the draft. */
const openDraft = async () => {
  await open();
  fireEvent.change(screen.getByRole("combobox", { name: "Version affichée" }), { target: { value: "v15" } });
  openFolds();
};
const field = (name: string) => screen.getByLabelText(name);
const change = (name: string, value: string) => fireEvent.change(field(name), { target: { value } });
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const answer = async (name: string) => fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name }));
const save = async () => fireEvent.click(within(await saveBar()).getByRole("button", { name: "Enregistrer" }));

describe("Game Master, nouvel admin", () => {
  beforeEach(() => { vi.clearAllMocks(); resetVersions(); });
  afterEach(cleanup);

  it("montre l'état puis chaque réglage de l'inventaire, sans rien écrire", async () => {
    resetVersions([version({ config: withEditor({ tone: "directive" }) }), online]);
    await openDraft();
    const page = screen.getByTestId("gm-page");
    expect(missingSettings("gm", page)).toEqual([]);
    expect(page).toHaveTextContent("En ligne : version 14");
    expect(page).toHaveTextContent("1 réglage différent de la version 14, en ligne");
    expect(page).toHaveTextContent("1 réglage modifié par rapport au défaut");
    expect(await screen.findByRole("option", { name: "Version 14 · Voix, en ligne, 2 parties" })).toBeInTheDocument();
    expect(fakeWrites()).toEqual([]);
    expect(fakeOtherWrites()).toEqual([]);
  });

  it("enregistre le même objet que l'admin actuel", async () => {
    await openDraft();
    change("Consigne libre pour le Game Master", "Une idée à la fois.");
    fireEvent.click(field("Le Game Master peut lancer des cinématiques"));
    fireEvent.click(screen.getByRole("button", { name: "Léger" }));
    change("Nom de la version", "Festival");
    await saveFromBar();
    const { updated_at: _mine, ...mine } = row();

    cleanup();
    // The current panel opens the version online: here the draft is alone.
    resetVersions([version()]);
    renderAdmin(<GameMasterSettingsTab />);
    fireEvent.click(await screen.findByRole("switch", { name: "Autoriser les cinématiques pilotées par le GM" }));
    fireEvent.click(screen.getByRole("radio", { name: "GM léger" }));
    change("Nom de la version", "Festival");
    fireEvent.click(within(screen.getByTestId("gm-section-texts")).getByText("Textes envoyés"));
    fireEvent.change(document.querySelector("#gm-custom-instructions") as Element, { target: { value: "Une idée à la fois." } });
    fireEvent.click(screen.getAllByRole("button", { name: /Enregistrer/ })[0]);
    await waitFor(() => expect(row().name).toBe("Festival"));
    const { updated_at: _theirs, ...theirs } = row();
    expect(mine).toEqual(theirs);
  });

  it("garde ce qu'une autre page ou une autre personne a enregistré entre-temps", async () => {
    await openDraft();
    change("Ton des conseils du Game Master", "2");
    elsewhere({ name: "Nom de Romed", config: { ...base, frame: { ...base.frame!, enabled: true } } });
    await saveFromBar();
    expect(row()).toMatchObject({ name: "Nom de Romed", config: { frame: { enabled: true }, editor: { tone: "directive" } } });
    expect(row().prompt).toContain("Directif");
    expect(field("Nom de la version")).toHaveValue("Nom de Romed");
  });

  it("refuse si le même réglage a changé ailleurs, garde la saisie, puis enregistre à la demande", async () => {
    await openDraft();
    change("Ton des conseils du Game Master", "2");
    elsewhere({ config: withEditor({ tone: "discreet", customInstructions: "De Romed" }) });
    await save();
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(expect.stringContaining("« Ton des conseils du Game Master »")));
    expect(row().config.editor.tone).toBe("discreet");
    expect(field("Consigne libre pour le Game Master")).toHaveValue("De Romed");
    expect(await saveBar()).toHaveTextContent("Discret");
    await saveFromBar();
    expect(row().config.editor).toMatchObject({ tone: "directive", customInstructions: "De Romed" });
  });

  it.each([["published", "publiée"], ["archived", "archivée"]] as const)("refuse un brouillon devenu %s, sans perdre la saisie", async (status, word) => {
    await openDraft();
    change("Consigne libre pour le Game Master", "Mon texte");
    elsewhere({ status });
    await save();
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(expect.stringContaining(`a été ${word} entre-temps`)));
    expect(fakeOtherWrites()).toEqual([]);
    expect(field("Consigne libre pour le Game Master")).toHaveValue("Mon texte");
  });

  it("laisse taper des espaces et prévient avant de couper un texte", async () => {
    await openDraft();
    change("Consigne libre pour le Game Master", "Une idée ");
    expect(field("Consigne libre pour le Game Master")).toHaveValue("Une idée ");
    change("Présentation du projet au Game Master", "a".repeat(1501));
    expect(screen.getByText("1501 sur 1500 caractères : la fin ne sera pas gardée")).toBeInTheDocument();
    await saveFromBar();
    expect(row().config.editor.customInstructions).toBe("Une idée");
    expect(row().config.editor.projectContext).toHaveLength(1500);
  });

  it("publie après une question qui nomme l'environnement", async () => {
    setFakeAnswer(PUBLISH, null);
    await openDraft();
    press("Publier");
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent("Environnement : Ulrich.");
    expect(dialog).toHaveTextContent("La version 14, en ligne aujourd’hui, sera archivée.");
    await answer("Annuler");
    expect(toast.success).not.toHaveBeenCalled();
    press("Publier");
    await answer("Publier");
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith(expect.stringContaining("Version publiée (Ulrich)")));
  });

  it("dit le refus de la base, et ne publie pas un brouillon modifié par quelqu'un d'autre", async () => {
    failFake(PUBLISH, "droits insuffisants");
    await openDraft();
    press("Publier");
    await answer("Publier");
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Publication impossible : droits insuffisants"));
    elsewhere({ name: "Autre" });
    await waitFor(() => expect(screen.getByRole("button", { name: "Publier" })).toBeEnabled());
    press("Publier");
    await answer("Publier");
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(expect.stringContaining("modifié entre-temps par quelqu’un d’autre")));
    expect(field("Nom de la version")).toHaveValue("Autre");
  });

  it("archive après une question ; une version archivée revient en brouillon", async () => {
    await openDraft();
    press("Archiver");
    await answer("Archiver");
    await waitFor(() => expect(row().status).toBe("archived"));
    fireEvent.click(await screen.findByRole("button", { name: "Restaurer en brouillon" }));
    await waitFor(() => expect(row("v16")).toMatchObject({ name: "Essai — brouillon", status: "draft", source_version_id: "v15" }));
    await waitFor(() => expect(screen.getByRole("combobox", { name: "Version affichée" })).toHaveValue("v16"));
  });

  it("montre la version en ligne en lecture seule, avec le chemin vers le brouillon", async () => {
    await openDraft();
    fireEvent.change(screen.getByRole("combobox", { name: "Version affichée" }), { target: { value: "v14" } });
    openFolds();
    expect(screen.getByText(/Version en ligne : lecture seule/)).toBeInTheDocument();
    expect(field("Ton des conseils du Game Master")).toBeDisabled();
    expect(screen.getByRole("button", { name: "Léger" })).toBeDisabled();
    press("Ouvrir le brouillon 15");
    expect(field("Nom de la version")).toBeEnabled();
  });

  it("dit une lecture refusée au lieu d'une page vide, et propose le premier brouillon seulement si la base est vide", async () => {
    failFake("experience_orchestration_versions");
    renderAdmin(<GameMasterPage />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Versions du Game Master non lues (lecture refusée)");
    expect(screen.queryByRole("button", { name: "Créer le premier brouillon" })).toBeNull();
    cleanup();
    resetVersions([]);
    renderAdmin(<GameMasterPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Créer le premier brouillon" }));
    await waitFor(() => expect(row("v16")).toMatchObject({ name: "Orchestration GM — brouillon", source_version_id: null }));
  });

  it("dit que le nombre de parties n'est pas lu, sans afficher zéro", async () => {
    failFake("sessions");
    await openDraft();
    expect(await screen.findByText("nombre de parties non lu")).toBeInTheDocument();
    expect(screen.queryByText(/0 partie/)).toBeNull();
  });

  it("dit ce que chaque présence coupe", async () => {
    await openDraft();
    const does = screen.getByRole("region", { name: "Après chaque réplique" });
    expect(within(does).getAllByText("Oui :", { exact: false })).toHaveLength(8);
    press("Léger");
    expect(does).toHaveTextContent("Non : Conseille le personnage");
    expect(screen.getByText(/Sans effet pour l’instant/)).toBeInTheDocument();
    press("Off");
    expect(does).toHaveTextContent("Non : Retient ce qui s’est dit");
  });

  it("essaie sans partie, après l'annonce du nombre d'appels payants", async () => {
    vi.mocked(evaluatePostTurnPRD4).mockResolvedValue({
      labels: { themes: ["famille"], topics: [], intentions: [] }, next_turn_guidance: "Reste prudent.", action: null, model: "m", prompt_version: "p", max_tokens: 900,
      execution_status: "executed", diagnostic: {},
    } as unknown as Awaited<ReturnType<typeof evaluatePostTurnPRD4>>);
    await openDraft();
    change("Consigne libre pour le Game Master", "Pas enregistrée");
    fireEvent.mouseDown(screen.getByRole("tab", { name: "Essayer sans partie" }));
    expect(await screen.findByText(/ni mémoire, ni décision, ni événement/)).toBeInTheDocument();
    change("Personnage", "1");
    press("Comparer attendu et produit");
    expect(evaluatePostTurnPRD4).not.toHaveBeenCalled();
    await answer("Lancer");
    expect(await screen.findByRole("region", { name: "Résultat de l’essai" })).toHaveTextContent("Reste prudent.");
    expect(evaluatePostTurnPRD4).toHaveBeenCalledWith(expect.objectContaining({
      sessionId: null, persist: false, currentCharacter: "emma", systemPromptOverride: expect.stringContaining("Pas enregistrée"),
    }));
    press("Comparaison fixe (3 cas)");
    expect(await screen.findByRole("alertdialog")).toHaveTextContent("12 appels payants");
    await answer("Lancer");
    const report = await screen.findByRole("region", { name: "Comparaison fixe" });
    expect(evaluatePostTurnPRD4).toHaveBeenCalledTimes(13);
    expect(within(report).getAllByText("Exécuté")).toHaveLength(12);
    expect(screen.getByRole("button", { name: "Exporter la comparaison (JSON)" })).toBeEnabled();
    expect(fakeOtherWrites()).toEqual([]);
  });

  const trialAnswer = (guidance: string) => ({
    labels: {}, next_turn_guidance: guidance, action: null, model: "m", prompt_version: "p", max_tokens: 900, execution_status: "executed", diagnostic: {},
  } as unknown as Awaited<ReturnType<typeof evaluatePostTurnPRD4>>);
  const show = (id: string) => fireEvent.change(screen.getByRole("combobox", { name: "Version affichée" }), { target: { value: id } });
  const openTrial = async () => {
    await openDraft();
    fireEvent.mouseDown(screen.getByRole("tab", { name: "Essayer sans partie" }));
    await screen.findByRole("region", { name: "Essai" });
  };

  it("ne montre un essai et une comparaison que sous leur version, même arrivés après un changement", async () => {
    resetVersions([version({ id: "v17", version_number: 17, name: "Autre brouillon" }), version(), online]);
    let arrive = (_: Awaited<ReturnType<typeof evaluatePostTurnPRD4>>) => {};
    vi.mocked(evaluatePostTurnPRD4).mockReturnValueOnce(new Promise((resolve) => { arrive = resolve; }));
    await openTrial();
    press("Comparer attendu et produit");
    await answer("Lancer");
    await screen.findByRole("button", { name: "Essai en cours…" });
    show("v17");
    arrive(trialAnswer("Conseil du brouillon 15"));
    expect(await screen.findByText(/gardés pour la version 15/)).toBeInTheDocument();
    expect(screen.queryByText("Conseil du brouillon 15")).toBeNull();
    show("v15");
    expect(screen.getByRole("region", { name: "Résultat de l’essai" })).toHaveTextContent("Conseil du brouillon 15");

    vi.mocked(evaluatePostTurnPRD4).mockResolvedValue(trialAnswer("Prudence"));
    press("Comparaison fixe (3 cas)");
    await answer("Lancer");
    await screen.findByRole("region", { name: "Comparaison fixe" });
    show("v17");
    expect(screen.queryByRole("region", { name: "Comparaison fixe" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Exporter la comparaison (JSON)" })).toBeNull();
    show("v15");
    expect(screen.getByRole("region", { name: "Comparaison fixe" })).toBeInTheDocument();
  });

  it("dit un essai qui échoue et rend le bouton", async () => {
    vi.mocked(evaluatePostTurnPRD4).mockRejectedValueOnce(new Error("réseau coupé"));
    await openTrial();
    press("Comparer attendu et produit");
    await answer("Lancer");
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("L’essai a échoué : réseau coupé"));
    expect(await screen.findByRole("button", { name: "Comparer attendu et produit" })).toBeEnabled();
  });

  /** The next readings of the versions wait for the returned function. */
  const holdReading = () => {
    let release = () => {};
    const gate = new Promise<void>((resolve) => { release = resolve; });
    const from = fakeAdminClient.from;
    const spy = vi.spyOn(fakeAdminClient, "from").mockImplementation((table) => {
      const query = from(table) as object;
      if (table !== "experience_orchestration_versions") return query;
      const wait = (target: object): unknown => new Proxy(target, {
        get: (object, name) => {
          const value = Reflect.get(object, name) as (...args: unknown[]) => unknown;
          if (name === "then") return (resolve: (result: unknown) => unknown, reject: (error: unknown) => unknown) => gate.then(() => object as PromiseLike<unknown>).then(resolve, reject);
          return (...args: unknown[]) => wait(value(...args) as object);
        },
      });
      return wait(query);
    });
    onTestFinished(() => { release(); spy.mockRestore(); });
    return () => release();
  };

  it("bloque la page pendant « Actualiser », qui remplace la saisie", async () => {
    await openDraft();
    // jsdom keeps `inert` as a property, without the attribute.
    const held = () => {
      let node: HTMLElement | null = screen.getByTestId("gm-page");
      while (node && !node.inert) node = node.parentElement;
      return node !== null;
    };
    expect(held()).toBe(false);
    elsewhere({ name: "Nom de Romed" });
    const release = holdReading();
    press("Actualiser");
    await waitFor(() => expect(held()).toBe(true));
    release();
    await waitFor(() => expect(held()).toBe(false));
    expect(field("Nom de la version")).toHaveValue("Nom de Romed");
  });

  it("demande avant que « Réessayer » ne remplace la saisie", async () => {
    await openDraft();
    failFake("experience_orchestration_versions");
    press("Actualiser");
    await screen.findByRole("button", { name: "Réessayer" });
    change("Nom de la version", "Ma saisie");
    press("Réessayer");
    await answer("Rester ici");
    expect(field("Nom de la version")).toHaveValue("Ma saisie");
  });

  it("montre les consignes reçues, avec les réglages affichés", async () => {
    await openDraft();
    change("Consigne libre pour le Game Master", "Repère unique");
    fireEvent.mouseDown(screen.getByRole("tab", { name: "Ce qu’il reçoit" }));
    expect((await screen.findByLabelText("Consignes reçues par le Game Master") as HTMLTextAreaElement).value).toContain("Repère unique");
    expect(screen.getByText(/caractères au total/)).toBeInTheDocument();
  });
});

describe("Liste des personnages de la version", () => {
  const show = async () => {
    renderAdmin(<ActiveCharacters />);
    await screen.findByRole("combobox", { name: "Version affichée", hidden: true });
    openFolds();
  };
  beforeEach(() => { vi.clearAllMocks(); resetVersions(); });
  afterEach(cleanup);

  it("se tait quand la liste en ligne ne cache personne", async () => {
    await show();
    expect(screen.getByTestId("active-characters")).toHaveTextContent("Liste de la version du Game Master");
    expect(await screen.findByText(/en ligne : Max, Emma/)).toBeInTheDocument();
    expect(screen.queryByText(/absent de la liste de la version en ligne/)).toBeNull();
    expect(fakeOtherWrites()).toEqual([]);
  });

  it("prévient hors du repli quand la liste en ligne cache un personnage actif", async () => {
    resetVersions([version(), { ...online, config: { ...base, activeCharacters: ["max"] } }]);
    await show();
    const notice = await screen.findByText(/Emma : actif sur cette page, mais absent/);
    expect(notice.closest("details")).toBeNull();
  });

  it("n'enregistre que la liste", async () => {
    await show();
    if (screen.queryByRole("button", { name: /Ouvrir le brouillon/ })) press(/Ouvrir le brouillon/);
    elsewhere({ config: withEditor({ tone: "directive" }) });
    fireEvent.click(field("Emma"));
    await saveFromBar();
    expect(row().config).toMatchObject({ activeCharacters: ["max"], editor: { tone: "directive" } });
  });

  it("dit que les personnages actifs ne sont pas lus", async () => {
    failFake("character_runtime_profiles");
    await show();
    expect(await screen.findByText(/impossible de dire si la liste cache quelqu’un/)).toBeInTheDocument();
  });
});
