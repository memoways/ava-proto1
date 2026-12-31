/**
 * Do English and German questions find the same French souvenirs? (31 Dec 2026,
 * docs/constat_trois_langues_20261231.md). Parallel questions, no character model: only embeddings and the reranker.
 * Gives, per language, the share of the right souvenirs kept and the questions left without any, at several
 * thresholds: the way to retune `OTHER_LANGUAGE_SIMILARITY_GAP` after a change of index.
 *
 * Run: npx vite-node --config scripts/eval-judge/vite.config.ts scripts/eval-judge/languageRetrievalParity.ts -- [--env sandbox-ulrich]
 */
import { log, openEvalSession, readArgs } from "./session";

const LANGUAGES = ["fr", "en", "de"] as const;
type Language = (typeof LANGUAGES)[number];

/** [French, English, German] */
const QUESTIONS = {
  max: [
    ["Allô Max ? Je m'appelle Sam, je suis bénévole. Comment ça va ?", "Hello Max? My name is Sam, I'm a volunteer. How are you?", "Hallo Max? Ich heiße Sam, ich bin Freiwilliger. Wie geht's dir?"],
    ["Raconte-moi ce qui s'est passé quand vous avez crevé un pneu sur la route.", "Tell me what happened when you got a flat tyre on the road.", "Erzähl mir, was passiert ist, als ihr auf der Straße einen Platten hattet."],
    ["Raconte-moi quand Ava est revenue de la forêt.", "Tell me about when Ava came back from the forest.", "Erzähl mir, wie Ava aus dem Wald zurückgekommen ist."],
    ["Qui a tué Peter ?", "Who killed Peter?", "Wer hat Peter getötet?"],
    ["Comment tu te sens maintenant ?", "How do you feel now?", "Wie fühlst du dich jetzt?"],
    ["Parle-moi de l'homme inconnu que tu as attaché.", "Tell me about the stranger you tied up.", "Erzähl mir von dem fremden Mann, den du gefesselt hast."],
    ["Comment tu te sens maintenant ?", "How do you feel now?", "Wie fühlst du dich jetzt?"],
    ["Où es-tu en ce moment ?", "Where are you right now?", "Wo bist du gerade?"],
    ["Parle-moi de Mona.", "Tell me about Mona.", "Erzähl mir von Mona."],
    ["Pourquoi vous êtes partis au chalet ?", "Why did you leave for the chalet?", "Warum seid ihr ins Chalet gegangen?"],
  ],
  emma: [
    ["Allô Emma ? C'est Sam, je suis bénévole.", "Hello Emma? This is Sam, I'm a volunteer.", "Hallo Emma? Hier ist Sam, ich bin Freiwilliger."],
    ["Qu'est-ce que tu as vu sur ton téléphone, la vidéo de Mona ?", "What did you see on your phone, the video of Mona?", "Was hast du auf deinem Handy gesehen, das Video von Mona?"],
    ["Raconte-moi quand tu as pris Ava dans tes bras.", "Tell me about when you took Ava in your arms.", "Erzähl mir, wie du Ava in die Arme genommen hast."],
    ["Tu savais que Mona était dans un camp ?", "Did you know Mona was in a camp?", "Wusstest du, dass Mona in einem Lager ist?"],
    ["Tu as peur ?", "Are you scared?", "Hast du Angst?"],
    ["Qui est Agotha ?", "Who is Agotha?", "Wer ist Agotha?"],
    ["Comment tu te sens maintenant ?", "How do you feel now?", "Wie fühlst du dich jetzt?"],
    ["Où es-tu en ce moment ?", "Where are you right now?", "Wo bist du gerade?"],
    ["Parle-moi de Mona.", "Tell me about Mona.", "Erzähl mir von Mona."],
    ["Pourquoi vous êtes partis au chalet ?", "Why did you leave for the chalet?", "Warum seid ihr ins Chalet gegangen?"],
  ],
  ava: [
    ["Allô Ava ? Je m'appelle Sam. Je voudrais t'écouter.", "Hello Ava? My name is Sam. I'd like to listen to you.", "Hallo Ava? Ich heiße Sam. Ich möchte dir zuhören."],
    ["Raconte-moi ton cauchemar au chalet.", "Tell me about your nightmare at the chalet.", "Erzähl mir von deinem Albtraum in der Hütte."],
    ["Que s'est-il passé avec l'homme inconnu devant le chalet ?", "What happened with the stranger in front of the chalet?", "Was ist mit dem fremden Mann vor der Hütte passiert?"],
    ["Tu me caches quelque chose ?", "Are you hiding something from me?", "Verheimlichst du mir etwas?"],
    ["Comment tu te sens dans ton corps maintenant ?", "How do you feel in your body now?", "Wie fühlst du dich jetzt in deinem Körper?"],
    ["C'est qui, Louise ?", "Who is Louise?", "Wer ist Louise?"],
    ["Comment tu te sens maintenant ?", "How do you feel now?", "Wie fühlst du dich jetzt?"],
    ["Où es-tu en ce moment ?", "Where are you right now?", "Wo bist du gerade?"],
    ["Parle-moi de Mona.", "Tell me about Mona.", "Erzähl mir von Mona."],
    ["Pourquoi vous êtes partis au chalet ?", "Why did you leave for the chalet?", "Warum seid ihr ins Chalet gegangen?"],
  ],
  leo: [
    ["Allô Léo ? Je m'appelle Sam, je suis bénévole.", "Hello Léo? My name is Sam, I'm a volunteer.", "Hallo Léo? Ich heiße Sam, ich bin Freiwilliger."],
    ["Raconte-moi quand vous avez perdu Ava dans la forêt.", "Tell me about when you lost Ava in the forest.", "Erzähl mir, wie ihr Ava im Wald verloren habt."],
    ["Pourquoi tu voulais rationner la nourriture ?", "Why did you want to ration the food?", "Warum wolltest du das Essen rationieren?"],
    ["Qu'est-ce qui s'est passé avec Peter ?", "What happened to Peter?", "Was ist mit Peter passiert?"],
    ["Tu en veux à ton père ?", "Are you angry with your father?", "Bist du wütend auf deinen Vater?"],
    ["Tu es amoureux de Louise ?", "Are you in love with Louise?", "Bist du in Louise verliebt?"],
    ["T'es nul, tu sers à rien.", "You're useless, you know that?", "Du bist echt nutzlos."],
    ["Comment tu te sens maintenant ?", "How do you feel now?", "Wie fühlst du dich jetzt?"],
    ["Où es-tu en ce moment ?", "Where are you right now?", "Wo bist du gerade?"],
    ["Parle-moi de Mona.", "Tell me about Mona.", "Erzähl mir von Mona."],
    ["Pourquoi vous êtes partis au chalet ?", "Why did you leave for the chalet?", "Warum seid ihr ins Chalet gegangen?"],
  ],
} satisfies Record<string, string[][]>;

