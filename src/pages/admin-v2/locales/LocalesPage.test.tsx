import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeRow, fakeWrites, setFakeRow } from "@/test/fakeAdminSettings";
import { failFake, fakeOtherWrites, resetFakeAdminClient, setFakeTable } from "@/test/fakeAdminClient";
import { missingSettings, renderAdmin, saveBar, saveFromBar, TEST_ENVIRONMENT } from "@/test/adminPage";
import { getLocaleServices, getLocaleSettings, translationEditorLines, LOCALE_SERVICES_KEY, LOCALE_SETTINGS_KEY, saveLocaleServicesToDB, saveLocaleSettingsToDB } from "@/services/locale";
import { useLocalePublication } from "@/components/admin/locales/useLocalePublication";
import { sourceHash } from "@/services/locale/catalog";
import LocalesPage from "./LocalesPage";

vi.mock("@/integrations/supabase/client", async () => ({ supabase: (await import("@/test/fakeAdminClient")).fakeAdminClient }));

const row = (key: string) => fakeRow(key, TEST_ENVIRONMENT) as Record<string, unknown>;
const view = (name: string) => fireEvent.click(within(screen.getByRole("group", { name: "Partie de la page" })).getByRole("button", { name }));
const choose = (select: HTMLElement, text: string) =>
  fireEvent.change(select, { target: { value: [...(select as HTMLSelectElement).options].find((option) => option.text.startsWith(text))!.value } });

describe("Langues, nouvel admin", () => {
  beforeEach(async () => {
    localStorage.clear();
    resetFakeAdminClient();
    // Rows as the current admin writes them.
    setFakeRow(LOCALE_SETTINGS_KEY, TEST_ENVIRONMENT, getLocaleSettings());
    setFakeRow(LOCALE_SERVICES_KEY, TEST_ENVIRONMENT, getLocaleServices());
  });
  afterEach(cleanup);

  it("montre chaque réglage de l'inventaire, sans rien écrire", async () => {
    renderAdmin(<LocalesPage />);
    await screen.findByRole("group", { name: "Partie de la page" });
    view("Traduire");
    view("Écouter et parler");
    await screen.findByRole("textbox", { name: "Langue comprise par le jeu" });
    const page = screen.getByTestId("locales-page");
    // The four kinds of text are the names of the filter of « Traduire »; their fields need rows.
    expect(missingSettings("langues", page, (id) => id.startsWith("langues-traduction-") || id === "langues-voix-identifiant" || id === "langues-avatar-voix")).toEqual([]);
    for (const type of ["Écrans", "Répliques", "Questionnaire", "Vidéos"]) expect(page).toHaveTextContent(type);
    expect(fakeWrites()).toEqual([]);
    expect(fakeOtherWrites()).toEqual([]);
  });

  it("enregistre un statut comme l'admin actuel, et refuse « Publique » tant que des textes manquent", async () => {
    renderAdmin(<LocalesPage />);
    const status = await screen.findByRole("combobox", { name: /Qui peut jouer dans cette langue, Anglais/ });
    await waitFor(() => expect(status).not.toBeDisabled());
    expect([...(status as HTMLSelectElement).options].find((option) => /Publique/.test(option.text))!.disabled).toBe(true);
    choose(status, "Sandbox");
    await saveFromBar();
    const mine = row(LOCALE_SETTINGS_KEY);
    expect(mine.en).toBe("sandbox");
    await saveLocaleSettingsToDB({ ...getLocaleSettings(), en: "sandbox" });
    expect(row(LOCALE_SETTINGS_KEY)).toEqual(mine);
  });

  it("enregistre l'écoute comme l'admin actuel, en gardant ce qu'une autre personne a changé", async () => {
    renderAdmin(<LocalesPage />);
    await screen.findByRole("group", { name: "Partie de la page" });
    view("Écouter et parler");
    const language = await screen.findByRole("textbox", { name: "Langue comprise par le jeu" });
    fireEvent.change(language, { target: { value: "en-GB" } });
    // The change keeps its name and its language once another language is on screen.
    fireEvent.click(within(screen.getByRole("group", { name: "Langue réglée" })).getByRole("button", { name: "Allemand" }));
    fireEvent.click(within(await saveBar()).getByText(/Voir le changement|Voir les/));
    expect(await saveBar()).toHaveTextContent("Langue comprise par le jeu (Anglais)");
    expect(await saveBar()).toHaveTextContent("en-GB");
    const before = getLocaleServices();
    setFakeRow(LOCALE_SERVICES_KEY, TEST_ENVIRONMENT, { ...before, de: { ...before.de, stt: { ...before.de.stt, languageCode: "de-CH" } } });
    await saveFromBar();
    const mine = row(LOCALE_SERVICES_KEY);
    await saveLocaleServicesToDB({ ...before, en: { ...before.en, stt: { ...before.en.stt, languageCode: "en-GB" } }, de: { ...before.de, stt: { ...before.de.stt, languageCode: "de-CH" } } });
    expect(row(LOCALE_SERVICES_KEY)).toEqual(mine);
  });

  it("relit les traductions après une action groupée, sans attendre que « Traduire » soit ouvert", async () => {
    const result = { current: null as unknown as ReturnType<typeof useLocalePublication> };
    const Reader = () => { result.current = useLocalePublication(); return null; };
    renderAdmin(<Reader />);
    await waitFor(() => expect(result.current.translationRows).not.toBeNull());
    expect(result.current.publication.en?.ok).toBe(false);
    setFakeTable("translations_global", translationEditorLines([], "en").map(({ key, french }) => ({
      id: key, scope: "ui", entity_id: "ui", field: key, locale: "en", value: "text", status: "validated", source_text: french, source_hash: sourceHash(french), origin: "human",
    })));
    act(() => result.current.afterBulkAction());
    await waitFor(() => expect(result.current.publication.en?.ok).toBe(true));
    expect(result.current.translationsUnread).toBe(false);
    failFake("translations_global");
    act(() => result.current.afterBulkAction());
    await waitFor(() => expect(result.current.translationsUnread).toBe(true));
  });
});
