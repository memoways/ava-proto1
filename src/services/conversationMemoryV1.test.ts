import { describe, expect, it } from "vitest";
import {
  createEmptyConversationMemory,
  filterConversationMemoryForCharacter,
  formatConversationMemory,
  mergeConversationMemory,
  normalizeConversationMemory,
} from "./conversationMemoryV1";
import { selectOptimizedConversation } from "./conversationMemory";

describe("ConversationMemoryV1", () => {
  it("fusionne et déduplique un delta par tour", () => {
    const first = mergeConversationMemory(createEmptyConversationMemory(), {
      interlocutor: { name: "Alice", role: "médecin", traits: ["Elle conteste Max"] },
      userFacts: ["Elle a une sœur", "Elle a une sœur"],
      openThreads: ["Réparer avec Emma"],
      relationship: { depth: "fissure", trust: "ouverte", emotionalState: "tendue" },
      lastExchange: "Alice confronte Max à son contrôle.",
    }, 1, "max");
    const duplicate = mergeConversationMemory(first, { userFacts: ["Elle a une sœur"] }, 1, "max");

    expect(first.userFacts).toHaveLength(1);
    expect(first.interlocutor.name).toBe("Alice");
    expect(first.relationship.depth).toBe("fissure");
    expect(duplicate).toEqual(first);
  });

  it.each([
    ["max", "link", "ouverte"],
    ["max", "link", "fragile"],
    ["max", "trust", "neutre"],
    ["emma", "link", "ouverte"],
  ] as const)("sans relation dans le delta, garde celle de %s à l'identique (%s, %s)", (character, tier, trust) => {
    const before = mergeConversationMemory(createEmptyConversationMemory(), {
      relationship: { tier, trust, depth: "fissure", emotionalState: "tendue", topicOpenness: { mona: "partial" },
        justification: "franchise", evidence: ["honesty"], sourceTurn: 1, characterKey: character, policyVersion: "v1" },
    }, 1, character);
    const after = mergeConversationMemory(before, { userFacts: ["Elle a une sœur"] }, 2, character);

    expect(after.characterStates?.[character]?.relationship).toEqual(before.characterStates?.[character]?.relationship);
    expect(after.relationship).toEqual(before.relationship);
    expect(after.characterStates?.[character]?.userFacts).toHaveLength(1);
    expect(after.lastTurn).toBe(2);
  });

  it("ignore un delta retardé et ne fait jamais régresser la profondeur", () => {
    const deep = mergeConversationMemory(createEmptyConversationMemory(), {
      relationship: { depth: "verite", trust: "ouverte" },
      maxDisclosures: ["Max reconnaît avoir levé le fusil sur Emma"],
    }, 5, "max");
    const banal = mergeConversationMemory(deep, {
      relationship: { depth: "surface", emotionalState: "plus calme" },
      topics: ["météo"],
    }, 6, "max");
    const delayed = mergeConversationMemory(banal, {
      userFacts: ["Ce delta du tour quatre arrive en retard"],
    }, 4, "max");

    expect(banal.relationship.depth).toBe("verite");
    expect(delayed).toEqual(banal);
  });

  it("ignore les états invalides et borne le rendu", () => {
    const normalized = normalizeConversationMemory({ version: 99, lastTurn: -1, relationship: { depth: "wrong" } });
    const rendered = formatConversationMemory(normalized, 80);

    expect(normalized.version).toBe(4);
    expect(normalized.lastTurn).toBe(0);
    expect(rendered.length).toBeLessThanOrEqual(80);
  });

  it("borne la mémoire aux frontières d'éléments sans perdre l'état relationnel", () => {
    const facts = Array.from({ length: 20 }, (_, index) => `fait personnel explicite numéro ${index + 1} avec suffisamment de détails`);
    const memory = mergeConversationMemory(createEmptyConversationMemory(), {
      interlocutor: { name: "Alice", role: "médecin" },
      userFacts: facts,
      relationship: { depth: "verite", trust: "ouverte" },
      lastExchange: "Alice demande à Max d'assumer ce qu'il a fait.",
    }, 7, "max");
    const rendered = formatConversationMemory(memory, 420);

    expect(rendered.length).toBeLessThanOrEqual(420);
    expect(rendered).toContain("profondeur verite");
    expect(rendered).toContain("Dernier échange");
    expect(rendered).not.toContain("…");
  });

  it("quand la place manque, garde les révélations les plus récentes, dans l'ordre où elles ont été dites", () => {
    let memory = createEmptyConversationMemory();
    for (let turn = 1; turn <= 10; turn += 1) {
      memory = mergeConversationMemory(memory, { maxDisclosures: [`Révélation ${turn} ${"détail ".repeat(12)}`.trim()] }, turn, "max");
    }
    const sent = (text: string) => [...text.matchAll(/Révélation (\d+)/g)].map((match) => Number(match[1]));
    const short = sent(formatConversationMemory(memory, 600));
    expect(short.length).toBeGreaterThan(1);
    expect(short.length).toBeLessThan(10);
    expect(short).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].slice(-short.length));
    expect(sent(formatConversationMemory(memory))).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it("omet un ancien échange surdimensionné sans le couper quand le dernier tient", () => {
    const conversation = [
      { role: "user" as const, content: "u".repeat(700), timestamp: 1 },
      { role: "max" as const, content: "m".repeat(700), timestamp: 2 },
      { role: "user" as const, content: "court", timestamp: 3 },
      { role: "max" as const, content: "réponse", timestamp: 4 },
    ];
    expect(selectOptimizedConversation(conversation, 1_200).map((message) => message.content)).toEqual(["court", "réponse"]);
  });

  it("garde le dernier échange tronqué plutôt qu'aucun historique (latence, lot 3)", () => {
    const conversation = [
      { role: "user" as const, content: "u".repeat(700), timestamp: 1 },
      { role: "max" as const, content: "m".repeat(700), timestamp: 2 },
    ];
    const selected = selectOptimizedConversation(conversation, 1_200);
    expect(selected.map((message) => message.role)).toEqual(["user", "max"]);
    expect(selected.every((message) => message.content.length <= 600 && message.content.endsWith("…"))).toBe(true);
  });

  it("ne transmet pas à Emma une confidence privée faite à Max", () => {
    const memory = mergeConversationMemory(createEmptyConversationMemory(), {
      userFacts: ["Alice confie à Max qu'elle a falsifié le dossier."],
      lastExchange: "Alice demande à Max de garder le secret.",
    }, 4, "max");

    const emmaMemory = filterConversationMemoryForCharacter(memory, "emma");
    const rendered = formatConversationMemory(emmaMemory);

    expect(emmaMemory.userFacts).toEqual([]);
    expect(emmaMemory.lastExchange).toBeNull();
    expect(rendered).not.toContain("falsifié");
    expect(rendered).not.toContain("garder le secret");
  });

  it("ignore une promotion partagée : une confidence de conversation reste privée", () => {
    const memory = mergeConversationMemory(createEmptyConversationMemory(), {
      characterItems: [{
        text: "Alice a menti à Max sur le dossier.",
        sourceCharacter: "max",
        visibility: "shared",
        visibleTo: ["max", "emma"],
        provenance: "gm",
      }],
    }, 5, "max");

    const emmaMemory = filterConversationMemoryForCharacter(memory, "emma");

    expect(emmaMemory.characterItems).toEqual([]);
    expect(formatConversationMemory(emmaMemory)).not.toContain("menti");
  });

  it("attribue une mémoire au personnage du tour malgré l'identifiant proposé par le modèle", () => {
    const memory = mergeConversationMemory(createEmptyConversationMemory(), {
      characterItems: [{
        text: "Emma a confié cette information pendant son tour.",
        sourceCharacter: "max",
        visibility: "shared",
        visibleTo: ["max"],
        provenance: "gm",
      }],
    }, 6, "emma");

    expect(memory.characterItems[0]).toMatchObject({
      sourceCharacter: "emma",
      visibility: "private",
      visibleTo: ["emma"],
    });
    expect(filterConversationMemoryForCharacter(memory, "max").characterItems).toEqual([]);
    expect(filterConversationMemoryForCharacter(memory, "emma").characterItems).toHaveLength(1);
  });

  it("rend à Max sa propre mémoire après un passage par Emma", () => {
    const afterMax = mergeConversationMemory(createEmptyConversationMemory(), {
      interlocutor: { name: "Alice", role: "médecin" },
      userFacts: ["Alice cherche Ava avec Max"],
      lastExchange: "Alice promet de revenir vers Max.",
    }, 2, "max");
    const afterEmma = mergeConversationMemory(afterMax, {
      userFacts: ["Alice dit à Emma qu'elle a vu Léo"],
      lastExchange: "Emma refuse d'en dire plus.",
    }, 6, "emma");

    const maxMemory = filterConversationMemoryForCharacter(afterEmma, "max");
    const emmaMemory = filterConversationMemoryForCharacter(afterEmma, "emma");

    expect(maxMemory.interlocutor).toMatchObject({ name: "Alice", role: "médecin" });
    expect(maxMemory.userFacts.map((item) => item.text)).toEqual(["Alice cherche Ava avec Max"]);
    expect(maxMemory.lastExchange).toContain("revenir vers Max");
    expect(emmaMemory.interlocutor).toMatchObject({ name: "Alice", role: "médecin" });
    expect(emmaMemory.userFacts.map((item) => item.text)).toEqual(["Alice dit à Emma qu'elle a vu Léo"]);
    expect(emmaMemory.lastExchange).toContain("refuse d'en dire plus");
    expect(formatConversationMemory(maxMemory)).not.toContain("Léo");
    expect(formatConversationMemory(emmaMemory)).not.toContain("Ava avec Max");
  });
});
