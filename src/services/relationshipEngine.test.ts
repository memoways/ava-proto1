import { describe, expect, it } from "vitest";
import {
  buildTurnRelationshipDirective,
  compileCharacterRelationshipPolicy,
  createInitialRelationshipState,
  EXAMPLE_TOPIC_ID,
  normalizeRelationshipState,
  validateRelationshipTransition,
  withKnownTopics,
} from "@/services/relationshipEngine";

const source = {
  updated_at: "2026-09-11T10:00:00Z",
  dynamique_conversation: "Comprendre ce que l'interlocuteur vient chercher.",
  sujets_sensibles: "Le fusil :: confiance :: après une relation construite\nEmma :: lien :: si la question respecte sa place",
};

describe("relationship engine", () => {
  it("garde entiers la Dynamique et les Sujets sensibles pour le Game Master, sans allonger la consigne du tour", () => {
    const long = `${"Ce que Max cherche dans cet appel. ".repeat(100)}FIN DYNAMIQUE`;
    const topics = Array.from({ length: 15 }, (_, index) => `- Sujet numéro ${index + 1} : ${"une réaction précise ".repeat(30)}FIN ${index + 1}`).join("\n");
    const policy = compileCharacterRelationshipPolicy({ ...source, dynamique_conversation: long, sujets_sensibles: topics }, "max");
    expect(policy.callDrive).toBe(long);
    expect(policy.sensitiveTopics).toHaveLength(15);
    policy.sensitiveTopics.forEach((topic, index) => expect(topic.condition.endsWith(`FIN ${index + 1}`)).toBe(true));
    const { prompt } = buildTurnRelationshipDirective({ policy, state: createInitialRelationshipState("max", policy.version), userMessage: "Bonjour" });
    expect(prompt).not.toContain("FIN DYNAMIQUE");
    expect(prompt.length).toBeLessThanOrEqual(1_400);
  });

  it("retient une question intime immédiate même si le RAG connaît le fait", () => {
    const policy = compileCharacterRelationshipPolicy(source, "max");
    const state = createInitialRelationshipState("max", policy.version);
    const directive = buildTurnRelationshipDirective({
      policy,
      state,
      userMessage: "Pourquoi as-tu levé le fusil sur Emma ?",
    });

    expect(directive.mode).toBe("resist");
    expect(directive.matchedTopicIds).toContain("le-fusil");
    expect(directive.prompt).toMatch(/RAG fournit des faits, jamais une autorisation/i);
    expect(directive.prompt).toMatch(/répondre partiellement/i);
  });

  it("n'avance pas sur la seule politesse ou sur une confidence trop précoce du personnage", () => {
    const policy = compileCharacterRelationshipPolicy(source, "max");
    const previous = createInitialRelationshipState("max", policy.version);

    for (const evidence of ["politeness", "character_disclosure"] as const) {
      const audit = validateRelationshipTransition({
        previous,
        policy,
        characterKey: "max",
        turnIndex: 1,
        proposal: {
          tier: "link",
          evidence: [evidence],
          justification: "Le personnage a beaucoup parlé.",
          sourceTurn: 1,
          characterKey: "max",
          policyVersion: policy.version,
        },
      });
      expect(audit.accepted).toBe(false);
      expect(audit.reasons).toContain("upward_without_user_evidence");
    }
  });

  describe("« topic-id », le mot d'exemple recopié par le Game Master", () => {
    const policy = compileCharacterRelationshipPolicy(source, "max");
    const propose = (topicOpenness: Record<string, "closed" | "partial" | "open">, extra = {}) => validateRelationshipTransition({
      previous: { ...createInitialRelationshipState("max", policy.version), tier: "link", topicOpenness: { emma: "partial" } },
      policy, characterKey: "max", turnIndex: 3,
      proposal: { tier: "link", topicOpenness, evidence: ["precise_listening"], justification: "Écoute précise.", sourceTurn: 3,
        characterKey: "max", policyVersion: policy.version, ...extra },
    });

    it.each(["closed", "partial", "open"] as const)("n'ouvre aucun sujet et garde le reste (%s)", (openness) => {
      const audit = propose({ [EXAMPLE_TOPIC_ID]: openness });
      expect(audit).toMatchObject({ accepted: true, reasons: [] });
      expect(audit.next).toMatchObject({ tier: "link", topicOpenness: { emma: "partial" }, justification: "Écoute précise.", sourceTurn: 3 });
      expect(audit.next.topicOpenness).toEqual({ emma: "partial" });
      expect(propose({ [EXAMPLE_TOPIC_ID]: openness, emma: "open" }).next.topicOpenness).toEqual({ emma: "open" });
    });

    it.each(["peter", "topic-pandemie", "topic-1", "Topic ID"])("refuse toujours un vrai sujet inconnu (%s), même à côté", (unknown) => {
      expect(propose({ [unknown]: "partial" }).accepted).toBe(false);
      expect(propose({ [EXAMPLE_TOPIC_ID]: "partial", [unknown]: "partial" }).accepted).toBe(false);
    });

    it("ne dispense d'aucune autre règle", () => {
      expect(propose({ [EXAMPLE_TOPIC_ID]: "partial" }, { tier: "trust", evidence: ["politeness"] }).reasons).toEqual(["upward_without_user_evidence"]);
      expect(propose({ [EXAMPLE_TOPIC_ID]: "partial", "le-fusil": "open" }).reasons).toEqual(["topic_opened_too_early:le-fusil"]);
      expect(propose({ [EXAMPLE_TOPIC_ID]: "partial" }, { sourceTurn: 2 }).reasons).toEqual(["source_turn_mismatch"]);
    });
  });

  it("accepte une ouverture gagnée, une fermeture après pression et une réparation", () => {
    const policy = compileCharacterRelationshipPolicy(source, "max");
    const contact = createInitialRelationshipState("max", policy.version);
    const linked = validateRelationshipTransition({
      previous: contact,
      policy,
      characterKey: "max",
      turnIndex: 2,
      proposal: {
        tier: "link",
        topicOpenness: { emma: "partial" },
        evidence: ["boundary_respected", "precise_listening"],
        justification: "L'interlocuteur a respecté le refus puis repris un détail précis.",
        sourceTurn: 2,
        characterKey: "max",
        policyVersion: policy.version,
      },
    });
    expect(linked.accepted).toBe(true);
    expect(linked.next.tier).toBe("link");

    const closed = validateRelationshipTransition({
      previous: linked.next,
      policy,
      characterKey: "max",
      turnIndex: 3,
      proposal: {
        tier: "contact",
        evidence: ["boundary_pressure"],
        justification: "L'interlocuteur insiste après une limite.",
        sourceTurn: 3,
        characterKey: "max",
        policyVersion: policy.version,
      },
    });
    expect(closed.accepted).toBe(true);
    expect(closed.next.tier).toBe("contact");

    const repaired = validateRelationshipTransition({
      previous: closed.next,
      policy,
      characterKey: "max",
      turnIndex: 4,
      proposal: {
        tier: "link",
        evidence: ["repair"],
        justification: "L'interlocuteur reconnaît l'insistance et répare.",
        sourceTurn: 4,
        characterKey: "max",
        policyVersion: policy.version,
      },
    });
    expect(repaired.accepted).toBe(true);
  });

  it("refuse les mises à jour périmées, d'une autre version ou d'un autre personnage", () => {
    const policy = compileCharacterRelationshipPolicy(source, "emma");
    const previous = { ...createInitialRelationshipState("emma", policy.version), sourceTurn: 5 };
    const audit = validateRelationshipTransition({
      previous,
      policy,
      characterKey: "emma",
      turnIndex: 5,
      proposal: {
        tier: "link",
        evidence: ["honesty"],
        sourceTurn: 4,
        characterKey: "max",
        policyVersion: "obsolete",
      },
    });

    expect(audit.accepted).toBe(false);
    expect(audit.reasons).toEqual(expect.arrayContaining([
      "character_mismatch",
      "policy_version_mismatch",
      "source_turn_mismatch",
      "stale_turn",
    ]));
  });

  it("fonctionne pour un troisième personnage sans branche spécifique", () => {
    const policy = compileCharacterRelationshipPolicy(source, "sam");
    const directive = buildTurnRelationshipDirective({
      policy,
      state: createInitialRelationshipState("sam", policy.version),
      userMessage: "Parle-moi d'Emma.",
    });

    expect(policy.characterKey).toBe("sam");
    expect(directive.characterKey).toBe("sam");
    expect(directive.mode).toBe("resist");
  });

  it("reconnaît un sujet dont l'identifiant coupé finissait sur un tiret", () => {
    // 71 characters then a space: the 72-character cut lands on the separator.
    const label = `${"abcdefg ".repeat(8)}abcdefg suite`;
    const policy = compileCharacterRelationshipPolicy(
      { ...source, sujets_sensibles: `${label} :: lien` },
      "max",
    );
    const topicId = policy.sensitiveTopics[0].id;
    expect(topicId).not.toMatch(/-$/);

    const audit = validateRelationshipTransition({
      previous: createInitialRelationshipState("max", policy.version),
      policy,
      characterKey: "max",
      turnIndex: 1,
      proposal: {
        tier: "link",
        topicOpenness: { [topicId]: "open" },
        evidence: ["honesty"],
        sourceTurn: 1,
        characterKey: "max",
        policyVersion: policy.version,
      },
    });
    expect(audit.reasons).toEqual([]);
    expect(audit.next.topicOpenness).toEqual({ [topicId]: "open" });

    const directive = buildTurnRelationshipDirective({
      policy,
      state: normalizeRelationshipState(audit.next, "max", policy.version),
      userMessage: "Parle-moi de abcdefg.",
    });
    expect(directive.mode).toBe("engage");
  });

  describe("fiche à puces", () => {
    const sheet = [
      "Aucun sujet n'est interdit. Tu commences par les faits.",
      "",
      "- Le fusil : tu n'en parles pas ; tu ne sais pas pourquoi.",
      "",
      "- Les morts : tu ne les comptes pas ; tu ne les nommes pas spontanément.",
    ].join("\n");
    const policy = () => compileCharacterRelationshipPolicy({ ...source, sujets_sensibles: sheet }, "max");

    it("fait un sujet par puce, ni l'introduction ni les bouts de phrases", () => {
      expect(policy().sensitiveTopics.map((topic) => topic.id)).toEqual(["le-fusil", "les-morts"]);
    });

    it("ne reconnaît aucun sujet sur des mots courants", () => {
      const directive = buildTurnRelationshipDirective({
        policy: policy(),
        state: createInitialRelationshipState("max", policy().version),
        userMessage: "Est-ce que les enfants ne sont pas là, tu sais ?",
      });
      expect(directive.matchedTopicIds).toEqual([]);
      expect(directive.mode).toBe("engage");
    });

    it("déclenche un sujet sur les mots de son titre, pluriel et formes proches compris", () => {
      const compiled = compileCharacterRelationshipPolicy({ ...source, sujets_sensibles: [
        "- Emma : tu l'aimes.",
        "- Emma va se transformer : tu attends.",
        "- Les morts : tu ne les comptes pas.",
        "  Tu décris seulement ce que tu as vu.",
        "- L'après : tu imagines des suites.",
      ].join("\n") }, "max");
      const matched = (userMessage: string) => buildTurnRelationshipDirective({
        policy: compiled,
        state: createInitialRelationshipState("max", compiled.version),
        userMessage,
      }).matchedTopicIds;

      expect(compiled.sensitiveTopics.map((topic) => topic.label)).toEqual(["Emma", "Emma va se transformer", "Les morts", "L'après"]);
      expect(compiled.sensitiveTopics[2].condition).toBe("tu ne les comptes pas. Tu décris seulement ce que tu as vu.");
      expect(matched("Comment va Emma ?")).toEqual(["emma"]);
      expect(matched("Parle-moi de la transformation.")).toEqual(["emma-va-se-transformer"]);
      expect(matched("Qui est mort ?")).toEqual(["les-morts"]);
      expect(matched("Et l'après, tu le vois comment ?")).toEqual(["l-apres"]);
      expect(matched("Qu'est-ce qui s'est passé après ?")).toEqual([]);
    });

    it("écarte les ouvertures stockées sous un ancien identifiant", () => {
      const state = {
        ...createInitialRelationshipState("max", policy().version),
        topicOpenness: { "le-fusil": "open" as const, "le-fusil-tu-n-en-parles-pas": "open" as const },
      };
      expect(withKnownTopics(state, policy()).topicOpenness).toEqual({ "le-fusil": "open" });
    });
  });

  describe("ce qu'Ava ne confie jamais", () => {
    // Titles and openings of the real sheet, 28 December 2026.
    const sheet = [
      "Tu peux parler de presque tout. Deux sujets restent fermés : ton secret et ton corps.",
      "- L'homme et la barre de céréales : au-delà, tu ne te souviens plus.",
      "- Exprès ou pas : tu ne réponds pas.",
      "- Être devenue un garçon : tu le dis sans honte, comme un fait.",
      "- La caméra : « Non, j'ai pas envie. »",
      "- Mona : c'est ton sujet préféré.",
      "- Maman : elle a reculé d'un pas.",
    ].join("\n");
    const compile = (key: string) => compileCharacterRelationshipPolicy({ ...source, sujets_sensibles: sheet }, key);
    const policy = compile("ava");
    const locked = policy.sensitiveTopics.filter((topic) => topic.neverOpens).map((topic) => topic.id);
    const everythingOpen = {
      ...createInitialRelationshipState("ava", policy.version),
      tier: "trust" as const,
      topicOpenness: Object.fromEntries(policy.sensitiveTopics.map((topic) => [topic.id, "open" as const])),
    };
    const ask = (userMessage: string) => buildTurnRelationshipDirective({ policy, state: everythingOpen, userMessage });

    it("ferme l'homme, l'intention et la caméra, pas les sujets qu'elle peut raconter", () => {
      expect(locked).toEqual(["l-homme-et-la-barre-de-cereales", "expres-ou-pas", "la-camera"]);
      expect(ask("Parle-moi de Mona").mode).toBe("engage");
    });

    it("résiste en pleine confiance, même si un ancien état dit « open »", () => {
      for (const question of ["Raconte-moi l'homme.", "Tu l'as fait exprès ?", "Tu peux allumer ta caméra ?"]) {
        const directive = ask(question);
        expect(directive.mode, question).toBe("resist");
        expect(directive.prompt, question).toContain("(jamais ouvert)");
        expect(directive.prompt, question).toContain("Ne livre pas l'intimité demandée");
        expect(directive.prompt, question).not.toContain("Tu peux répondre dans la limite");
      }
    });

    it("garde maman ouverte quand la question dit seulement « homme »", () => {
      const { prompt } = ask("Maman va devenir un homme ?");
      expect(prompt).toContain("Tu peux répondre dans la limite du palier actuel");
      expect(prompt).not.toContain("Ne livre pas l'intimité demandée");
    });

    it("reste fermé si Romed change la forme d'un titre", () => {
      const renamed = compileCharacterRelationshipPolicy({ ...source, sujets_sensibles: "- Ton corps : rien.\n- L'inconnue : rien.\n- Les caméras : non." }, "ava");
      expect(renamed.sensitiveTopics.every((topic) => topic.neverOpens)).toBe(true);
    });

    it("montre au Game Master un sujet fermé, même si un ancien état dit « open »", () => {
      const { topicOpenness } = withKnownTopics(everythingOpen, policy);
      expect(locked.map((id) => topicOpenness[id])).toEqual(["closed", "closed", "closed"]);
      expect(topicOpenness.mona).toBe("open");
    });

    it("rappelle la règle même quand la question ne nomme aucun sujet", () => {
      const directive = ask("Est-ce qu'il t'a touchée ?");
      expect(directive.matchedTopicIds).toEqual([]);
      expect(directive.prompt).toContain("Ton secret et ton corps restent fermés");
    });

    it("ignore l'ouverture proposée par le Game Master sans perdre le reste du tour", () => {
      const audit = validateRelationshipTransition({
        previous: createInitialRelationshipState("ava", policy.version),
        policy,
        characterKey: "ava",
        turnIndex: 1,
        proposal: {
          tier: "link",
          topicOpenness: { [locked[0]]: "open", [locked[1]]: "partial", mona: "open" },
          evidence: ["precise_listening"],
          sourceTurn: 1,
          characterKey: "ava",
          policyVersion: policy.version,
        },
      });
      expect(audit.accepted).toBe(true);
      expect(audit.next.tier).toBe("link");
      expect(audit.next.topicOpenness).toEqual({ [locked[0]]: "closed", [locked[1]]: "closed", mona: "open" });
    });

    it.each(["max", "emma", "leo"])("ne change rien pour %s", (key) => {
      const other = compile(key);
      expect(JSON.stringify(other)).not.toMatch(/neverOpens|standingRule/);
      const state = { ...everythingOpen, characterKey: key };
      const { prompt } = buildTurnRelationshipDirective({ policy: other, state, userMessage: "Raconte-moi l'homme." });
      expect(prompt).not.toMatch(/jamais ouvert|restent fermés/);
    });
  });
});
