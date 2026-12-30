import { describe, expect, it } from "vitest";
import {
  buildQuestionnaireProps,
  CONVERSATIONAL_TITLE_MAX,
  conversationalScore,
  CONVERSATIONAL_SCORE_COLUMNS,
  isProgressiveQuestionnaire,
  QUESTIONNAIRE_COLUMNS,
  questionnaireSessionId,
  resolveNotionProperties,
} from "../../supabase/functions/_shared/questionnaireNotionProps";
import {
  buildProgressQuestionnaire,
  buildSessionContext,
  CONVERSATIONAL_DIMENSIONS,
  emptyDimensionAnswer,
  emptyQuickChoices,
} from "./conversationalQuestionnaire";
import type { QuestionnaireConversationalData } from "@/types";

/**
 * Columns of « Questionnaire AVA » after the 27.11.2026 cleanup (Notion task
 * « Mise à jour questionnaire »), named as after lot 6 (no « PRD4 » or
 * « Conv » prefix). The code must write nothing else.
 */
const NOTION_COLUMNS = new Set([
  "Nom", "Session ID", "Date soumission",
  "Statut questionnaire", "Dernière étape", "Version du questionnaire",
  "Âge", "Familiarité interactif",
  "Démarrage note", "Démarrage note IA", "Démarrage verbatim",
  "Interface note", "Interface note IA", "Interface verbatim",
  "Personnages note", "Personnages note IA", "Personnages verbatim",
  "Immersion note", "Immersion note IA", "Immersion verbatim",
  "Technique note", "Technique note IA", "Technique verbatim",
  "Global note", "Global note IA", "Bilan verbatim", "Durée ressentie", "Recommandation",
  "Contexte d'usage", "Avis global",
  "Synthèse", "Email", "Veut des nouvelles", "Accepte d'être recontacté",
  "Film vu avant", "Durée de session (s)", "Nombre de répliques", "Temps de réponse moyen (ms)",
  "Temps de réponse max (ms)", "Ancien : durée de parole participant (s)", "Ancien : durée de parole Max (s)", "Erreurs micro",
  "Raison de fin", "Rappel du film affiché", "Rappel du film passé", "Transcription disponible",
  "Appareil", "Mode d'appel", "Personnages appelés", "Passages Max ↔ Emma", "Langue",
]);

const context = () => buildSessionContext({
  sessionId: "abcdef1234", film: "rappel", teaserSeen: true, teaserSkipped: false, startingCharacter: "max",
  conversation: [
    { role: "max", content: "Salut", timestamp: 1 },
    { role: "user", content: "Emma ?", timestamp: 2 },
    { role: "emma", content: "Oui", timestamp: 3 },
  ],
  watchedVideos: [], durationSeconds: 420, turnLatenciesMs: [1200, 1800], micErrors: 1, handsFree: true,
  endReason: "timer", deviceClass: "smartphone", callMode: "tts", avatarFallback: false,
  roleProfile: null, posture: null,
});

function conversational(scores: Record<string, unknown>): QuestionnaireConversationalData {
  const dimensions = Object.fromEntries(CONVERSATIONAL_DIMENSIONS.map((key) => [key, {
    ...emptyDimensionAnswer(`Q ${key}`),
    answer: `Réponse ${key}`,
    score: key in scores ? scores[key] : null,
    score_source: key in scores && scores[key] != null ? "touch" : null,
  }])) as QuestionnaireConversationalData["dimensions"];
  dimensions.immersion.follow_up = { question: "Qu'est-ce qui vous a marqué ?", answer: "Un silence" };
  dimensions.immersion.score_comment = "plutôt bien";
  return {
    version: "conversational-v2",
    status: "completed",
    started_at: "2026-11-08T09:55:00.000Z",
    last_step: 6,
    submitted_at: "2026-11-08T10:00:00.000Z",
    dimensions,
    choices: emptyQuickChoices(),
    summary: { text: "Synthèse validée", edited_by_user: true, validated_at: "2026-11-08T10:00:00.000Z" },
    consent: { transcript_storage: true, contact_email: "a@b.ch", opt_in_updates: true, opt_in_feedback: false },
    session_context: context(),
  };
}

