import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const service = vi.hoisted(() => ({
  load: vi.fn(),
  save: vi.fn(async (rows: unknown[]) => rows),
  setStatus: vi.fn(),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { auth: { getUser: vi.fn(async () => ({ data: { user: { id: "admin" } } })) } },
}));
vi.mock("@/services/locale", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/services/locale")>()),
  loadTranslationRowsForAdmin: service.load,
  saveTranslationDrafts: service.save,
  setTranslationStatuses: service.setStatus,
}));
vi.mock("@/services/locale/translationDrafts", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/services/locale/translationDrafts")>()),
  generateTranslationDrafts: vi.fn(),
}));

import { draftRow } from "@/services/locale";
import TranslationsPanel from "./TranslationsPanel";

describe("TranslationsPanel (Diffusion › Langues, part 3)", () => {
  beforeEach(() => {
    service.load.mockReset();
    service.save.mockClear();
    service.setStatus.mockReset();
  });

  it("shows French beside the language, with counts and states", async () => {
    service.load.mockResolvedValue([
      { ...draftRow({ key: "welcome.start", locale: "en", value: "Start", origin: "human" }), status: "validated" },
      { ...draftRow({ key: "welcome.resume", locale: "en", value: "Resume", origin: "llm" }), source_hash: "old", source_text: "Reprendre" },
    ]);
    render(<TranslationsPanel />);
    const start = await screen.findByTestId("translation-welcome.start");
    expect(within(start).getByText("Commencer")).toBeInTheDocument();
    expect(within(start).getByDisplayValue("Start")).toBeInTheDocument();
    expect(within(start).getByText("Validé")).toBeInTheDocument();
    const resume = screen.getByTestId("translation-welcome.resume");
    expect(within(resume).getByText("Périmé")).toBeInTheDocument();
    expect(within(resume).getByText("Traduit depuis : « Reprendre »")).toBeInTheDocument();
    expect(within(resume).getByText("Valider").closest("button")).toBeDisabled();
    expect(screen.getByTestId("translations-counts").textContent).toMatch(/1 validés, 0 relus, 1 brouillons, \d+ manquants, 1 périmés/);
    // Whole catalogue (lot M3b), in batches: still a few cents at most.
    expect(screen.getByText(/Brouillons IA \(\d+ manquants, coût estimé (< 0,01|0,0\d) \$\)/).closest("button")).toBeEnabled();
  });

  it("saves an edited text as a draft with its French source", async () => {
    service.load.mockResolvedValue([]);
    render(<TranslationsPanel />);
    const title = await screen.findByLabelText("Traduction anglais : welcome.title");
    fireEvent.change(title, { target: { value: "Where is Ava?" } });
    fireEvent.click(screen.getByText("Enregistrer (1)").closest("button")!);
    await waitFor(() => expect(service.save).toHaveBeenCalledTimes(1));
    expect(service.save.mock.calls[0][0]).toEqual([
      expect.objectContaining({ field: "welcome.title", value: "Where is Ava?", status: "draft", origin: "human", source_text: "Où est Ava ?" }),
    ]);
  });

  it("imports a reviewer file as drafts only (origin import)", async () => {
    service.load.mockResolvedValue([]);
    render(<TranslationsPanel />);
    await screen.findByTestId("translation-welcome.start");
    const file = new File(["clé,écran,français,traduction,statut\nwelcome.start,Accueil,Commencer,Start,Validé\n"], "en.csv", { type: "text/csv" });
    fireEvent.change(screen.getByLabelText("Fichier de traductions à importer"), { target: { files: [file] } });
    await waitFor(() => expect(service.save).toHaveBeenCalledTimes(1));
    expect(service.save.mock.calls[0][0]).toEqual([
      expect.objectContaining({ field: "welcome.start", value: "Start", status: "draft", origin: "import" }),
    ]);
  });

  it("says the migration is missing instead of failing", async () => {
    service.load.mockRejectedValue({ code: "PGRST205", message: "Could not find the table 'public.translations_global' in the schema cache" });
    render(<TranslationsPanel />);
    expect(await screen.findByRole("status")).toHaveTextContent("Les traductions sont introuvables dans cette base");
  });

  it("says a translation holds for every environment", async () => {
    service.load.mockResolvedValue([]);
    render(<TranslationsPanel />);
    expect(await screen.findByText("Une traduction vaut pour toutes les sandboxes et la production")).toBeInTheDocument();
    expect(screen.queryByText(/héritée de production/)).not.toBeInTheDocument();
  });

  const draft = (key: "welcome.start" | "welcome.resume" | "welcome.title", value: string) => draftRow({ key, locale: "en", value, origin: "llm" });

  it("validates the filtered selection after confirming how many, then reloads from the database", async () => {
    const rows = [draft("welcome.start", "Start"), draft("welcome.resume", "Resume"), { ...draft("welcome.title", "Where is Ava?"), status: "validated" as const }];
    service.load.mockResolvedValue(rows);
    service.setStatus.mockResolvedValue({ confirmed: rows.slice(0, 2), failed: [] });
    const onRowsChange = vi.fn();
    render(<TranslationsPanel onRowsChange={onRowsChange} />);
    fireEvent.click((await screen.findByText("Valider la sélection (2)")).closest("button")!);
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent("Valider 2 texte(s) en anglais ?");
    expect(service.setStatus).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByText("Confirmer"));
    await waitFor(() => expect(service.load).toHaveBeenCalledTimes(2));
    expect(service.setStatus).toHaveBeenCalledWith(expect.arrayContaining([rows[0], rows[1]]), "validated", "admin");
    expect(service.setStatus.mock.calls[0][0]).toHaveLength(2);
    expect(onRowsChange).toHaveBeenLastCalledWith(rows);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("acts only on the lines the filters show", async () => {
    service.load.mockResolvedValue([draft("welcome.start", "Start"), draft("welcome.resume", "Resume")]);
    render(<TranslationsPanel />);
    await screen.findByText("Marquer relu la sélection (2)");
    fireEvent.change(screen.getByLabelText("Rechercher"), { target: { value: "welcome.resume" } });
    expect(screen.getByText("Marquer relu la sélection (1)")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Traduction anglais : welcome.resume"), { target: { value: "Go on" } });
    expect(screen.getByText("Marquer relu la sélection (0)").closest("button")).toBeDisabled();
  });

  it("keeps on screen what was not saved", async () => {
    service.load.mockResolvedValue([draft("welcome.start", "Start"), draft("welcome.resume", "Resume")]);
    service.setStatus.mockResolvedValue({ confirmed: [{}], failed: [{ key: "welcome.resume", reason: "statut non enregistré" }] });
    render(<TranslationsPanel />);
    fireEvent.click((await screen.findByText("Marquer relu la sélection (2)")).closest("button")!);
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByText("Confirmer"));
    expect(await screen.findByRole("alert")).toHaveTextContent("1 sur 2 enregistré(s) « relu » ; 1 en échec, dont « welcome.resume » : statut non enregistré.");
  });
});
