import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ARCHITECTURE_NODES, CALL_FLOWS, TURN_STEPS } from "@/components/admin/help/callDiagram";
import { GOOD_HABITS, ISOLATED_SETTINGS } from "@/components/admin/help/guideTexts";
import { VALIDATOR_SETTINGS_KEY } from "@/components/admin/help/useOldValidator";
import { LEGACY_GROUP, TAB_GROUPS } from "@/services/adminNavigation";
import { adminV2TabPath } from "@/services/adminV2Menu";
import { getAntiHallucinationValidatorSettings, saveAntiHallucinationValidatorSettingsToDB } from "@/services/settingsService";
import { failFake, fakeAdminClient, fakeOtherWrites, resetFakeAdminClient, setFakeTable } from "@/test/fakeAdminClient";
import { failFakeReads, fakeDeletions, fakeRow, fakeWrites, setFakeRow } from "@/test/fakeAdminSettings";
import { missingSettings, openFolds, renderAdmin, saveFromBar, TEST_ENVIRONMENT } from "@/test/adminPage";
import CallDiagramPage from "./CallDiagramPage";
import GuidePage from "./GuidePage";
import OldMeasuresPage from "./OldMeasuresPage";
import OldValidatorPage from "./OldValidatorPage";
import { tabPlace } from "./places";

vi.mock("@/integrations/supabase/client", async () => ({ supabase: (await import("@/test/fakeAdminClient")).fakeAdminClient }));

const stored = { mode: "off", authorizedFacts: "Fait un\nFait deux", blockedAssertionRules: "Règle une" };

beforeEach(() => {
  localStorage.clear();
  resetFakeAdminClient([{ key: VALIDATOR_SETTINGS_KEY, environment_id: TEST_ENVIRONMENT, value: stored }]);
});
afterEach(cleanup);

describe("Guide", () => {
  it("dit où est passé chaque onglet de l'ancien admin", () => {
    renderAdmin(<GuidePage />);
    openFolds();
    const places = within(screen.getByRole("region", { name: "Où est passé…" }));
    const tabs = [...TAB_GROUPS, LEGACY_GROUP].flatMap((group) => group.tabs);
    const rows = places.getAllByRole("row").slice(1);
    expect(rows).toHaveLength(tabs.length);
    tabs.forEach((tab, index) => {
      expect(rows[index]).toHaveTextContent(tab.label);
      expect(within(rows[index]).getByRole("link")).toHaveAttribute("href", adminV2TabPath(tab.id));
      expect(within(rows[index]).getByRole("link")).toHaveTextContent(tabPlace(tab.id));
    });
  });

  it("cherche un ancien nom sans accents, et une ancienne adresse", () => {
    renderAdmin(<GuidePage />);
    openFolds();
    const places = within(screen.getByRole("region", { name: "Où est passé…" }));
    const search = (value: string) => fireEvent.change(places.getByLabelText("Chercher un ancien onglet"), { target: { value } });
    search("editeur");
    expect(places.getAllByRole("row")).toHaveLength(2);
    expect(places.getByText("Éditeur personnage")).toBeInTheDocument();
    search("/admin/experience/langues");
    expect(places.getByText("/admin/experience/langues")).toBeInTheDocument();
    search("introuvable");
    expect(places.getByText("Aucun ancien onglet de ce nom.")).toBeInTheDocument();
  });

  it("garde tous les textes, avec les noms du nouveau menu", () => {
    renderAdmin(<GuidePage />);
    const page = screen.getByTestId("guide-page");
    for (const title of ["En deux mots", "Ton compte et tes droits", "Ce qui est isolé par sandbox", "Ce qui est partagé avec tout le monde", "Comment tester en sandbox", "Les 5 bons réflexes", "Coûts et métriques"]) {
      expect(within(page).getByRole("region", { name: title })).toBeInTheDocument();
    }
    for (const { name } of GOOD_HABITS) if (!name.includes("Rebuild RAG")) expect(page).toHaveTextContent(name);
    expect(page).toHaveTextContent("Ne lance pas « Tout mettre à jour » ou « Reconstruire les souvenirs »");
    expect(page).not.toHaveTextContent("Le bandeau en haut");
    expect(page).not.toHaveTextContent("depuis l'onglet Cinématiques");
    expect(screen.getByRole("link", { name: /Tester moi-même/ })).toHaveAttribute("href", `/?env=${TEST_ENVIRONMENT}`);
    expect(screen.getByRole("link", { name: "Inviter un testeur" })).toHaveAttribute("href", adminV2TabPath("test-invitations"));
  });
});