const unknownColumns = (props: Record<string, unknown>) => Object.keys(props).filter((key) => !NOTION_COLUMNS.has(key));

describe("sync-questionnaire — conversational-v2", () => {
  it("une note null ou 0 n'écrit rien : la cellule reste vide", () => {
    const props = buildQuestionnaireProps({ sessionId: "abcdef1234",
      questionnaire: conversational({ start_role: 4, interface: 0, immersion: null, wrap_up: 5 }) as never });
    expect(props["Démarrage note"]).toEqual({ number: 4 });
    expect(props["Global note"]).toEqual({ number: 5 });
    for (const column of ["Interface note", "Immersion note", "Personnages note", "Technique note"]) {
      expect(props).not.toHaveProperty(column);
    }
    expect(Object.values(CONVERSATIONAL_SCORE_COLUMNS).some((column) => (props[column] as { number?: number })?.number === 0)).toBe(false);
  });

  it("écrit le suivi, la fin et le contexte de session dans les colonnes de la base nettoyée", () => {
    const props = buildQuestionnaireProps({ sessionId: "abcdef1234", questionnaire: conversational({}) as never });
    expect(props).toMatchObject({
      "Nom": { title: [{ text: { content: "08.11.2026 10:55 · Smartphone · « Réponse wrap_up » · abcdef12" } }] },
      "Session ID": { rich_text: [{ text: { content: "abcdef1234" } }] },
      "Date soumission": { date: { start: "2026-11-08T10:00:00.000Z" } },
      "Statut questionnaire": { select: { name: "Complété" } },
      "Dernière étape": { number: 6 },
      "Version du questionnaire": { select: { name: "conversational-v2" } },
      "Synthèse": { rich_text: [{ text: { content: "Synthèse validée" } }] },
      "Email": { email: "a@b.ch" },
      "Veut des nouvelles": { checkbox: true },
      "Accepte d'être recontacté": { checkbox: false },
      "Film vu avant": { select: { name: "Oui" } },
      "Rappel du film affiché": { checkbox: true },
      "Durée de session (s)": { number: 420 },
      "Nombre de répliques": { number: 1 },
      "Temps de réponse moyen (ms)": { number: 1500 },
      "Temps de réponse max (ms)": { number: 1800 },
      "Erreurs micro": { number: 1 },
      "Raison de fin": { rich_text: [{ text: { content: "timer" } }] },
      "Appareil": { select: { name: "Smartphone" } },
      "Mode d'appel": { select: { name: "Voix seule" } },
      "Personnages appelés": { multi_select: [{ name: "Max" }, { name: "Emma" }] },
      "Passages Max ↔ Emma": { number: 1 },
    });
    expect(unknownColumns(props)).toEqual([]);
  });

  it("nomme les quatre personnages appelés et ignore une clé inconnue", () => {
    const sent = conversational({}) as unknown as { session_context: Record<string, unknown> };
    sent.session_context = { ...sent.session_context, characters_called: ["ava", "leo", "max", "mona"] };
    const props = buildQuestionnaireProps({ sessionId: "abcdef1234", questionnaire: sent as never });
    expect(props["Personnages appelés"]).toEqual({ multi_select: [{ name: "Ava" }, { name: "Léo" }, { name: "Max" }] });
  });

  it("verbatim : réponse, puis « Relance — … » et sa réponse ; Bilan dans « Bilan verbatim »", () => {
    const props = buildQuestionnaireProps({ sessionId: "abcdef1234", questionnaire: conversational({}) as never });
    expect(props["Immersion verbatim"]).toEqual({ rich_text: [{ text: {
      content: "Réponse immersion\n\nRelance — Qu'est-ce qui vous a marqué ?\nUn silence\n\nNote — plutôt bien" } }] });
    expect(props["Bilan verbatim"]).toEqual({ rich_text: [{ text: { content: "Réponse wrap_up" } }] });
    expect(props["Démarrage verbatim"]).toEqual({ rich_text: [{ text: { content: "Réponse start_role" } }] });
  });

  it("écrit la note IA à part de la note validée ; une note IA absente laisse la cellule vide", () => {
    const data = conversational({ start_role: 5, interface: 2 });
    data.dimensions.start_role.ai_score = 4;
    data.dimensions.start_role.ai_confidence = 0.8;
    data.dimensions.interface.ai_score = 0 as never;
    const props = buildQuestionnaireProps({ sessionId: "s", questionnaire: data as never });
    expect(props["Démarrage note"]).toEqual({ number: 5 });
    expect(props["Démarrage note IA"]).toEqual({ number: 4 });
    expect(props["Interface note"]).toEqual({ number: 2 });
    expect(props).not.toHaveProperty("Interface note IA");
    expect(Object.keys(props).filter((key) => key.endsWith("note IA"))).toEqual(["Démarrage note IA"]);
    expect(unknownColumns(props)).toEqual([]);
  });

  it("écrit les choix rapides des étapes 0, 6 et 7 avec les noms d'options exacts", () => {
    const data = conversational({});
    data.choices = {
      age: "26–35", familiarity: "Souvent", duration: "Trop long", recommendation: 4,
      usage_contexts: ["Téléphone après le film", "Autre"], global_opinion: "Bravo",
    };
    const props = buildQuestionnaireProps({ sessionId: "s", questionnaire: data as never });
    expect(props).toMatchObject({
      "Âge": { select: { name: "26–35" } },
      "Familiarité interactif": { select: { name: "Souvent" } },
      "Durée ressentie": { select: { name: "Trop long" } },
      "Recommandation": { number: 4 },
      "Contexte d'usage": { multi_select: [{ name: "Téléphone après le film" }, { name: "Autre" }] },
      "Avis global": { rich_text: [{ text: { content: "Bravo" } }] },
    });
    expect(unknownColumns(props)).toEqual([]);
  });

  it("n'écrit ni option inconnue, ni avis vide, ni recommandation 0", () => {
    const data = conversational({});
    data.choices = {
      age: "18-25" as never, familiarity: null, duration: null, recommendation: 0 as never,
      usage_contexts: ["Plage" as never], global_opinion: "  ",
    };
    const props = buildQuestionnaireProps({ sessionId: "s", questionnaire: data as never });
    for (const column of ["Âge", "Familiarité interactif", "Durée ressentie", "Recommandation", "Contexte d'usage", "Avis global"]) {
      expect(props).not.toHaveProperty(column);
    }
  });

  it("n'écrit plus « Prêt à payer » ni « Montant » ; un ancien « dernier mot » va dans « Avis global »", () => {
    const data = conversational({});
    data.choices = { ...emptyQuickChoices(), willing_to_pay: "Oui", amount: "30+ CHF", last_word: "Ancien mot" };
    const props = buildQuestionnaireProps({ sessionId: "s", questionnaire: data as never });
    expect(props["Avis global"]).toEqual({ rich_text: [{ text: { content: "Ancien mot" } }] });
    expect(unknownColumns(props)).toEqual([]);
  });

  it("instantané « en cours » : statut, dernière étape, date d'ouverture, ni synthèse ni contact", () => {
    const base = conversational({ start_role: 4 });
    const progress = buildProgressQuestionnaire(base.dimensions, base.session_context, "2026-11-29T10:00:00.000Z", 2);
    const props = buildQuestionnaireProps({ sessionId: "abcdef1234", questionnaire: progress as never });
    expect(props).toMatchObject({
      "Statut questionnaire": { select: { name: "En cours" } },
      "Dernière étape": { number: 2 },
      "Date soumission": { date: { start: "2026-11-29T10:00:00.000Z" } },
      "Démarrage note": { number: 4 },
    });
    for (const column of ["Synthèse", "Email", "Veut des nouvelles", "Accepte d'être recontacté"]) {
      expect(props).not.toHaveProperty(column);
    }
    expect(unknownColumns(props)).toEqual([]);
  });

  it("à l'ouverture (aucune étape validée), « Dernière étape » reste vide ; 0 une fois le profil validé", () => {
    const base = conversational({});
    const empty = Object.fromEntries(CONVERSATIONAL_DIMENSIONS.map((key) => [key, emptyDimensionAnswer(`Q ${key}`)])) as QuestionnaireConversationalData["dimensions"];
    const props = buildQuestionnaireProps({ sessionId: "s", questionnaire: buildProgressQuestionnaire(empty, base.session_context, "t", null) as never });
    expect(props).not.toHaveProperty("Dernière étape");
    const profile = buildQuestionnaireProps({ sessionId: "s", questionnaire: buildProgressQuestionnaire(empty, base.session_context, "t", 0) as never });
    expect(profile["Dernière étape"]).toEqual({ number: 0 });
    expect(props["Statut questionnaire"]).toEqual({ select: { name: "En cours" } });
    expect(Object.keys(props).filter((key) => key.endsWith("verbatim"))).toEqual([]);
  });

  it("v2 est mis à jour par Session ID ; les autres versions créent une ligne", () => {
    expect(isProgressiveQuestionnaire({ sessionId: "s", questionnaire: conversational({}) as never })).toBe(true);
    expect(isProgressiveQuestionnaire({ sessionId: "s", questionnaire: { version: "prd4" } })).toBe(false);
    expect(questionnaireSessionId({ sessionId: "  s1 " })).toBe("s1");
    expect(questionnaireSessionId({})).toBeNull();
  });

  it("découpe un long verbatim en morceaux acceptés par Notion", () => {
    const data = conversational({});
    data.dimensions.start_role.answer = "a".repeat(4000);
    const props = buildQuestionnaireProps({ sessionId: "s", questionnaire: data as never });
    const chunks = (props["Démarrage verbatim"] as { rich_text: { text: { content: string } }[] }).rich_text;
    expect(chunks.map((chunk) => chunk.text.content.length)).toEqual([1900, 1900, 200]);
  });

  it("garde le score strict : seul un entier 1–5 passe", () => {
    expect([0, 1, 5, 6, 3.5, null, "4"].map(conversationalScore)).toEqual([null, 1, 5, null, null, null, null]);
  });
});

