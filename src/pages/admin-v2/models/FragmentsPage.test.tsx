import { useEffect } from "react";
import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useEmbeddings } from "@/components/admin/frame/useEmbeddings";
import { failFake, fakeOtherWrites, resetFakeAdminClient, setFakeTable } from "@/test/fakeAdminClient";
import { renderAdmin } from "@/test/adminPage";
import FragmentsPage from "./FragmentsPage";

vi.mock("@/integrations/supabase/client", async () => ({ supabase: (await import("@/test/fakeAdminClient")).fakeAdminClient }));

function Page() {
  const { loadEmbeddings, ...view } = useEmbeddings({ counted: true });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void loadEmbeddings(); }, []);
  return <FragmentsPage {...view} />;
}
const rows = (count: number) => Array.from({ length: count }, (_, i) => ({ id: `0000000${i % 10}-${i}`, source_table: i % 2 ? "lore" : "characters", source_id: `source-${i}`, content: `Texte de test ${i} ${"long ".repeat(40)}fin`, created_at: null }));

describe("Fragments, nouvel admin", () => {
  beforeEach(() => { localStorage.clear(); resetFakeAdminClient(); });
  afterEach(cleanup);

  it("dit combien de textes ne sont pas montrés, filtre et ouvre un texte", async () => {
    setFakeTable("embeddings", rows(230));
    renderAdmin(<Page />);
    expect(await screen.findByText(/230 textes dans la base, les 200 plus récents sont ici/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "lore (100)" }));
    const list = screen.getByRole("list", { name: "Textes de l’index" });
    expect(within(list).getAllByRole("button")).toHaveLength(100);
    const detail = screen.getByRole("region", { name: "Détail du texte" });
    expect(detail).toHaveTextContent("Choisissez un texte");
    fireEvent.click(within(list).getAllByRole("button")[0]);
    expect(detail).toHaveTextContent(/Texte de test 1 .*fin/);
    expect(detail).toHaveTextContent("Date inconnue");
    expect(fakeOtherWrites()).toEqual([]);
  });

  it("ne présente pas une lecture refusée comme un index vide", async () => {
    failFake("embeddings", "accès refusé");
    renderAdmin(<Page />);
    expect(await screen.findByRole("alert")).toHaveTextContent(/accès refusé/);
    expect(screen.queryByText("Aucun texte dans l’index.")).toBeNull();
  });
});