describe("Guide, ce qui est vrai dans le code", () => {
  const block = (title: string) => {
    renderAdmin(<GuidePage />);
    return screen.getByRole("region", { name: title });
  };

  it("ne dit isolés que le choix des services et leurs réglages", () => {
    const isolated = block("Ce qui est isolé par sandbox");
    expect(isolated).toHaveTextContent("Choix du service de voix (ElevenLabs, Gradium) et ses réglages");
    expect(isolated).toHaveTextContent("Choix du service d’avatar vidéo et ses réglages");
    expect(isolated).not.toHaveTextContent("Voix TTS");
    expect(isolated).not.toHaveTextContent("Configuration de l'avatar streaming");
    expect(within(isolated).getAllByRole("listitem")).toHaveLength(ISOLATED_SETTINGS.length);
  });

  it("dit partagés les identifiants des personnages et les traductions", () => {
    const shared = block("Ce qui est partagé avec tout le monde");
    expect(shared).toHaveTextContent("Identifiants des personnages (voix, visages, avatars)");
    expect(within(shared).getByRole("link", { name: "Personnages › Identifiants" })).toHaveAttribute("href", adminV2TabPath("character-ids"));
    expect(shared).not.toHaveTextContent("la synchronisation écrit dans le référentiel commun");
    expect(shared).toHaveTextContent("ne met à jour les fiches que dans l’environnement actif");
    expect(shared).toHaveTextContent("Traductions : les mêmes textes partout.");
    expect(screen.getByRole("region", { name: "En deux mots" })).toHaveTextContent("les identifiants des personnages, les traductions et les coûts sont communs");
  });

  it("dit quelles pages de mesure ont un filtre", () => {
    const [toggled, traces] = within(block("Coûts et métriques")).getAllByRole("listitem");
    expect(within(toggled).getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual(["latency", "usage", "metrics"].map(adminV2TabPath));
    expect(toggled).toHaveTextContent("Inclure les sandboxes");
    expect(within(traces).getByRole("link")).toHaveAttribute("href", adminV2TabPath("pipeline"));
    expect(traces).toHaveTextContent("n’a pas de filtre");
  });
});

describe("Schéma d'un appel", () => {
  it("montre chaque étape en entier, avec ses réglages", () => {
    renderAdmin(<CallDiagramPage />);
    const detail = within(screen.getByRole("region", { name: "Étape choisie" }));
    expect(detail.getByRole("button", { name: "Étape précédente" })).toBeDisabled();
    TURN_STEPS.forEach((step, index) => {
      if (index > 0) fireEvent.click(detail.getByRole("button", { name: "Étape suivante" }));
      expect(detail.getByRole("heading", { level: 2 })).toHaveTextContent(`${step.number}. ${step.label}`);
      for (const text of [step.timing, step.promise, step.example, step.resilience, ...step.input, ...step.process, ...step.output]) expect(detail.getAllByText(text).length).toBeGreaterThan(0);
      expect(detail.getAllByRole("link").length).toBeGreaterThan(1);
    });
    expect(detail.getByRole("button", { name: "Étape suivante" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: new RegExp(TURN_STEPS[2].label) }));
    expect(detail.getByText("3 / 7")).toBeInTheDocument();
  });

  // Opens every block one by one: 1 s on a Mac, up to 5 s on a slow CI runner (the default limit).
  it("montre chaque bloc de l'architecture, et suit un flux", { timeout: 15_000 }, () => {
    renderAdmin(<CallDiagramPage />);
    fireEvent.mouseDown(screen.getByRole("tab", { name: "Architecture technique" }), { button: 0 });
    const map = within(screen.getByRole("region", { name: "Suivre un flux" }));
    const detail = within(screen.getByRole("region", { name: "Bloc choisi" }));
    for (const node of ARCHITECTURE_NODES) {
      fireEvent.click(map.getByRole("button", { name: new RegExp(`^${node.label.replace(/[+&]/g, "\\$&")}`) }));
      expect(detail.getByRole("heading", { level: 2 })).toHaveTextContent(node.label);
      for (const text of [node.eyebrow, node.description, ...node.responsibilities, ...node.exchanges, ...node.implementation]) expect(detail.getAllByText(text).length).toBeGreaterThan(0);
    }
    fireEvent.click(map.getByRole("button", { name: CALL_FLOWS[1].label }));
    expect(map.getByText(CALL_FLOWS[1].description)).toBeInTheDocument();
    expect(map.getAllByText("Inclus dans le flux actif")).toHaveLength(ARCHITECTURE_NODES.filter(({ flows }) => flows.includes("knowledge")).length);
  });
});

describe("Ancien validateur", () => {
  const open = async () => {
    renderAdmin(<OldValidatorPage />);
    await waitFor(() => expect(screen.getByLabelText("Faits autorisés")).toHaveValue(stored.authorizedFacts));
  };
  const facts = (value: string) => fireEvent.change(screen.getByLabelText("Faits autorisés"), { target: { value } });

  it("montre chaque réglage de l'inventaire, sans rien écrire", async () => {
    await open();
    expect(missingSettings("aide", screen.getByTestId("old-validator-page"))).toEqual([]);
    expect(screen.getByText("Ancien, ne sert plus au jeu.")).toBeInTheDocument();
    expect(fakeWrites()).toEqual([]);
    expect(fakeOtherWrites()).toEqual([]);
  });

  it("enregistre le même objet que l'admin actuel", async () => {
    await open();
    const mode = screen.getByLabelText("Mode du contrôle") as HTMLSelectElement;
    fireEvent.change(mode, { target: { value: [...mode.options].find((option) => option.text.startsWith("observe"))!.value } });
    facts("Fait un");
    fireEvent.change(screen.getByLabelText("Affirmations à bloquer"), { target: { value: "Règle deux" } });
    await saveFromBar();
    const mine = fakeRow(VALIDATOR_SETTINGS_KEY, TEST_ENVIRONMENT);
    await saveAntiHallucinationValidatorSettingsToDB({ mode: "observe", authorizedFacts: "Fait un", blockedAssertionRules: "Règle deux" });
    expect(mine).toEqual(fakeRow(VALIDATOR_SETTINGS_KEY, TEST_ENVIRONMENT));
    expect(getAntiHallucinationValidatorSettings()).toEqual(mine);
  });

  it("garde ce qu'une autre personne a changé ailleurs", async () => {
    await open();
    setFakeRow(VALIDATOR_SETTINGS_KEY, TEST_ENVIRONMENT, { ...stored, blockedAssertionRules: "Règle d'une collègue" });
    facts("Fait trois");
    await saveFromBar();
    expect(fakeRow(VALIDATOR_SETTINGS_KEY, TEST_ENVIRONMENT)).toEqual({ ...stored, authorizedFacts: "Fait trois", blockedAssertionRules: "Règle d'une collègue" });
  });

  it("demande avant de réinitialiser, puis montre la valeur de la production", async () => {
    setFakeRow(VALIDATOR_SETTINGS_KEY, "prod", { ...stored, authorizedFacts: "Fait de la production" });
    await open();
    const ask = async (reply: string) => {
      fireEvent.click(screen.getByRole("button", { name: "Réinitialiser" }));
      fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: reply }));
    };
    await ask("Annuler");
    expect(fakeDeletions()).toEqual([]);
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    await ask("Réinitialiser");
    await waitFor(() => expect(screen.getByLabelText("Faits autorisés")).toHaveValue("Fait de la production"));
    expect(fakeDeletions()).toEqual([{ key: VALIDATOR_SETTINGS_KEY, environment_id: TEST_ENVIRONMENT }]);
    expect(fakeWrites()).toEqual([]);
  });

  it("dit que les réglages n'ont pas été lus, sans donner de nombre", async () => {
    failFakeReads(() => true);
    renderAdmin(<OldValidatorPage />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Réglages non lus (lecture refusée).");
    expect(screen.getAllByText("Pas de mesure")).toHaveLength(2);
  });

  it("fusionne les listes sans doublon et relit la trace", async () => {
    await open();
    openFolds();
    localStorage.setItem("ava_pipeline_last_trace", JSON.stringify({ updatedAt: "2026-12-08T15:00:00Z", preTurnBrief: { allowed_knowledge: ["fait UN", "Fait du tour"], forbidden_topics: ["Sujet"], blocked_assertions: [] } }));
    const preview = within(screen.getByRole("region", { name: "Aperçu de la fusion" }));
    fireEvent.click(preview.getByRole("button", { name: "Rafraîchir" }));
    expect(preview.getByText(/Dernier tour observé/)).toBeInTheDocument();
    expect(preview.getByText("Fusion envoyée au validateur (3)")).toBeInTheDocument();
  });
});