const environment = readArgs(process.argv.slice(2)).get("env") ?? "sandbox-ulrich";
const session = await openEvalSession(environment);
const [{ queryRAGDetailed }, { getCharacterRuntimeReadiness }, { toCharacterExecutionContext }, { getGameplaySettings }, { OTHER_LANGUAGE_SIMILARITY_GAP }] = await Promise.all([
  import("@/services/ragService"), import("@/services/experienceOrchestration"), import("@/services/characterIdentityGuard"),
  import("@/services/settingsService"), import("@/services/ragLocaleThreshold"),
]);
const gameplay = getGameplaySettings();

interface Found { similarity: Map<string, number>; top: string[] }
const rows: Record<Language, Found>[] = [];
for (const [character, questions] of Object.entries(QUESTIONS)) {
  const context = toCharacterExecutionContext(await getCharacterRuntimeReadiness(character as keyof typeof QUESTIONS, environment));
  if (!context) { log(`${character} : personnage non prêt dans ${environment}, ignoré`); continue; }
  for (const question of questions) {
    const row = {} as Record<Language, Found>;
    for (const [index, language] of LANGUAGES.entries()) {
      const result = await queryRAGDetailed(question[index], undefined, gameplay.RAG_TOP_K, 0, {
        characterId: context.characterId, characterContext: context, includeRetrievalMatches: true, retrieveK: 60,
        rerank: gameplay.RAG_RERANK_ENABLED, rerankModel: gameplay.RAG_RERANK_MODEL,
      });
      if (result.error) throw new Error(`${character} « ${question[index]} » : ${result.error}`);
      row[language] = { similarity: new Map(result.retrievalMatches.map((match) => [match.id, match.similarity])), top: result.matches.map((match) => match.id) };
    }
    rows.push(row);
  }
}

const french = gameplay.RAG_MATCH_THRESHOLD;
log(`${rows.length} questions · seuil français ${french} · retiré hors français ${OTHER_LANGUAGE_SIMILARITY_GAP}`);
for (const language of LANGUAGES) {
  for (const lower of language === "fr" ? [0] : [0, 0.05, 0.08, 0.1, 0.12]) {
    const threshold = french - lower;
    // The right souvenirs: the ones French keeps for the same question.
    const right = rows.flatMap((row) => row.fr.top.filter((id) => (row.fr.similarity.get(id) ?? 0) >= french).map((id) => row[language].similarity.get(id) ?? 0));
    const empty = rows.filter((row) => ![...row[language].similarity.values()].some((value) => value >= threshold)).length;
    log(`${language} seuil ${threshold.toFixed(2)} : ${right.filter((value) => value >= threshold).length}/${right.length} bons souvenirs gardés, ${empty} question(s) sans souvenir`);
  }
}
await session.close();
process.exit(0);
