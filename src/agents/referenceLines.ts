/**
 * Reference lines — shows the character how Romed says it. One text for the trial (lot 3) and the app (lot 4).
 *
 * The lines live in Notion, never in this public repository. The app reads them from the table
 * `character_reference_lines`; the bench reads an export under output/ (ignored by git). They are given
 * word for word; only the numbering and the line breaks of the dictation are removed.
 */
export interface ReferenceRow { character: "Max" | "Emma" | "Ava" | "Léo"; question: string; reply: string; alternative?: string }
/** `fixed` (the app): the same examples at every turn, one per question. `chosen` (bench only, lost the trial): every line of the closest question, or nothing. */
export type ExamplesMode = "fixed" | "chosen";

export const EXAMPLES_TITLE = "EXEMPLES — TA FAÇON DE PARLER";
const EXAMPLES_RULE = "Ces répliques montrent comment tu parles : ce que tu dis en premier, ce que tu laisses, tes reprises. Inspire-toi de la manière. "
  + "N'en reprends ni les phrases ni les faits, et ne fais pas comme si tu les avais déjà dites. Réponds avec d'autres mots à ce qu'on te demande maintenant, dans la longueur permise à ce tour.";
/** Right after the character's sheet, where its way of speaking ends. */
const ANCHOR = "\n\n# CADRE DE L'APPEL — PRIORITAIRE\n";

/** « 1. … 2. … » dictated in one cell: one entry per numbered line. */
export function splitLines(cell: string | undefined): string[] {
  return (cell ?? "").replace(/<br\s*\/?>/gi, "\n").split(/(?:^|\n)\s*\d+\.\s+/)
    .map((line) => line.replace(/\s+/g, " ").trim()).filter(Boolean);
}

export const linesOf = (row: ReferenceRow): string[] => [...splitLines(row.reply), ...splitLines(row.alternative)];

/** The section to add, or null when the turn has no example. `closest` is a question of the base. */
export function examplesBlock(rows: ReferenceRow[], character: ReferenceRow["character"], mode: ExamplesMode, closest: string | null): string | null {
  const own = rows.filter((row) => row.character === character);
  if (mode === "chosen" && closest === null) return null;
  const shown = mode === "fixed" ? own.map((row) => ({ question: row.question, lines: linesOf(row).slice(0, 1) }))
    : own.filter((row) => row.question === closest).map((row) => ({ question: row.question, lines: linesOf(row) }));
  if (!shown.some(({ lines }) => lines.length)) throw new Error(`Aucune réplique de ${character}${closest ? ` pour « ${closest} »` : ""}`);
  return `# ${EXAMPLES_TITLE}\n${EXAMPLES_RULE}\n${shown.filter(({ lines }) => lines.length)
    .map(({ question, lines }) => `\nOn te demande : « ${question} »\n${lines.map((line) => `- « ${line} »`).join("\n")}`).join("\n")}`;
}

/** Throws when the prompt has no single place for the examples: a silent miss would compare today's prompt with itself. */
export function insertExamples(prompt: string, block: string): string {
  const found = prompt.split(ANCHOR).length - 1;
  if (found !== 1) throw new Error(`Place des exemples trouvée ${found} fois`);
  return prompt.replace(ANCHOR, () => `\n\n${block}${ANCHOR}`);
}