const titleOf = (props: Record<string, unknown>) =>
  (props["Nom"] as { title: { text: { content: string } }[] }).title[0].text.content;

describe("sync-questionnaire — titre lisible de la fiche (« Nom »)", () => {
  it("en cours : date d'ouverture à Zurich, statut, repères, suffixe de session", () => {
    const data = conversational({ start_role: 4, interface: 3 });
    Object.assign(data, { status: "in_progress" });
    data.choices.age = "26–35";
    data.dimensions.wrap_up.answer = "";
    const title = titleOf(buildQuestionnaireProps({ sessionId: "abcdef1234", questionnaire: data as never }));
    expect(title).toBe("08.11.2026 10:55 · En cours · moy. 3,5/5 · Smartphone · 26–35 · abcdef12");
  });

  it("complété : sans statut, note globale validée, quelques mots du bilan", () => {
    const data = conversational({ start_role: 2, wrap_up: 4 });
    data.choices.age = "51–65";
    data.dimensions.wrap_up.answer = "Très prenant, Max m'a surpris.";
    const title = titleOf(buildQuestionnaireProps({ sessionId: "abcdef1234", questionnaire: data as never }));
    expect(title).toBe("08.11.2026 10:55 · Global 4/5 · Smartphone · 51–65 · « Très prenant, Max m'a surpris. » · abcdef12");
  });

  it("s'enrichit au fil des mises à jour : la ligne qui vient d'ouvrir a déjà un titre daté", () => {
    const opened = conversational({});
    Object.assign(opened, { status: "in_progress" });
    opened.last_step = undefined as never;
    opened.session_context = {} as never;
    opened.dimensions = {} as never;
    const title = titleOf(buildQuestionnaireProps({ sessionId: "abcdef1234", questionnaire: opened as never }));
    expect(title).toBe("08.11.2026 10:55 · En cours · abcdef12");
  });

  it("réponses vides et date illisible : repli sobre, toujours le suffixe", () => {
    const title = titleOf(buildQuestionnaireProps({ sessionId: "zz",
      questionnaire: { version: "conversational-v2", status: "in_progress", started_at: "pas une date" } }));
    expect(title).toBe("Questionnaire · En cours · zz");
    const noId = titleOf(buildQuestionnaireProps({ questionnaire: { version: "conversational-v2" } }));
    expect(noId).toBe("Questionnaire · En cours · session");
  });

  it("texte long : coupé sur un mot, « … », sous la limite, suffixe gardé", () => {
    const data = conversational({ wrap_up: 5 });
    data.choices.age = "18–25";
    data.dimensions.wrap_up.answer = "J'ai trouvé l'expérience vraiment immersive et les personnages crédibles, "
      + "surtout quand Emma a répondu à ma question sur le passé de Max, c'était inattendu et touchant.";
    const title = titleOf(buildQuestionnaireProps({ sessionId: "abcdef1234", questionnaire: data as never }));
    expect(title.length).toBeLessThanOrEqual(CONVERSATIONAL_TITLE_MAX);
    expect(title.endsWith("… » · abcdef12")).toBe(true);
    expect(title).toBe("08.11.2026 10:55 · Global 5/5 · Smartphone · 18–25 · « J'ai trouvé l'expérience… » · abcdef12");
    expect(title).not.toMatch(/ … »/);
  });

  it("caractères spéciaux : guillemets et retours à la ligne retirés, jamais d'email ni de téléphone", () => {
    const data = conversational({});
    data.dimensions.wrap_up.answer = "« Génial »\n\nécrivez-moi à jean.dupont@exemple.ch ou au +41 79 123 45 67 — merci !";
    const props = buildQuestionnaireProps({ sessionId: "abcdef1234", questionnaire: data as never });
    const title = titleOf(props);
    expect(title).toBe("08.11.2026 10:55 · Smartphone · « Génial écrivez-moi à ou au — merci ! » · abcdef12");
    expect(title).not.toContain("@");
    expect(title).not.toContain("a@b.ch");
    expect(title).not.toMatch(/\d{2} \d{2}$/);
  });

  it("sans bilan, reprend l'avis global ; heure d'été à Zurich", () => {
    const data = conversational({});
    data.started_at = "2026-07-01T12:05:00.000Z";
    data.dimensions.wrap_up.answer = "";
    data.choices.global_opinion = "Bravo à l'équipe";
    const title = titleOf(buildQuestionnaireProps({ sessionId: "abcdef1234", questionnaire: data as never }));
    expect(title).toBe("01.07.2026 14:05 · Smartphone · « Bravo à l'équipe » · abcdef12");
  });
});

