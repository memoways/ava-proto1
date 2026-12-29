import { describe, expect, it } from "vitest";
import {
  createEmptyConversationMemory,
  ESTABLISHED_MEMORY_MAX_CHARS,
  CONVERSATION_MEMORY_MAX_CHARS,
  ESTABLISHED_MEMORY_TITLE,
  formatConversationMemory,
  formatConversationMemoryForPrompt,
  formatEstablishedConversationFacts,
  isStoryCharacterName,
  mergeConversationMemory,
  normalizeConversationMemory,
  playerNamesHimself,
  resolveInterlocutorName,
  stripIdentifierText,
} from "./conversationMemoryV1";
import { buildOptimizedPromptAssembly, formatSessionSummaryForPrompt, OPTIMIZED_V3_LIMITS, SESSION_SUMMARY_TITLE } from "@/agents/maxOptimizedPromptCompiler";
import { makeCanonicalPresentFixture } from "@/agents/__fixtures__/canonicalPresentFixture";

/** S5 lot 2 — long calls keep the player's name, status, promises and confided facts. */
describe("mémoire des appels longs (S5 lot 2)", () => {
  describe("point 1 — prénom protégé", () => {
    it("refuse le nom d'un personnage de l'histoire comme prénom du joueur (cas e019831f, tour 6)", () => {
      const named = mergeConversationMemory(createEmptyConversationMemory(), { interlocutor: { name: "Romed", role: "bénévole" } }, 1, "max",
        { playerMessage: "Bonjour, je m'appelle Romed, je suis bénévole." });
      const turn6 = mergeConversationMemory(named, { interlocutor: { name: "Max" } }, 6, "max", { playerMessage: "Max, écoute-moi." });
      expect(turn6.interlocutor).toMatchObject({ name: "Romed", role: "bénévole" });
      expect(turn6.lastTurn).toBe(6);
    });

    it.each(["Max", "Emma", "Ava", "Léo", "Leo", "Mona", "max lorenzo"])("%s n'est jamais pris, même en premier", (name) => {
      expect(isStoryCharacterName(name)).toBe(true);
      const memory = mergeConversationMemory(createEmptyConversationMemory(), { interlocutor: { name } }, 1, "emma", { playerMessage: `je m'appelle ${name}` });
      expect(memory.interlocutor.name).toBeNull();
    });

    it.each(["Romed", "Benoît", "Anne", "Philippe", "Maxime", "Emmanuel"])("%s reste un prénom de joueur possible", (name) => {
      expect(isStoryCharacterName(name)).toBe(false);
    });

    it("un prénom posé ne change pas sur la seule déduction du Game Master", () => {
      const named = mergeConversationMemory(createEmptyConversationMemory(), { interlocutor: { name: "Romed" } }, 1, "max");
      const guessed = mergeConversationMemory(named, { interlocutor: { name: "Romain" } }, 2, "max", { playerMessage: "Romain m'a dit de t'appeler." });
      expect(guessed.interlocutor.name).toBe("Romed");
    });

    it.each([
      "Non, je m'appelle Romain.",
      "Mon prénom c'est Romain, pas Romed.",
      "Appelle-moi Romain.",
      "Moi, c'est Romain.",
      "On m’appelle Romain.",
      "Je suis Romain, je te l'ai dit.",
    ])("la correction explicite du joueur change le prénom : « %s »", (playerMessage) => {
      const named = mergeConversationMemory(createEmptyConversationMemory(), { interlocutor: { name: "Romed" } }, 1, "max");
      const corrected = mergeConversationMemory(named, { interlocutor: { name: "Romain" } }, 2, "max", { playerMessage });
      expect(corrected.interlocutor.name).toBe("Romain");
    });

    it("un nom complété garde le prénom ; un nom raccourci ne l'efface pas", () => {
      expect(resolveInterlocutorName("Romed", "Romed Dupont")).toBe("Romed Dupont");
      expect(resolveInterlocutorName("Romed Dupont", "Romed")).toBe("Romed Dupont");
      expect(resolveInterlocutorName("Benoît", "benoit")).toBe("Benoît");
      expect(resolveInterlocutorName(null, "")).toBeNull();
    });

    it("« je suis bénévole » n'est pas une correction de prénom", () => {
      expect(playerNamesHimself("Je suis bénévole à la cellule.", "Romain")).toBe(false);
    });
  });

  describe("point 4 — identifiants écartés", () => {
    it.each(["max_thread_ycrgkl", "maxDisclosures.emma_transformation_fear", "max_disclosure_611831."])("%s n'entre pas en mémoire", (text) => {
      expect(stripIdentifierText(text)).toBe("");
      const memory = mergeConversationMemory(createEmptyConversationMemory(), { openThreads: [text, "La suite avec Emma reste indécise."], maxDisclosures: [text] }, 1, "max");
      expect(memory.openThreads.map((item) => item.text)).toEqual(["La suite avec Emma reste indécise."]);
      expect(memory.maxDisclosures).toEqual([]);
    });

    it("garde la phrase et retire l'identifiant collé devant", () => {
      expect(stripIdentifierText("max_disclosure_611831 — Je ne suis pas monté avec un fusil à moi.")).toBe("Je ne suis pas monté avec un fusil à moi.");
      expect(stripIdentifierText("Léo a tiré sur Karine.")).toBe("Léo a tiré sur Karine.");
      expect(stripIdentifierText("Mona est au camp.")).toBe("Mona est au camp.");
    });

    it("nettoie aussi une mémoire déjà enregistrée, à la lecture", () => {
      const memory = normalizeConversationMemory({
        ...createEmptyConversationMemory(), lastTurn: 3,
        openThreads: [{ id: "a", text: "max_thread_ycrgkl", sourceTurn: 2 }, { id: "b", text: "La peur de Max reste ouverte.", sourceTurn: 3 }],
      });
      expect(formatConversationMemory(memory)).not.toContain("max_thread");
      expect(memory.openThreads).toHaveLength(1);
    });
  });

  describe("point 2 — faits établis jamais coupés", () => {
    const longMemory = () => {
      let memory = mergeConversationMemory(createEmptyConversationMemory(), {
        interlocutor: { name: "Romed", role: "bénévole de la cellule d'écoute" },
        userFacts: ["Le joueur a perdu son frère l'an dernier."],
        commitments: ["Le joueur appelle Emma puis rappellera Max."],
      }, 1, "max");
      for (let turn = 2; turn <= 26; turn += 1) {
        memory = mergeConversationMemory(memory, {
          maxDisclosures: [`Révélation numéro ${turn} de Max sur la nuit au chalet, longue et détaillée pour remplir la mémoire.`],
          openThreads: [`Fil ouvert numéro ${turn} sur la culpabilité de Max face à la famille.`],
          topics: [`sujet ${turn}`],
        }, turn, "max");
      }
      return memory;
    };

    it("prénom, statut, promesses et faits confiés en tête, hors de la limite, sans redite", () => {
      const sent = formatConversationMemoryForPrompt(longMemory(), "Max");
      const [head] = sent.split("\nRelation :");
      expect(head.startsWith(ESTABLISHED_MEMORY_TITLE)).toBe(true);
      expect(head).toContain("Interlocuteur : Romed — bénévole de la cellule d'écoute.");
      expect(head).toContain("Le joueur appelle Emma puis rappellera Max.");
      expect(head).toContain("Le joueur a perdu son frère l'an dernier.");
      expect(head.indexOf("Décisions ou promesses")).toBeLessThan(head.indexOf("Faits confiés"));
      expect(sent.match(/Interlocuteur :/g)).toHaveLength(1);
      expect(sent.match(/rappellera Max/g)).toHaveLength(1);
      const rest = sent.slice(head.length + 1);
      expect(rest.length).toBeLessThanOrEqual(CONVERSATION_MEMORY_MAX_CHARS);
      expect(rest).toContain("Révélation numéro 26");
    });

    it("le bloc est borné ; ce qui n'y tient pas reste dans le reste de la mémoire, du plus ancien au plus récent", () => {
      let memory = mergeConversationMemory(createEmptyConversationMemory(), { interlocutor: { name: "Romed" } }, 1, "max");
      for (let turn = 2; turn <= 13; turn += 1) {
        memory = mergeConversationMemory(memory, { userFacts: [`Fait confié numéro ${turn} par le joueur, avec assez de détails pour peser dans le budget.`] }, turn, "max");
      }
      const block = formatEstablishedConversationFacts(memory);
      expect(block.text.length).toBeLessThanOrEqual(ESTABLISHED_MEMORY_MAX_CHARS);
      expect(block.text).toContain("numéro 2 ");
      expect(block.text).not.toContain("numéro 13 ");
      const sent = formatConversationMemoryForPrompt(memory, "Max");
      expect(sent).toContain("numéro 13 ");
      expect(sent.match(/numéro 2 /g)).toHaveLength(1);
    });

    it("mémoire vide : aucun bloc", () => {
      expect(formatConversationMemoryForPrompt(createEmptyConversationMemory(), "Max")).toBe("");
      expect(formatEstablishedConversationFacts(createEmptyConversationMemory()).text).toBe("");
    });

    it("le prompt optimized_v3 reçoit le bloc entier, même quand la mémoire est pleine", () => {
      const sheet = makeCanonicalPresentFixture("max");
      const trace = buildOptimizedPromptAssembly({ character: sheet, characterName: sheet.name!, userMessage: "Tu te souviens de ce que je t'ai promis ?", historyChars: 1_200, conversationMemory: longMemory() });
      const memory = trace.injectedSections.find((section) => section.key === "conversation_memory")!;
      expect(memory.content.startsWith(ESTABLISHED_MEMORY_TITLE)).toBe(true);
      expect(memory.content).toContain("rappellera Max");
      expect(memory.content).toContain("perdu son frère");
      expect(memory.content.length).toBeLessThanOrEqual(OPTIMIZED_V3_LIMITS.memoryChars + OPTIMIZED_V3_LIMITS.establishedMemoryChars);
    });
  });

  describe("point 3 — résumé de session envoyé (décision d'Ulrich)", () => {
    const summary = `- Faits : le joueur a dit à Max de ne pas se faire de reproches. ${"Max a raconté la nuit au chalet, le fusil et la grange. ".repeat(20)}`;

    it("le résumé suit la mémoire, borné à 800 caractères, coupé à une phrase", () => {
      const sheet = makeCanonicalPresentFixture("max");
      const memory = mergeConversationMemory(createEmptyConversationMemory(), { interlocutor: { name: "Romed" } }, 1, "max");
      const trace = buildOptimizedPromptAssembly({ character: sheet, characterName: sheet.name!, userMessage: "Et maintenant ?", historyChars: 1_200, conversationMemory: memory, sessionSummary: summary });
      const keys = trace.injectedSections.map((section) => section.key);
      expect(keys.indexOf("session_summary")).toBe(keys.indexOf("conversation_memory") + 1);
      const sent = trace.injectedSections.find((section) => section.key === "session_summary")!.content;
      expect(sent).toBe(formatSessionSummaryForPrompt(summary));
      expect(sent.length).toBeLessThanOrEqual(OPTIMIZED_V3_LIMITS.sessionSummaryChars);
      expect(sent).toContain("ne pas se faire de reproches");
      expect(sent.endsWith(".")).toBe(true);
      expect(trace.finalSystemPrompt).toContain(`# ${SESSION_SUMMARY_TITLE}`);
    });

    it("sans résumé, aucune section", () => {
      const sheet = makeCanonicalPresentFixture("emma");
      const trace = buildOptimizedPromptAssembly({ character: sheet, characterName: sheet.name!, userMessage: "Bonjour", historyChars: 0 });
      expect(trace.injectedSections.some((section) => section.key === "session_summary")).toBe(false);
      expect(trace.budget?.sections.find((section) => section.key === "session_summary")?.omissionReason).toBe("section_vide");
    });
  });
});
