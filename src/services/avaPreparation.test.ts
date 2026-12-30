import { describe, expect, it } from "vitest";
import { characterRecallGreeting, characterRecoveryLine, hasScriptedLines, scriptedCharacterSources } from "@/services/characterConversationContinuity";
import { AVA_CHARACTER_REGISTRY } from "@/services/characterRegistry";
import type { ConversationMessage } from "@/types";

const said = (content: string): ConversationMessage => ({ role: "ava", content, timestamp: 1 });

describe("Ava and her scripted lines", () => {
  it("is accepted by the game, like Léo, each with their own lines", () => {
    expect(AVA_CHARACTER_REGISTRY.entries.filter(({ availability }) => availability === "active").map(({ key }) => key)).toEqual(["max", "emma", "ava", "leo"]);
    expect(hasScriptedLines("ava")).toBe(true);
    expect(hasScriptedLines("leo")).toBe(true);
  });

  it("recalls and recovers in Ava's own words, never with another name", () => {
    const history = [said("Tu es là ?")];
    // Ava's own informal lines, not the neutral « Allô ? ».
    expect(characterRecoveryLine("ava", history)).toMatch(/Tu (redis|peux redire|recommences|disais)|tu as dit/);
    expect(characterRecallGreeting("ava", history, "C'est qui ?")).toMatch(/Ava|Me revoilà/);
    const all = scriptedCharacterSources("ava", "C'est qui ?");
    expect(all).toContain("C'est qui ?");
    expect(all).toContain("C’est bien Ava. Reprenons.");
    expect(all.join(" ")).not.toMatch(/Max|Emma|Léo|forêt/);
  });
});