describe("sync-questionnaire — autres versions, colonnes supprimées jamais écrites", () => {
  it("PRD4 n'écrit que des colonnes qui existent encore", () => {
    const props = buildQuestionnaireProps({
      sessionId: "prd4session",
      questionnaire: {
        version: "prd4",
        answers: { q1_film_seen: "non", q7_max_credible: 3, q9_duration_feeling: "juste", q8b_next_character_wanted: "max",
          q10_open_feedback: "Rien", opt_in_updates: false, opt_in_feedback: true },
        technical: { submitted_at: "2026-11-01T00:00:00.000Z", active_character: "max", duration_seconds: 300, turn_count: 6,
          teaser_seen: true, role_profile: { a: 1 } },
      },
    });
    expect(props).toEqual({
      "Nom": { title: [{ text: { content: "PRD4 prd4sess" } }] },
      "Session ID": { rich_text: [{ text: { content: "prd4session" } }] },
      "Date soumission": { date: { start: "2026-11-01T00:00:00.000Z" } },
      "Film vu avant": { select: { name: "Non" } },
      "Rappel du film affiché": { checkbox: true },
      "Rappel du film passé": { checkbox: false },
      "Durée ressentie": { select: { name: "Juste" } },
      "Avis global": { rich_text: [{ text: { content: "Rien" } }] },
      "Veut des nouvelles": { checkbox: false },
      "Accepte d'être recontacté": { checkbox: true },
      "Durée de session (s)": { number: 300 },
      "Nombre de répliques": { number: 6 },
      "Transcription disponible": { checkbox: false },
    });
    expect(unknownColumns(props)).toEqual([]);
  });

  it("legacy et conversational-v1 : identification seulement", () => {
    for (const questionnaire of [{ experience_rating: 8, nps: 9, open_feedback: "Bien" }, { version: "conversational-v1" }]) {
      const props = buildQuestionnaireProps({ sessionId: "legacy1234", trustLevel: 40, questionnaire: questionnaire as never });
      expect(Object.keys(props).sort()).toEqual(["Date soumission", "Nom", "Session ID"]);
    }
  });
});

