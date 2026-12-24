// @vitest-environment node
import { readFileSync, writeFileSync } from "node:fs";
import { expect, it } from "vitest";
import { buildSettingFacts, FACTS_FILE } from "@/test/adminSettingFacts";

const facts = buildSettingFacts();
const text = `{\n${Object.entries(facts).map(([id, fact]) => `${JSON.stringify(id)}: ${JSON.stringify(fact)}`).join(",\n")}\n}\n`;
if (process.env.UPDATE_ADMIN_SEARCH) writeFileSync(FACTS_FILE, text);

it("les noms et les aides des réglages viennent de l'inventaire", () => {
  expect(readFileSync(FACTS_FILE, "utf8"), "inventaire modifié : relancer ce test avec UPDATE_ADMIN_SEARCH=1").toBe(text);
  expect(Object.keys(facts).length).toBeGreaterThan(480);
});
