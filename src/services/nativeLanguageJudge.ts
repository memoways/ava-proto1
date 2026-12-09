/**
 * `native_language` criterion of the judge (multilingual plan, lot M4): does a
 * reply sound like a native speaker on the phone? Kept apart from the weighted
 * criteria of the French judge, whose scores stay comparable.
 */
export interface NativeLanguageVerdict {
  /** 0 = not in the language or French words, 1 = understandable but calqued or stiff, 2 = native. */
  score: 0 | 1 | 2;
  frenchWords: string[];
  calques: string[];
  reason: string;
}

export function buildNativeLanguageJudgePrompt(input: { language: string; character: string; question: string; reply: string }): string {
  return `You judge one spoken reply of ${input.character}, a character of a French film, answering a phone call in ${input.language}.
Judge the language only, not the story.
- score 2: a native ${input.language} speaker could have said it as is on the phone.
- score 1: understandable, but at least one calque from French, stiff or written style, or unnatural phrasing.
- score 0: not in ${input.language}, or contains a French word that is not a proper name.
Proper names of people, places and titles are expected unchanged and are never French words.

Caller: ${JSON.stringify(input.question)}
Reply: ${JSON.stringify(input.reply)}

Return only JSON: {"score":0|1|2,"french_words":[],"calques":[],"reason":"one short sentence in French"}`;
}

export function parseNativeLanguageVerdict(raw: string): NativeLanguageVerdict | null {
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    const value = JSON.parse(match[0]) as Record<string, unknown>;
    if (value.score !== 0 && value.score !== 1 && value.score !== 2) return null;
    const list = (candidate: unknown) => Array.isArray(candidate) ? candidate.filter((item): item is string => typeof item === "string") : [];
    return { score: value.score, frenchWords: list(value.french_words), calques: list(value.calques), reason: typeof value.reason === "string" ? value.reason : "" };
  } catch {
    return null;
  }
}

export interface LanguageExchange {
  character: string;
  question: string;
  reply: string;
  error: string | null;
  verdict: NativeLanguageVerdict | null;
}

/** Share of judged replies scored native, « — » when nothing was judged. */
export function nativeShare(judged: number, native: number): string {
  return judged > 0 ? `${Math.round((native / judged) * 100)} %` : "—";
}

export function formatNativeLanguageReport(input: {
  date: string;
  language: string;
  /** Session language code (lot M10): reports of several languages read side by side. */
  locale?: string;
  /** Corpus file the questions came from. */
  corpus?: string;
  environment: string;
  codeSha: string | null;
  model: string;
  judgeModel: string;
  estimateUsd: number;
  costUsd: number | null;
  exchanges: LanguageExchange[];
}): string {
  const cell = (text: string) => text.replace(/\|/g, "\\|").replace(/\s+/g, " ").trim();
  const characters = [...new Set(input.exchanges.map((exchange) => exchange.character))];
  const line = (label: string, own: LanguageExchange[]) => {
    const judged = own.filter((exchange) => exchange.verdict);
    const count = (score: number) => judged.filter((exchange) => exchange.verdict!.score === score).length;
    return `| ${label} | ${own.length} | ${judged.length} | ${count(2)} | ${count(1)} | ${count(0)} | ${own.filter((exchange) => exchange.error).length} | ${nativeShare(judged.length, count(2))} |`;
  };
  const summary = characters.map((character) => line(character, input.exchanges.filter((exchange) => exchange.character === character)));
  if (characters.length > 1) summary.push(line("**Total**", input.exchanges));
  const detail = input.exchanges.map((exchange, index) =>
    `| ${index + 1} | ${exchange.character} | ${cell(exchange.question)} | ${cell(exchange.reply || exchange.error || "—")} | ${exchange.verdict?.score ?? "—"} | ${cell([...(exchange.verdict?.frenchWords ?? []), ...(exchange.verdict?.calques ?? [])].join(", ")) || "—"} |`);
  const title = input.locale ? `${input.language} (\`${input.locale}\`)` : input.language;
  return `# Critère \`native_language\` — ${title}, ${input.date}

${input.corpus ? `Corpus : \`${input.corpus}\`. ` : ""}Session simulée sur ${input.environment}, code \`${input.codeSha ?? "?"}\`. Modèle des personnages : ${input.model} ; juge : ${input.judgeModel}.
Coût annoncé ${input.estimateUsd.toFixed(2)} $, constaté ${input.costUsd === null ? "non relevé" : `${input.costUsd.toFixed(3)} $`}.
Aucune session enregistrée, Game Master non appelé. La note vient d'un modèle : elle ne remplace pas la lecture d'un locuteur natif.

| Personnage | Échanges | Notés | 2 (natif) | 1 (calque) | 0 (français) | Erreurs | Part native |
|---|---|---|---|---|---|---|---|
${summary.join("\n")}

| # | Personnage | Question | Réplique | Note | Mots ou calques relevés |
|---|---|---|---|---|---|
${detail.join("\n")}
`;
}
