import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CHARACTER_KEYS, CHARACTER_NAMES, characterKeyOf } from "../../supabase/functions/_shared/characterKeys";
import { AVA_CHARACTER_REGISTRY } from "./characterRegistry";

describe("the characters the database and the functions accept", () => {
  it("are those of the game registry, under the same names", () => {
    expect(CHARACTER_NAMES).toEqual(Object.fromEntries(AVA_CHARACTER_REGISTRY.entries.map((entry) => [entry.key, entry.displayName])));
  });

  it("never turn an unknown key into a character", () => {
    expect([characterKeyOf("Max"), characterKeyOf("mona"), characterKeyOf("toString"), characterKeyOf(undefined)]).toEqual([null, null, null, null]);
  });

  it("are all four in the four widened checks", () => {
    const sql = readFileSync("supabase/migrations/20261230160000_characters_four_keys.sql", "utf8");
    const lists = [...sql.matchAll(/IN \(([^)]*)\)\)/g)].map(([, list]) => list.replace(/['\s]/g, "").split(","));
    expect(lists).toEqual([CHARACTER_KEYS, CHARACTER_KEYS, CHARACTER_KEYS, CHARACTER_KEYS]);
  });
});
