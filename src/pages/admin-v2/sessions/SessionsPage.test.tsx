import { useState } from "react";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionRow } from "@/components/admin/sessions/sessionTypes";
import { failFake, fakeOtherWrites, resetFakeAdminClient, setFakeTable } from "@/test/fakeAdminClient";
import { missingSettings, openFolds, renderAdmin, saveBar, saveFromBar } from "@/test/adminPage";
import SessionsPage from "./SessionsPage";

vi.mock("@/integrations/supabase/client", async () => ({ supabase: (await import("@/test/fakeAdminClient")).fakeAdminClient }));
const { toast, prepare, download } = vi.hoisted(() => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() }, prepare: vi.fn(), download: vi.fn(),
}));
vi.mock("sonner", () => ({ toast }));
vi.mock("@/services/sessionMarkdownDownload", () => ({ prepareSessionsMarkdown: prepare, downloadSessionMarkdown: download }));

const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const talk = [
  { role: "user", content: "Question inventée ?", timestamp: "2026-05-01T10:00:00Z", turnNumber: 1 },
  { role: "max", content: "Réponse inventée.", timestamp: "2026-05-01T10:00:03Z", turnNumber: 1 },
];
const row = (n: number, over: Partial<SessionRow> = {}): SessionRow => ({
  id: id(n), name: `Essai ${n}`, admin_note: null, started_at: `2026-05-0${n}T10:00:00Z`, ended_at: `2026-05-0${n}T10:05:00Z`, duration_seconds: 300,
  status: "ended", end_reason: "user_end_experience", environment_id: "sandbox-ulrich", context_type: "sandbox", conversation_log: talk, gm_log: [],
  account_type: "public", questionnaire_responses: null, diagnostic_trace_enabled: true, trust_level: 2, ...over,
} as unknown as SessionRow);
const three = () => [row(3, { environment_id: "prod" } as Partial<SessionRow>), row(2), row(1)];

let refreshes = 0;
function Page({ rows, error, open }: { rows: SessionRow[]; error: string | null; open: string | null }) {
  const [opened, setOpened] = useState(open);
  return <SessionsPage sessions={rows} loadError={error} selectedSessionId={opened} onSelectSession={setOpened} onRefresh={() => { refreshes += 1; }} />;
}
const show = ({ rows = three(), error = null, open = null }: { rows?: SessionRow[]; error?: string | null; open?: string | null } = {}) => {
  setFakeTable("sessions", rows as unknown as Record<string, unknown>[]);
  return renderAdmin(<Page rows={rows} error={error} open={open} />);
};
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const names = () => screen.getAllByRole("link").filter((link) => link.dataset.session).map((link) => link.querySelector("strong")?.textContent);
const check = (n: number) => fireEvent.click(screen.getByRole("checkbox", { name: new RegExp(`Essai ${n},`) }));
const settled = () => waitFor(() => expect(screen.queryByText(/Lecture des mesures/)).toBeNull());
const writes = (table: string) => fakeOtherWrites().filter((write) => write.table === table);

beforeEach(() => { resetFakeAdminClient(); refreshes = 0; vi.clearAllMocks(); });

describe("Parties : la page", () => {
  it("montre tous les réglages de l’inventaire et n’écrit rien en s’ouvrant", async () => {
    show({ open: id(2) });
    await settled();
    fireEvent.click(button("Renommer"));
    fireEvent.click(button("Note"));
    openFolds();
    await waitFor(() => expect(missingSettings("parties", screen.getByTestId("sessions-page"))).toEqual([]));
    expect(fakeOtherWrites()).toEqual([]);
  });

  it("dit quand la liste n’a pas pu être lue, sans annoncer zéro partie", () => {
    show({ rows: [], error: "délai dépassé" });
    expect(screen.getByRole("alert")).toHaveTextContent("Les parties n’ont pas pu être lues. délai dépassé");
    expect(screen.queryByText("Aucune partie enregistrée.")).toBeNull();
    expect(screen.queryByText(/affichées sur/)).toBeNull();
  });

  it("dit quand les mesures d’une partie n’ont pas pu être lues", async () => {
    failFake("voice_turn_events", "accès refusé");
    show({ open: id(2) });
    expect(await screen.findByText(/Des mesures manquent/)).toBeVisible();
    expect(screen.getAllByText(/lecture refusée \(accès refusé\)/)[0]).toBeVisible();
    expect(screen.getByText("Réponse inventée.")).toBeVisible();
  });
});

describe("Parties : la liste", () => {
  it("filtre, cherche, et dit qu’aucune partie ne correspond", () => {
    show();
    expect(names()).toEqual(["Essai 3", "Essai 2", "Essai 1"]);
    fireEvent.change(screen.getByLabelText("Environnement"), { target: { value: "prod" } });
    expect(names()).toEqual(["Essai 3"]);
    expect(screen.getByText("0 sélectionnée(s) · 1 affichées sur 3")).toBeVisible();
    fireEvent.change(screen.getByLabelText("Rechercher"), { target: { value: "introuvable" } });
    expect(screen.getByText("Aucune partie ne correspond à ces filtres.")).toBeVisible();
    fireEvent.click(button("Effacer les filtres"));
    expect(names()).toHaveLength(3);
  });

  it("se parcourt au clavier et rend la main sur la partie quittée", async () => {
    show();
    const links = screen.getAllByRole("link").filter((link) => link.dataset.session);
    links[0].focus();
    fireEvent.keyDown(links[0], { key: "ArrowDown" });
    expect(links[1]).toHaveFocus();
    fireEvent.keyDown(links[1], { key: "End" });
    expect(links[2]).toHaveFocus();
    fireEvent.click(links[2]);
    expect(await screen.findByRole("heading", { name: "Essai 1" })).toBeVisible();
    await settled();
    fireEvent.click(button("‹ Retour à la liste"));
    await waitFor(() => expect(document.activeElement).toHaveAttribute("data-session", id(1)));
  });

  it("prépare puis télécharge l’export, et compare la sélection", async () => {
    prepare.mockResolvedValue({ blob: new Blob(["x"]), filename: "parties.md", warningCount: 0 });
    show();
    check(1);
    check(2);
    fireEvent.click(button("Exporter en Markdown"));
    fireEvent.click(await screen.findByRole("button", { name: "Télécharger Markdown" }));
    await waitFor(() => expect(download).toHaveBeenCalledWith(expect.any(Blob), "parties.md"));
    expect(prepare.mock.calls[0][0].map((session: SessionRow) => session.id)).toEqual([id(2), id(1)]);
    fireEvent.click(button("Comparer (2)"));
    expect(within(screen.getByRole("region", { name: "Comparaison des parties" })).getAllByRole("columnheader").map((cell) => cell.textContent)).toEqual(["Essai 2", "Essai 1"]);
  });
});