/** Schema before the lot 6 rename, then after it: same property IDs. */
const SCHEMA_BEFORE = Object.entries(QUESTIONNAIRE_COLUMNS).map(([name, entry], index) => ({
  id: entry.id ?? `id${index}`,
  name: entry.formerNames?.[0] ?? name,
}));
const SCHEMA_AFTER = Object.entries(QUESTIONNAIRE_COLUMNS).map(([name, entry], index) => ({ id: entry.id ?? `id${index}`, name }));

describe("sync-questionnaire — écriture par identifiant de propriété", () => {
  const props = buildQuestionnaireProps({ sessionId: "abcdef1234", questionnaire: conversational({ start_role: 4 }) as never });

  it("chaque colonne écrite est déclarée, et les colonnes déclarées sont celles de la base", () => {
    expect(Object.keys(props).filter((key) => !(key in QUESTIONNAIRE_COLUMNS))).toEqual([]);
    expect(new Set(Object.keys(QUESTIONNAIRE_COLUMNS))).toEqual(NOTION_COLUMNS);
  });

  it("avant et après le renommage, les mêmes valeurs partent sous les mêmes identifiants", () => {
    const before = resolveNotionProperties(props, SCHEMA_BEFORE);
    const after = resolveNotionProperties(props, SCHEMA_AFTER);
    expect(before.skipped).toEqual([]);
    expect(after.skipped).toEqual([]);
    expect(after.properties).toEqual(before.properties);
    expect(Object.keys(after.properties)).toHaveLength(Object.keys(props).length);
    expect(after.ids["Erreurs micro"]).toBe(before.ids["Erreurs micro"]);
    expect(after.properties["title"]).toEqual(props["Nom"]);
  });

  it("l'identifiant connu prime sur le nom : une colonne renommée autrement reçoit encore ses valeurs", () => {
    const schema = SCHEMA_AFTER.map((property) => (property.id === "PRtm" ? { ...property, name: "Type d'appareil" } : property));
    const { properties, skipped } = resolveNotionProperties(props, schema);
    expect(skipped).toEqual([]);
    expect(properties["PRtm"]).toEqual({ select: { name: "Smartphone" } });
  });

  it("une colonne absente de la base n'est pas écrite", () => {
    const schema = SCHEMA_AFTER.filter((property) => property.name !== "Synthèse");
    const { properties, skipped } = resolveNotionProperties(props, schema);
    expect(skipped).toEqual(["Synthèse"]);
    expect(Object.values(properties)).not.toContainEqual(props["Synthèse"]);
  });

  it("sans schéma lisible : identifiant connu, sinon nom lisible", () => {
    const { properties } = resolveNotionProperties({ "Appareil": 1, "Synthèse": 2 }, null);
    expect(properties).toEqual({ "PRtm": 1, "Synthèse": 2 });
  });
});
