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
  setTranslationStatus: service.setStatus,
}));
vi.mock("@/services/locale/translationDrafts", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/services/locale/translationDrafts")>()),
  generateTranslationDrafts: vi.fn(),
}));

import { draftRow } from "@/services/locale";
import TranslationsPanel from "./TranslationsPanel";

describe("TranslationsPanel (Expérience › Langues, part 3)", () => {
  beforeEach(() => {
    service.load.mockReset();
    service.save.mockClear();
    service.setStatus.mockReset();
  });

  it("shows French beside the language, with counts and states", async () => {
    service.load.mockResolvedValue([
      { ...draftRow({ key: "welcome.start", locale: "en", environmentId: "prod", value: "Start", origin: "human" }), status: "validated" },
      { ...draftRow({ key: "welcome.resume", locale: "en", environmentId: "prod", value: "Resume", origin: "llm" }), source_hash: "old", source_text: "Reprendre" },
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
    expect(screen.getByText(/Brouillons LLM \(\d+ manquants, coût estimé (< 0,01|0,0\d) \$\)/).closest("button")).toBeEnabled();
  });

  it("saves an edited text as a draft with its French source", async () => {
    service.load.mockResolvedValue([]);
    render(<TranslationsPanel />);
    const title = await screen.findByLabelText("Traduction anglais : welcome.title");
    fireEvent.change(title, { target: { value: "Where is Ava?" } });
    fireEvent.click(screen.getByText("Enregistrer (1)").closest("button")!);
    await waitFor(() => expect(service.save).toHaveBeenCalledTimes(1));
    expect(service.save.mock.calls[0][0]).toEqual([
      expect.objectContaining({ field: "welcome.title", value: "Where is Ava?", status: "draft", origin: "human", source_text: "Où est Ava ?", environment_id: "prod" }),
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
    service.load.mockRejectedValue({ code: "PGRST205", message: "Could not find the table 'public.translations' in the schema cache" });
    render(<TranslationsPanel />);
    expect(await screen.findByRole("status")).toHaveTextContent("migration du lot M3a");
  });
});