describe("Parties : suppression", () => {
  it("demande avant d’effacer, et n’efface rien si on renonce", async () => {
    show();
    fireEvent.click(screen.getByRole("checkbox", { name: "Tout sélectionner" }));
    fireEvent.click(button("Supprimer la sélection"));
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent("Supprimer 3 parties ?");
    expect(dialog).toHaveTextContent("Dont 1 de la production.");
    fireEvent.click(within(dialog).getByRole("button", { name: "Annuler" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(fakeOtherWrites()).toEqual([]);
  });

  it("efface la sélection après accord et relit la liste", async () => {
    show();
    check(1);
    check(2);
    fireEvent.click(button("Supprimer la sélection"));
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Supprimer" }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("2 parties supprimées"));
    expect(writes("sessions")).toMatchObject([{ op: "delete", filters: [["id", [id(2), id(1)]]] }]);
    expect(refreshes).toBe(1);
  });

  it("dit qu’une partie n’a pas été effacée quand la base ne rend rien", async () => {
    const rows = three();
    show({ rows, open: id(2) });
    setFakeTable("sessions", []);
    await settled();
    fireEvent.click(button("Supprimer"));
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Supprimer" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(expect.stringContaining("1 partie non supprimée"), expect.anything()));
    expect(toast.success).not.toHaveBeenCalled();
    expect(screen.getByRole("heading", { name: "Essai 2" })).toBeVisible();
  });
});

describe("Parties : nom, note et question gardée", () => {
  const edit = async (action: string, field: RegExp, value: string) => {
    await settled();
    fireEvent.click(button(action));
    fireEvent.change(screen.getByRole("textbox", { name: field }), { target: { value } });
  };

  it("enregistre le nom comme l’admin classique", async () => {
    show({ open: id(2) });
    await edit("Renommer", /Nom de la partie/, "Essai renommé");
    await saveFromBar();
    expect(writes("sessions")).toMatchObject([{ op: "update", value: { name: "Essai renommé" }, filters: [["id", id(2)]] }]);
    expect(toast.success).toHaveBeenCalledWith("Nom mis à jour");
  });

  it("ne remplace pas sans demander la note écrite entre-temps par quelqu’un d’autre", async () => {
    show({ open: id(2) });
    await edit("Note", /Note sur la partie/, "Ma note");
    setFakeTable("sessions", [{ ...row(2), admin_note: "Note d’un collègue" } as unknown as Record<string, unknown>]);
    fireEvent.click(within(await saveBar()).getByRole("button", { name: "Enregistrer" }));
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog).toHaveTextContent("Note d’un collègue");
    fireEvent.click(within(dialog).getByRole("button", { name: "Annuler" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(writes("sessions")).toEqual([]);
    expect(screen.getByRole("textbox", { name: /Note sur la partie/ })).toHaveValue("Ma note");
    fireEvent.click(within(await saveBar()).getByRole("button", { name: "Enregistrer" }));
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Remplacer" }));
    await waitFor(() => expect(writes("sessions")).toMatchObject([{ op: "update", value: { admin_note: "Ma note" } }]));
  });

  it("garde le brouillon et dit le refus quand l’enregistrement échoue", async () => {
    show({ open: id(2) });
    await edit("Renommer", /Nom de la partie/, "Essai refusé");
    failFake("sessions", "droits insuffisants");
    fireEvent.click(within(await saveBar()).getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(screen.getByRole("textbox", { name: /Nom de la partie/ })).toHaveValue("Essai refusé");
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("garde une question pour le laboratoire", async () => {
    show({ open: id(2) });
    await settled();
    openFolds();
    const pin = await screen.findByRole("switch", { name: /Garder cette question/ });
    await waitFor(() => expect(pin).toBeEnabled());
    fireEvent.click(pin);
    await waitFor(() => expect(writes("rag_lab_pinned_questions")).toMatchObject([{ op: "insert", value: { session_id: id(2), question: "Question inventée ?" } }]));
  });

  it("mène aux traces et aux latences de cette partie, dans le nouvel admin", async () => {
    show({ open: id(2) });
    await settled();
    expect(screen.getByRole("link", { name: "Voir latences" })).toHaveAttribute("href", expect.stringMatching(new RegExp(`^/admin/.*[?]session=${id(2)}$`)));
    expect(screen.getByRole("link", { name: "Analyser les tours" })).toHaveAttribute("href", expect.stringMatching(new RegExp(`^/admin/.*[?]session=${id(2)}$`)));
  });
});