describe("Anciennes mesures", () => {
  const turn = (over: object) => ({ role: "max", validation: { regenerated: false, finalStatus: "ok", attempts: 1, reports: [], ...over } });
  const session = (id: string, context_type: string, log: object[]) => ({ id, context_type, started_at: "2026-12-08T15:00:00Z", conversation_log: log });

  it("compte les tours, les régénérations et les fallbacks", async () => {
    setFakeTable("sessions", [session("abcdefgh-1", "public", [turn({ regenerated: true }), turn({ finalStatus: "fallback" })])]);
    renderAdmin(<OldMeasuresPage />);
    expect(await screen.findByText("abcdefgh…")).toBeInTheDocument();
    expect(screen.getAllByText("1 (50 %)")).toHaveLength(2);
    expect(screen.getByText("plus de 10 %")).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Inclure les sandboxes"));
    await waitFor(() => expect(screen.getByRole("button", { name: "Rafraîchir" })).toBeEnabled());
    expect(fakeOtherWrites()).toEqual([]);
  });

  it("n'affiche que la réponse du filtre choisi, même si l'ancienne arrive après", async () => {
    // One pending answer per read, given in the order the test wants.
    const reads: Array<{ sandbox: boolean; answer: (rows: object[]) => void }> = [];
    const from = vi.spyOn(fakeAdminClient, "from").mockImplementation(() => {
      let sandbox = true;
      const builder: Record<string, unknown> = {
        neq: () => { sandbox = false; return builder; },
        then: (done: (result: unknown) => void) => { reads.push({ sandbox, answer: (rows) => done({ data: rows, error: null }) }); },
      };
      for (const name of ["select", "order", "limit"]) builder[name] = () => builder;
      return builder;
    });
    try {
      renderAdmin(<OldMeasuresPage />);
      await waitFor(() => expect(reads).toHaveLength(1));
      await act(async () => reads[0].answer([session("public-01", "public", [turn({})])]));
      expect(screen.getByText("public-0…")).toBeInTheDocument();

      const box = screen.getByLabelText("Inclure les sandboxes");
      fireEvent.click(box);
      // The figures of the former filter leave at once.
      expect(screen.queryByText("public-0…")).toBeNull();
      expect(screen.getAllByText("Pas de mesure")).toHaveLength(4);
      expect(screen.getByRole("status")).toHaveTextContent("Chargement…");
      fireEvent.click(box);
      fireEvent.click(box);
      await waitFor(() => expect(reads.map(({ sandbox }) => sandbox)).toEqual([false, true, false, true]));
      await act(async () => reads[3].answer([session("sandbox-1", "sandbox", [turn({}), turn({})])]));
      expect(screen.getByText("sandbox-…")).toBeInTheDocument();
      await act(async () => reads[2].answer([session("public-01", "public", [turn({})])]));
      expect(screen.getByText("sandbox-…")).toBeInTheDocument();
      expect(screen.queryByText("public-0…")).toBeNull();
      expect(screen.getByRole("button", { name: "Rafraîchir" })).toBeEnabled();
    } finally { from.mockRestore(); }
  });

  it("ne donne pas de taux sans tour analysé", async () => {
    setFakeTable("sessions", [session("s1", "public", [{ role: "max", text: "Bonjour" }])]);
    renderAdmin(<OldMeasuresPage />);
    expect(await screen.findByText("Aucune de ces sessions ne contient de trace de validation.")).toBeInTheDocument();
    expect(screen.getAllByText("Pas de mesure")).toHaveLength(2);
  });

  it("dit une lecture impossible, sans montrer de zéro", async () => {
    failFake("sessions");
    renderAdmin(<OldMeasuresPage />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Sessions non lues (lecture refusée).");
    expect(screen.getAllByText("Pas de mesure")).toHaveLength(4);
  });
});
