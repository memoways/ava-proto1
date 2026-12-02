import { describe, expect, it } from "vitest";
import type { ConversationMessage } from "@/types";
import {
  CHARACTER_NO_TRANSFER_INSTRUCTIONS,
  continueCancelledPlayerTurn,
  hasSpokenWithCharacter,
  sliceConversationForCharacter,
  tagSpokenWith,
} from "./characterConversation";

const log: ConversationMessage[] = [
  tagSpokenWith({ role: "max", content: "Allô ?", timestamp: 1 }, "max"),
  tagSpokenWith({ role: "user", content: "Salut Max", timestamp: 2 }, "max"),
  tagSpokenWith({ role: "max", content: "Je t'écoute.", timestamp: 3 }, "max"),
  tagSpokenWith({ role: "emma", content: "Oui ?", timestamp: 4 }, "emma"),
  tagSpokenWith({ role: "user", content: "Bonjour Emma", timestamp: 5 }, "emma"),
  tagSpokenWith({ role: "emma", content: "Je ne savais pas que tu appelais.", timestamp: 6 }, "emma"),
  tagSpokenWith({ role: "user", content: "On se souvient ?", timestamp: 7 }, "max"),
  tagSpokenWith({ role: "max", content: "Oui, tu m'avais dit salut.", timestamp: 8 }, "max"),
];

describe("characterConversation", () => {
  it("ne demande jamais au personnage de passer la ligne", () => {
    expect(CHARACTER_NO_TRANSFER_INSTRUCTIONS).toContain("ne propose jamais de passer la ligne");
    expect(CHARACTER_NO_TRANSFER_INSTRUCTIONS).toContain("le joueur choisit lui-même qui appeler");
  });
  it("isole l'historique de chaque personnage, y compris au retour vers Max", () => {
    expect(sliceConversationForCharacter(log, "max").map((message) => message.content)).toEqual([
      "Allô ?",
      "Salut Max",
      "Je t'écoute.",
      "On se souvient ?",
      "Oui, tu m'avais dit salut.",
    ]);
    expect(sliceConversationForCharacter(log, "emma").map((message) => message.content)).toEqual([
      "Oui ?",
      "Bonjour Emma",
      "Je ne savais pas que tu appelais.",
    ]);
    expect(hasSpokenWithCharacter(log, "emma")).toBe(true);
  });

  it("écarte d'une reprise une ancienne réponse qui inverse explicitement l'identité", () => {
    const contaminated = [
      ...log,
      tagSpokenWith({ role: "emma", content: "Non, je suis Max, ton compagnon.", timestamp: 9 }, "emma"),
      tagSpokenWith({ role: "emma", content: "Max m'a parlé de la montagne.", timestamp: 10 }, "emma"),
    ];

    expect(sliceConversationForCharacter(contaminated, "emma").map((message) => message.content)).toContain(
      "Max m'a parlé de la montagne.",
    );
    expect(sliceConversationForCharacter(contaminated, "emma").map((message) => message.content)).not.toContain(
      "Non, je suis Max, ton compagnon.",
    );
  });

  it("n'attribue pas silencieusement un ancien message sans identité", () => {
    const unattributed = [{ role: "assistant", content: "Allô ?", timestamp: 1 }] as unknown as ConversationMessage[];

    expect(sliceConversationForCharacter(unattributed, "max")).toEqual([]);
    expect(sliceConversationForCharacter(unattributed, "emma")).toEqual([]);
    expect(hasSpokenWithCharacter(unattributed, "max")).toBe(false);
    expect(hasSpokenWithCharacter(unattributed, "emma")).toBe(false);
  });
});

describe("continueCancelledPlayerTurn", () => {
  const user = (content: string, timestamp: number): ConversationMessage => ({ role: "user", content, timestamp });
  const opening: ConversationMessage = { role: "max", content: "Bonjour, qu'est-ce qui t'amène ?", timestamp: 1 };

  it("continues the cancelled message instead of opening a second turn", () => {
    const messages = [opening, user("Je sais pas peut-être que vous le savez, mais", 10)];
    const result = continueCancelledPlayerTurn(messages, 10, "la police est débordée");
    expect(result?.text).toBe("Je sais pas peut-être que vous le savez, mais la police est débordée");
    expect(result?.messages).toEqual([opening]);
  });

  it("does nothing without a cancelled turn, or when a reply follows it", () => {
    const messages = [opening, user("Bonjour", 10)];
    expect(continueCancelledPlayerTurn(messages, null, "suite")).toBeNull();
    expect(continueCancelledPlayerTurn(messages, 99, "suite")).toBeNull();
    const answered = [...messages, { role: "max" as const, content: "Oui ?", timestamp: 11 }];
    expect(continueCancelledPlayerTurn(answered, 10, "suite")).toBeNull();
  });
});
