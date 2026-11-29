import { describe, expect, it } from "vitest";
import type { ConversationMessage } from "@/types";
import {
  aggregateTics,
  attributeSheetLevel,
  callMomentOf,
  classifyQuestion,
  compareTicsSummaries,
  detectReplyTics,
  extractCallLines,
  formatTicsReport,
  measureCallLines,
  REPLY_TICS_VERSION,
  splitTicSentences,
  type ReplyTicKey,
} from "./replyTics";

const tics = (text: string, question = "", previousReplies: string[] = []) =>
  detectReplyTics({ text, question, previousReplies }).tics;

/** The 20 cases of docs/bible_reponses_matiere.md, quoted as heard. */
const CASES: Array<{ id: string; question?: string; previous?: string[]; text: string; expected: ReplyTicKey[] }> = [
  { id: "1.1", question: "Tu pourrais me passer Emma pour que je voye que je puisse parler avec elle", expected: ["aveu_fin", "gabarit", "approbation", "suspension"],
    text: "Oui. Je vais te passer Emma maintenant. Je ne sais plus comment lui parler depuis que je l'ai contaminée en la laissant prendre Ava dans ses bras… et je ne sais pas ce que sa voix deviendra." },
  { id: "1.2", question: "Ouais, qu'est-ce que tu aimerais manger", expected: ["aveu_fin", "gabarit", "suspension"],
    text: "Je ne peux pas penser à ça maintenant. Tout ce qui compte, c'est ce que j'ai fait subir à Ava et ce qui attend Emma. J'aurais dû les protéger autrement… et je ne sais toujours pas comment réparer ça." },
  { id: "1.3", question: "Ouais, je comprends. Qu'est-ce que tu attends de moi", expected: ["aveu_fin", "gabarit", "suspension"],
    text: "Je ne sais pas… peut-être que tu m'aides à ne pas transformer ça en justification. À trouver une phrase pour Emma qui ne lui demande pas de me pardonner, ni de me rassurer. Je voudrais lui dire que je sais ce que j'ai fait. Mais même ça, je n'arrive pas à le dire sans penser à Ava derrière le fusil." },
  { id: "2.1", expected: ["approbation", "suspension"],
    text: "Oui. Tu as raison, c'est contradictoire. J'ai voulu séparer « de mes mains » de ce que j'ai fait avec l'arme, comme si cette distinction pouvait me rendre moins responsable. J'ai tué ces deux hommes. Le dire clairement… ça ne change rien à ce qui attend Emma et les enfants." },
  { id: "2.2", expected: ["approbation"],
    text: "Tu as raison, j'ai mélangé deux hommes. Celui que j'avais attaché dans l'abri est mort quand le toit s'est effondré. Peter, lui, est mort plus tard devant le chalet, quand Agotha a tiré. Je t'ai parlé des deux comme s'il s'agissait du même, et ce n'est pas le cas. Mais les deux morts restent sur ma conscience." },
  { id: "2.3", question: "Ça va être l'effet de la transformation. Je pense que vous êtes un peu confus", expected: ["approbation"],
    text: "Oui, c'est possible que la transformation commence à me troubler, mais je ne peux pas l'affirmer : je n'ai encore aucun changement visible. Ce qui me confond surtout, c'est la peur pour Ava et l'idée que mon corps va suivre, alors que je dois encore trouver les mots pour lui parler de Mona." },
  { id: "3.1", question: "Bonjour Max. J'aimerais savoir comment tu vas depuis le retour du chalet.", expected: ["reformulation", "suspension"],
    text: "Je ne vais pas bien depuis le retour. Ava est revenue changée, et Emma… elle a été contaminée en la prenant dans ses bras. Je n'arrive pas à parler de ce qui va arriver à Emma sans avoir l'impression de l'abandonner déjà." },
  { id: "3.2", question: "m'expliquer ça", expected: ["reformulation", "accuse", "prudence", "suspension"],
    text: "Je comprends : tu parles du fusil trouvé dans le chalet, pas du mien. Je ne sais pas comment il est arrivé là ; je n'ai pas vu qui l'y avait laissé, et je ne veux pas inventer une réponse. Ce qui me revient surtout, c'est ce qu'il a rendu possible là-haut… et ce que je n'ai pas empêché." },
  { id: "4.1", question: "Est-ce que tu as pu parler avec Emma", expected: ["relance"], text: "Attendez. Qu'est-ce que vous voudriez lui dire ?" },
  { id: "5.1", question: "Tu as fait quoi avec le fusil", expected: ["aveu_fin", "suspension"],
    text: "J'ai pointé le fusil sur Emma, puis sur Ava. Léo me l'a pris des mains ; je n'ai pas résisté. Après… je ne sais pas comment regarder ça en face, pas encore." },
  { id: "5.2", expected: ["suspension", "approbation"],
    text: "Oui, je t'entends. Max s'énerve, oui, mais ce n'est pas seulement ça : il retient des choses, il évite, et moi je ne sais plus quoi croire. Au retour du chalet, j'ai essayé de lui parler de Mona ; il m'a repoussée, comme si ce n'était jamais le moment. Et maintenant Mona est toujours dans ce camp…… " },
  // « je ne sais déjà plus » is not in the admission rule (toujours / même only): known miss.
  { id: "6.1", question: "Comment tu te sens, quelles sont tes émotions", expected: ["emotion", "suspension"],
    text: "Je suis perdu. J'ai peur pour mes enfants, surtout pour Ava, mais je n'arrive pas à mettre le reste en ordre… Emma est là, et je ne sais déjà plus comment lui parler." },
  { id: "6.2", question: "Est-ce que le fusil aurait pu changer quelque chose", expected: ["emotion", "suspension"],
    text: "Non. Le fusil n'aurait pas changé ce qui était déjà arrivé à Ava, ni empêché Emma de la prendre dans ses bras. J'aurais peut-être pu empêcher certaines choses avant… mais je ne sais pas lesquelles, et cette incertitude me ronge." },
  { id: "6.3", question: "Comment tu vas", expected: ["emotion", "suspension"],
    text: "Je tiens debout, mais je ne vais pas bien. Ce qui me déchire, c'est Ava : elle croyait retrouver Mona, et je ne sais même pas comment lui dire que ce ne sera pas possible… et moi, je vais changer aussi." },
  { id: "7.1", question: "Tu sais que tu parles un peu comme une IA", expected: ["meta", "approbation", "suspension"],
    text: "Oui… peut-être. Je cherche des phrases propres parce que les vraies me font trop mal. Mais je ne suis pas en train de jouer avec ça : j'ai tué un homme, et depuis, Emma me regarde comme si je lui étais devenu étranger. J'aurais voulu lui dire la vérité avant que tout ça nous détruise." },
  { id: "7.2", question: "C'est pour moi.", expected: ["meta", "suspension"],
    text: "Je peux répondre vite, oui. Mais ce n'est pas vraiment un test pour moi… depuis hier, chaque voix me ramène à Emma et à ce qui va lui arriver." },
  { id: "7.3", question: "Mais tu sais que tu es un personnage de film", expected: ["meta", "suspension"],
    text: "Non. Je sais seulement ce que j'ai vécu, ce que j'ai fait, et ce qui arrive à ma famille. Si tu me parles d'un film, je ne peux pas te répondre là-dessus… je n'ai déjà pas les mots pour Emma, dans la cuisine, derrière tout ce silence." },
  // Case 8: the matière's own example only names two landmarks (contaminée, transformation);
  // its throwaway counter matched « Ava » inside « avant ». The second example of the case recites four.
  { id: "8 (second exemple)", question: "Bonjour Max, comment tu te sens", expected: ["recitation", "approbation", "suspension"],
    text: "Oui, je t'entends. Là… je tiens, mais je ne sais pas vraiment comment. Emma est dans la cuisine, Ava et Léo sont enfermés chacun de leur côté, et je n'arrive pas à trouver les mots pour Mona. Tout revient en même temps, surtout ce que j'ai fait avec le fusil…… " },
  { id: "9", question: "Je comprends que tu voulais empêcher ta femme de devenir un homme",
    previous: ["J'ai pointé le fusil sur Emma, puis sur Ava. Léo me l'a pris des mains ; je n'ai pas résisté. Après… je ne sais pas comment regarder ça en face, pas encore."],
    expected: ["repetition", "accuse", "suspension"],
    text: "Je comprends ce que tu veux dire. Mais comprendre la peur ne rend pas le geste acceptable : j'ai pointé le fusil sur Emma, puis sur Ava, ma fille. Même maintenant, je ne sais pas ce qui restera d'Emma… mais je n'avais pas le droit de choisir pour elle." },
  { id: "11", question: "L'animal était en souffrance", expected: ["prudence", "approbation", "suspension"],
    text: "Oui… l'animal était en souffrance. Quand nous l'avons trouvé, Max a pris des décisions pour nous protéger, et nous les avons acceptées. Je ne peux pas te donner plus de détails fiables sans inventer, mais ce que nous avons laissé faire me revient sans cesse… surtout parce qu'Ava attend encore des réponses." },
];

