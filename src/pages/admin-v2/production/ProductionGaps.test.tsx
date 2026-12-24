import { readFileSync, writeFileSync } from "node:fs";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SHOWN_ADMIN_V2_PAGES } from "@/services/adminV2Menu";
import { buildSettingSources, SOURCES_FILE } from "@/test/adminSettingSources";
import { PAGES_WITH_GAPS } from "./pages";
import { ProductionGaps } from "./ProductionGaps";

/** Only `select` and filters exist: any write would throw. */
const db = vi.hoisted(() => ({ rows: [] as unknown[], reads: 0 }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => ({ select: () => {
  db.reads += 1;
  const query = Object.assign(Promise.resolve({ data: db.rows, error: null }), { in: () => query });
  return query;
} }) } }));

const sources = buildSettingSources();
const text = `{\n${Object.entries(sources).map(([page, list]) => `${JSON.stringify(page)}: [\n${list.map((one) => JSON.stringify(one)).join(",\n")}\n]`).join(",\n")}\n}\n`;
if (process.env.UPDATE_ADMIN_SEARCH) writeFileSync(SOURCES_FILE, text);

const show = (page = "appel") => render(<MemoryRouter><ProductionGaps page={page} environment="sandbox-benoit" /></MemoryRouter>);

beforeEach(() => { db.rows = []; db.reads = 0; });
afterEach(cleanup);

describe("« Différent de la production »", () => {
  it("connaît tous les réglages propres à un environnement", () => {
    expect(readFileSync(SOURCES_FILE, "utf8"), "inventaire modifié : relancer ce test avec UPDATE_ADMIN_SEARCH=1").toBe(text);
    expect([...PAGES_WITH_GAPS].sort()).toEqual(Object.keys(sources).sort());
    for (const page of PAGES_WITH_GAPS) expect(SHOWN_ADMIN_V2_PAGES.map(({ id }) => id)).toContain(page);
  });

  it("ne lit rien avant qu'on le demande, puis liste les écarts sans rien écrire", async () => {
    db.rows = [
      { key: "ava_gameplay_settings", environment_id: "prod", value: { TIMEOUT_SECONDS: 300 } },
      { key: "ava_gameplay_settings", environment_id: "sandbox-benoit", value: { TIMEOUT_SECONDS: 420, VOICE_STREAMED_LLM: true, INCONNU: 1 } },
    ];
    show();
    expect(db.reads).toBe(0);
    expect(screen.queryByTestId("production-gaps")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Différent de la production ?" }));
    expect(await screen.findByText("1 réglage différent de la production.")).toBeInTheDocument();
    const row = within(screen.getAllByRole("row")[1]);
    expect(row.getAllByRole("cell").map((cell) => cell.textContent)).toEqual(["420", "300"]);
    // Named on « Modes de test »: listed there. Named nowhere: never silent.
    expect(screen.queryByText(/VOICE_STREAMED_LLM/)).toBeNull();
    expect(screen.getByText(/INCONNU/)).toBeInTheDocument();
  });

  it("une lecture vide ne veut pas dire « aucun écart »", async () => {
    show();
    fireEvent.click(screen.getByRole("button"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Comparaison impossible");
    expect(screen.queryByText(/Aucun réglage de cette page/)).toBeNull();
  });
});
