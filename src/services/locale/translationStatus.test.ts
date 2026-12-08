import { beforeEach, describe, expect, it, vi } from "vitest";

/** A one-table fake of the database: filters, update, and writes that may be ignored or refused. */
const db = vi.hoisted(() => ({
  rows: [] as Record<string, unknown>[],
  updates: [] as Record<string, unknown>[],
  ignore: new Set<string>(),
  writeError: null as unknown,
}));
vi.mock("@/integrations/supabase/client", () => {
  const from = () => {
    const filters: ((row: Record<string, unknown>) => boolean)[] = [];
    let patch: Record<string, unknown> | null = null;
    const builder = {
      select: () => builder,
      eq: (column: string, value: unknown) => { filters.push((row) => row[column] === value); return builder; },
      in: (column: string, values: unknown[]) => { filters.push((row) => values.includes(row[column])); return builder; },
      update: (next: Record<string, unknown>) => { patch = next; return builder; },
      then: (resolve: (value: unknown) => unknown) => {
        const found = db.rows.filter((row) => filters.every((keep) => keep(row)));
        if (!patch) return Promise.resolve({ data: found.map((row) => ({ ...row })), error: null }).then(resolve);
        db.updates.push(patch);
        if (!db.writeError) for (const row of found) if (!db.ignore.has(row.field as string)) Object.assign(row, patch);
        return Promise.resolve({ error: db.writeError }).then(resolve);
      },
    };
    return builder;
  };
  return { supabase: { from } };
});

import { UI_TEXT_KEYS } from "./catalog";
import { draftRow, setTranslationStatuses, type TranslationRow } from "./translations";

const row = (key: (typeof UI_TEXT_KEYS)[number]): TranslationRow => draftRow({ key, locale: "en", value: `EN ${key}`, origin: "llm" });

function stored(rows: TranslationRow[]) {
  db.rows = rows.map((item) => ({ ...item }));
}

describe("bulk review and validation (lot M3c)", () => {
  beforeEach(() => {
    db.rows = [];
    db.updates = [];
    db.ignore = new Set();
    db.writeError = null;
  });

  it("validates the whole catalogue and rereads every status", async () => {
    const rows = UI_TEXT_KEYS.map(row);
    stored(rows);
    const result = await setTranslationStatuses(rows, "validated", "admin");
    expect(result.failed).toEqual([]);
    expect(result.confirmed).toHaveLength(UI_TEXT_KEYS.length);
    expect(db.rows.every((item) => item.status === "validated" && item.reviewed_by === "admin" && item.validated_by === "admin")).toBe(true);
  });

  it("keeps who reviewed a text when validating it", async () => {
    const reviewed = { ...row("welcome.start"), status: "reviewed" as const, reviewed_by: "romed", reviewed_at: "2026-12-08T10:00:00Z" };
    stored([reviewed]);
    await setTranslationStatuses([reviewed], "validated", "admin");
    expect(db.rows[0]).toMatchObject({ status: "validated", reviewed_by: "romed", validated_by: "admin" });
  });

  it("reports a status the database did not keep, never assumes it saved", async () => {
    const rows = [row("welcome.start"), row("welcome.resume")];
    stored(rows);
    db.ignore.add("welcome.resume");
    const result = await setTranslationStatuses(rows, "reviewed", "admin");
    expect(result.confirmed.map((item) => item.field)).toEqual(["welcome.start"]);
    expect(result.failed).toEqual([{ key: "welcome.resume", reason: "statut non enregistré" }]);
  });

  it("leaves a stale text and one changed since it was shown", async () => {
    const stale = { ...row("welcome.start"), source_hash: "old" };
    const shown = row("welcome.resume");
    stored([stale, { ...shown, value: "Edited by someone else" }]);
    const result = await setTranslationStatuses([stale, shown], "validated", "admin");
    expect(result.confirmed).toEqual([]);
    expect(result.failed.map((item) => item.key)).toEqual(["welcome.start", "welcome.resume"]);
    expect(db.updates).toEqual([]);
  });

  it("raises the database's refusal when nothing was saved", async () => {
    const rows = [row("welcome.start")];
    stored(rows);
    db.writeError = new Error("permission denied");
    await expect(setTranslationStatuses(rows, "reviewed", "admin")).rejects.toThrow("permission denied");
  });
});