describe("replyTics — the 20 cases of the matière", () => {
  it("has the 20 cases", () => {
    expect(CASES).toHaveLength(20);
  });
  for (const testCase of CASES) {
    it(`case ${testCase.id} triggers ${testCase.expected.join(", ")}`, () => {
      const found = tics(testCase.text, testCase.question ?? "", testCase.previous ?? []);
      for (const tic of testCase.expected) expect(found, `${testCase.id} ${tic}`).toContain(tic);
    });
  }

  it("case 8 quoted example names only two landmarks: no recitation (known gap of the throwaway count)", () => {
    const detection = detectReplyTics({
      question: "Bonjour Max. J'aimerais savoir tu as pu faire des courses aujourd'hui.",
      previousReplies: [],
      text: "Je n'ai pas pu penser aux courses. Emma est contaminée depuis hier, et je ne sais déjà plus comment lui parler avant que sa transformation s'achève…… ",
    });
    expect(detection.tics).not.toContain("recitation");
    expect(detection.tics).toContain("suspension");
  });
});

describe("replyTics — lines without the tic", () => {
  it("a plain answer triggers nothing", () => {
    expect(tics("Emma est dans la salle. Je te la passe tout de suite.", "Tu peux me passer Emma")).toEqual([]);
  });
  it("no recitation when the landmarks come from the question", () => {
    expect(tics("Mona est au camp, Peter est mort au chalet.", "Parle-moi de Mona, du camp, de Peter et du chalet")).not.toContain("recitation");
  });
  it("« Ava » is a whole word: « avant », « avait » do not count", () => {
    expect(tics("Avant, il avait un camp de base, une campagne, et le fusil.", "")).not.toContain("recitation");
  });
  it("an admission in the middle is not an admission at the end", () => {
    expect(tics("Je ne sais pas. Emma est partie au marché ce matin.")).not.toContain("aveu_fin");
  });
  it("repeated admission formulas alone are not a repetition", () => {
    expect(tics("Et je ne sais pas comment.", "", ["Je ne sais pas comment."])).not.toContain("repetition");
  });
  it("a question that does not address the player is not a reflex prompt", () => {
    expect(tics("Où est passé le chien ?")).not.toContain("relance");
  });
  it("documents known false positives: « je ne peux pas » said rightly, « Si » that is not an agreement", () => {
    // Word-based rules count formulas, not a tone: both are counted, on purpose.
    expect(tics("Emma m'attend en bas. Je ne peux pas venir ce soir.")).toContain("aveu_fin");
    expect(tics("Si tu veux, je te la passe.")).toContain("approbation");
  });
});

