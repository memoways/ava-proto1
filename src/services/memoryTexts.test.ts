import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  profile: "voyage-4-realtime" as string | null,
  pages: [] as unknown[][],
  error: null as { message: string } | null,
  filters: [] as Array<[string, unknown]>,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => {
      if (table === "rag_index_state") {
        return { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: db.profile ? { active_profile: db.profile } : null }) }) }) };
      }
      const query = {
        select: () => query,
        ilike: () => query,
        eq: (column: string, value: unknown) => { db.filters.push([column, value]); return query; },
        order: () => query,
        range: async (from: number) => ({ data: db.error ? null : db.pages[from / 500] ?? [], error: db.error }),
      };
      return query;
    },
  },
}));

import { loadMemoryTexts, memoryTextsByRef } from "@/services/memoryTexts";

const unit = (heading: string, body: string, chunk_index = 0) => ({
  character_id: "max",
  chunk_index,
  content: `Personnage: Max | Partie ${chunk_index + 1}/9\n## Hier\n\n### ${heading}\n${body}`,
});

describe("memoryTextsByRef", () => {
  it("gives the text of a souvenir, without the synchronisation header", () => {
    const byRef = memoryTextsByRef([unit("SOUVENIR MAX J-1.11 — L'hôtel", "Quand : hier\nTu entres dans l'hôtel.")]);
    expect(byRef.get("max:J-1.11")).toEqual([
      { title: "SOUVENIR MAX J-1.11 — L'hôtel", period: "Hier", body: "Quand : hier\nTu entres dans l'hôtel." },
    ]);
  });

  it("keeps every fragment of one reference in page order and merges identical copies", () => {
    const second = unit("SOUVENIR MAX J-1.11 — L'hôtel (suite)", "La fin.", 4);
    const first = unit("SOUVENIR MAX J-1.11 — L'hôtel", "Le début.", 3);
    const byRef = memoryTextsByRef([second, first, first]);
    expect(byRef.get("max:J-1.11")?.map((fragment) => fragment.body)).toEqual(["Le début.", "La fin."]);
  });

  it("ignores a unit without a souvenir heading", () => {
    expect(memoryTextsByRef([{ character_id: "max", chunk_index: 0, content: "## Biographie\nTexte." }]).size).toBe(0);
  });
});

describe("loadMemoryTexts", () => {
  beforeEach(() => { db.profile = "voyage-4-realtime"; db.pages = []; db.error = null; db.filters = []; });

  it("reads the active profile, page after page", async () => {
    db.pages = [
      Array.from({ length: 500 }, (_, index) => unit(`SOUVENIR MAX J-2.${index}`, "x", index)),
      [unit("SOUVENIR EMMA J-1.02", "y")],
    ];
    const texts = await loadMemoryTexts();
    expect(texts.status === "ready" && texts.byRef.size).toBe(501);
    expect(db.filters).toContainEqual(["embedding_profile", "voyage-4-realtime"]);
  });

  it("says the read is empty when access rules answer zero rows without an error", async () => {
    expect(await loadMemoryTexts()).toEqual({ status: "empty" });
  });

  it("reports a refused read", async () => {
    db.error = { message: "permission denied" };
    expect(await loadMemoryTexts()).toEqual({ status: "unreadable", message: "permission denied" });
  });

  it("reads every profile when the index state is unknown", async () => {
    db.profile = null;
    db.pages = [[unit("SOUVENIR MAX J-1.11", "x")]];
    expect((await loadMemoryTexts()).status).toBe("ready");
    expect(db.filters).toEqual([]);
  });
});
