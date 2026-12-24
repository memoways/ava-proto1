import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useNotionSync } from "@/components/admin/frame/useNotionSync";
import { resetFakeAdminClient } from "@/test/fakeAdminClient";
import { renderAdmin, TEST_ENVIRONMENT } from "@/test/adminPage";
import NotionSyncPage from "./NotionSyncPage";
import { NOTION_SYNC_WORDS } from "./NotionSyncWords";

vi.mock("@/integrations/supabase/client", async () => ({ supabase: (await import("@/test/fakeAdminClient")).fakeAdminClient }));
const toasts = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() }));
vi.mock("sonner", () => ({ toast: toasts }));

const Framed = () => <NotionSyncPage {...useNotionSync(() => {}, NOTION_SYNC_WORDS)} />;
const report = {
  characters_synced: 2, total_embeddings_in_db: 1240, latency_ms: 48200, rag_profile: "index-test", sync_errors: [] as string[], mapping_warnings: [] as object[],
  per_character: [
    { id: "e", name: "Emma", page_chars: 21000, chunks_created: 310, prompt_fields_filled: 9, summary_chars: 1200 },
    { id: "m", name: "Max Test", page_chars: 64000, chunks_created: 930, prompt_fields_filled: 11, summary_chars: 2400 },
  ],
};
/** No request leaves: the server function is this answer. */
const answer = (body: unknown, ok = true) => {
  const call = vi.fn(async (_url: string, _init: RequestInit) => ({ ok, json: async () => body, text: async () => String(body) }));
  vi.stubGlobal("fetch", call);
  return call;
};
const sent = (call: ReturnType<typeof answer>) => JSON.parse(String(call.mock.calls[0][1].body));
const launch = async (name: string) => {
  fireEvent.click(screen.getByRole("button", { name }));
  const question = await screen.findByRole("alertdialog");
  const text = question.textContent;
  fireEvent.click(within(question).getByRole("button", { name }));
  return text;
};

describe("Synchro Notion, nouvel admin", () => {
  beforeEach(() => { localStorage.clear(); vi.clearAllMocks(); resetFakeAdminClient(); });
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

  it("ne lance rien en s'ouvrant, et rien sans un oui", async () => {
    const call = answer(report);
    renderAdmin(<Framed />);
    expect(screen.getByText(/Base utilisée : Caractères AVA \(seule source\)/)).toBeInTheDocument();
    expect(screen.getByText(/Aucune synchronisation lancée depuis l’ouverture/)).toBeInTheDocument();
    for (const name of ["Mettre à jour les souvenirs", "Tout mettre à jour", "Reconstruire les souvenirs"]) {
      fireEvent.click(screen.getByRole("button", { name }));
      fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Annuler" }));
      await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    }
    expect(call).not.toHaveBeenCalled();
  });

  it.each([
    ["Mettre à jour les souvenirs", { mode: "rag_only", wipe_all: false }, "Les fiches ne changent pas"],
    ["Tout mettre à jour", { mode: "full", wipe_all: false }, "Les corrections faites ici dans les fiches de cet environnement sont perdues"],
    ["Reconstruire les souvenirs", { mode: "full", wipe_all: true }, "Les fiches de tous les personnages sont remplacées aussi"],
  ])("%s : même demande que l'admin actuel, conséquences dites", async (name, body, warning) => {
    const call = answer(report);
    renderAdmin(<Framed />);
    const question = await launch(name);
    expect(question).toContain(warning);
    expect(question).toContain("payant");
    expect(question).toContain("celles qui ne sont plus « En ligne » dans Notion sortent du jeu, production comprise");
    await screen.findByRole("table");
    expect(sent(call)).toMatchObject({ ...body, environment_id: TEST_ENVIRONMENT });
  });

  it("montre le rapport complet, Max d'abord", async () => {
    answer({ ...report, videos_synced: 87, video_sync_errors: [{ title: "Vidéo de test", error: "refus" }], mapping_warnings: [{ character: "Emma", field: "timeline", expected_notion_property: "Timeline", accepted_aliases: [], reason: "property_empty", message: "Message de test" }] });
    renderAdmin(<Framed />);
    await launch("Tout mettre à jour");
    const rows = within(await screen.findByRole("table")).getAllByRole("row").slice(1);
    expect(rows[0]).toHaveTextContent(/^MaxMax Test64.000 caractères930112.400 caractères$/);
    expect(screen.queryByText(/sur 10/)).toBeNull();
    const page = screen.getByTestId("notion-sync-page");
    for (const text of ["Total des souvenirs en base", "48,2 s", "Personnages traités : 2", "index-test", "Souvenirs et fiches", "1 champ Notion non récupéré", "propriété vide dans Notion", "Vidéo de test : refus", "Terminée, à vérifier"]) expect(page).toHaveTextContent(text);
    expect(toasts.warning).toHaveBeenCalledWith(expect.stringContaining("1 champ non récupéré"));
  });

  it("souvenirs seulement : les champs sont « non concernés », pas à zéro", async () => {
    answer({ ...report, per_character: [{ ...report.per_character[1], prompt_fields_filled: 0, summary_chars: 0 }] });
    renderAdmin(<Framed />);
    await launch("Mettre à jour les souvenirs");
    expect(within(await screen.findByRole("table")).getAllByText("non concerné")).toHaveLength(2);
  });

  it("dit les erreurs, un échec et un délai dépassé", async () => {
    answer({ ...report, sync_errors: ["Emma : refus"] });
    renderAdmin(<Framed />);
    await launch("Tout mettre à jour");
    expect(await screen.findByRole("alert")).toHaveTextContent("1 erreur pendant la synchronisation");
    answer("Notion refuse", false);
    await launch("Tout mettre à jour");
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Synchronisation échouée. Notion refuse"));
    cleanup();
    renderAdmin(<NotionSyncPage syncing={false} syncReport={{ error: "Timeout (>180s)" }} triggerSync={async () => {}} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Délai dépassé");
  });

  it("bloque les boutons pendant une synchronisation", () => {
    renderAdmin(<NotionSyncPage syncing syncReport={null} triggerSync={async () => {}} />);
    for (const name of ["Mettre à jour les souvenirs", "Tout mettre à jour", "Reconstruire les souvenirs"]) expect(screen.getByRole("button", { name })).toBeDisabled();
    expect(screen.getByRole("status")).toHaveTextContent("Synchronisation en cours");
  });
});