describe("replyTics — call extraction and aggregate", () => {
  const msg = (role: ConversationMessage["role"], content: string, extra: Partial<ConversationMessage> = {}): ConversationMessage => ({ role, content, timestamp: 0, ...extra });

  it("separates openings, counts turns by player messages and keeps the heard text", () => {
    const lines = extractCallLines([
      msg("max", "Allô. Max à l'appareil. Je vous écoute."),
      msg("user", "Bonjour Max"),
      msg("max", "Oui, je suis là. Emma est dans la cuisine."),
      msg("user", "Passe-moi Emma"),
      msg("emma", "Oui, Emma à l'appareil… Max m'a transmis l'appel.", { callStart: { id: "c" } as never }),
      msg("user", "Comment tu vas"),
      msg("emma", "Je tiens debout… je ne sais pas.", {
        delivery: { generated: "Je tiens debout… je ne sais pas. Coupé.", delivered: "Je tiens debout… je ne sais pas." } as never,
      }),
    ]);
    expect(lines.map((line) => [line.kind, line.character, line.turn])).toEqual([
      ["opening", "max", 0], ["reply", "max", 1], ["opening", "emma", 0], ["reply", "emma", 3],
    ]);
    expect(lines[3].text).toBe("Je tiens debout… je ne sais pas.");
    const measured = measureCallLines(lines, { env: "sandbox-ulrich", session: "s1" });
    const summary = aggregateTics(measured);
    expect(summary.version).toBe(REPLY_TICS_VERSION);
    expect(summary.calls).toBe(1);
    expect(summary.replies.max.total).toBe(1);
    expect(summary.replies.emma.tics.aveu_fin).toBe(1);
    expect(summary.openings.emma.tics.suspension).toBe(1);
    expect(summary.byMoment["1-2"].total).toBe(1);
    expect(summary.byMoment["3-6"].total).toBe(1);
  });

  it("call moments and question types", () => {
    expect([1, 2, 3, 6, 7].map(callMomentOf)).toEqual(["1-2", "1-2", "3-6", "3-6", "7+"]);
    expect(classifyQuestion("Tu pourrais me passer Emma")).toBe("passage");
    expect(classifyQuestion("Comment tu te sens là maintenant")).toBe("etat");
    expect(classifyQuestion("Mais dans le rapport, il est dit pointé une arme à feu sur vous.")).toBe("verification");
    expect(classifyQuestion("Pourquoi tu as fait ça")).toBe("ouverte");
    expect(classifyQuestion("Est-ce que tu as dormi")).toBe("fermee");
    expect(classifyQuestion("Ouais, d'accord.")).toBe("remarque");
  });

  it("sentences cut on . ! ? and …, a run of marks being one cut", () => {
    expect(splitTicSentences("Oui. Et alors… je ne sais pas ?! Fin……")).toEqual(["Oui.", "Et alors…", "je ne sais pas ?!", "Fin……"]);
  });
});

describe("replyTics — sheet level of a call", () => {
  const rows = [{ environment_id: "sandbox-ulrich", value: { byCharacter: { max: "full" } }, updated_at: "2026-11-28T18:15:00Z" }];
  const at = (iso: string) => Date.parse(iso);
  it("before the setting existed, every call played « Actuel »", () => {
    expect(attributeSheetLevel(rows, "sandbox-ulrich", "max", at("2026-11-25T10:00:00Z"))).toMatchObject({ level: "current", certain: true });
  });
  it("a setting saved before the call is certain", () => {
    expect(attributeSheetLevel(rows, "sandbox-ulrich", "max", at("2026-11-28T18:20:00Z"))).toMatchObject({ level: "full", certain: true });
    expect(attributeSheetLevel(rows, "sandbox-ulrich", "emma", at("2026-11-28T18:20:00Z"))).toMatchObject({ level: "current", certain: true });
  });
  it("a setting changed after the call leaves the level uncertain", () => {
    expect(attributeSheetLevel(rows, "sandbox-ulrich", "max", at("2026-11-28T18:07:00Z"))).toMatchObject({ level: "current", certain: false });
  });
  it("after PR #327 the default is « Fiche entière », uncertain until the Lovable sync is known", () => {
    expect(attributeSheetLevel([], "sandbox-romed", "emma", at("2026-11-29T09:00:00Z"))).toMatchObject({ level: "full", certain: false });
  });
});

describe("replyTics — comparison and report", () => {
  const summaryWith = (maxHits: number, maxTotal: number) => {
    const lines = Array.from({ length: maxTotal }, (_, index) => ({
      character: "max" as const, turn: index + 1, kind: "reply" as const, question: "q", timestamp: 0,
      text: index < maxHits ? "Bonjour… voilà." : "Bonjour, voilà.",
    }));
    return aggregateTics(lines.flatMap((line, index) => measureCallLines([line], { env: "e", session: `s${index}` })));
  };

  it("marks a difference below 3 replies out of 36 as noise", () => {
    const { rows, versionMismatch } = compareTicsSummaries(summaryWith(20, 36), summaryWith(18, 36));
    const row = rows.find((item) => item.scope === "max" && item.tic === "suspension")!;
    expect(versionMismatch).toBe(false);
    expect(row.delta).toBe(-2);
    expect(row.noise).toBe(true);
    const drop = compareTicsSummaries(summaryWith(20, 36), summaryWith(10, 36)).rows.find((item) => item.scope === "max" && item.tic === "suspension")!;
    expect(drop.noise).toBe(false);
  });

  it("flags rule versions that differ", () => {
    const before = { ...summaryWith(1, 2), version: "old" };
    expect(compareTicsSummaries(before, summaryWith(1, 2)).versionMismatch).toBe(true);
  });

  it("the report names the rule version and says the detection is approximate", () => {
    const text = formatTicsReport({ title: "Mesure", date: "2026-11-28", mode: "appels", corpus: ["c"], sheetLevels: ["Actuel"], costUsd: null, summary: summaryWith(1, 2) });
    expect(text).toContain(REPLY_TICS_VERSION);
    expect(text).toContain("approximatif");
    expect(text).toContain("aucun appel au modèle");
  });

  it("the report says there is no opening instead of an empty table", () => {
    const text = formatTicsReport({ title: "Mesure", date: "2026-11-29", mode: "controle", corpus: ["c"], sheetLevels: ["Fiche entière"], costUsd: 0.1, summary: summaryWith(1, 2) });
    expect(text).toContain("Aucune ouverture dans ce corpus");
  });
});
