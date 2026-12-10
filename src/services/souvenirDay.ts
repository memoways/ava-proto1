/**
 * The day of the story the player asks about (lot 21, sessions 215eba71 and f014f1db): the souvenir search reads
 * meaning only, and « raconte-moi » after « hier devant le chalet » brought back a scene of three days earlier.
 *
 * Deterministic reading of the player's sentences of the current call, no model call, nothing stored:
 *  - a sentence naming a day sets it;
 *  - a request to be told that names nothing new keeps it (« et puis après », « raconte-moi »);
 *  - a request on a subject already asked with a day takes that day again (« devant le chalet »);
 *  - a request on another subject, or going back before (« et avant ? »), drops it;
 *  - any other sentence searches as usual and leaves the day for the next request.
 * The day of a souvenir is its own reference code (`J-1.06` → `J-1`). The words are in `lexicon/`.
 */
import type { ConversationMessage, RuntimeCharacter } from "@/types";
import { acceptsAccount, asksForAccount } from "@/services/accountRequest";
import { getLexicon } from "@/services/lexicon";
import { souvenirHeadingRefs } from "@/services/memoryReferences";

const TODAY = "aujourd'hui";

const fold = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

function namedDays(sentence: string, asked: boolean): { days: Set<string>; rest: string } {
  const { days, today, denial } = getLexicon().memoryDay;
  const found = new Set<string>();
  let rest = sentence;
  for (const [day, words] of days) {
    rest = rest.replace(words, (match: string, ...args: unknown[]) => {
      const offset = args[args.length - 2] as number;
      const whole = args[args.length - 1] as string;
      if (!denial.test(whole.slice(0, offset))) found.add(day);
      return " ".repeat(match.length);
    });
  }
  if (asked && today.test(rest)) {
    found.add(TODAY);
    rest = rest.replace(today, " ");
  }
  return { days: found, rest };
}

/** Words that could name a subject. */
function subjectWords(text: string, character: RuntimeCharacter): string[] {
  const { fillers } = getLexicon().memoryDay;
  return fold(text).split(/[^\p{L}]+/u).filter((word) => word.length > 2 && word !== character && !fillers.has(word));
}

/** The day whose souvenirs go first for this sentence, or null to search as usual. */
export function selectSouvenirDay(history: readonly ConversationMessage[], character: RuntimeCharacter, playerText: string): string | null {
  const callStart = history.reduce((last, message, index) => (message.callStart ? index : last), -1);
  const sentences = history.slice(callStart + 1).filter((message) => message.role === "user").map((message) => message.content);

  const asked: Array<{ day: string; words: ReadonlySet<string> }> = [];
  let current: string | null = null;
  const read = (sentence: string): string | null => {
    const account = asksForAccount(sentence) || acceptsAccount(sentence);
    const { days, rest } = namedDays(sentence, account);
    const words = subjectWords(rest, character);
    if (days.size > 1) return (current = null);
    const [named] = days;
    if (named) {
      asked.push({ day: named, words: new Set(words) });
      return (current = named);
    }
    if (getLexicon().memoryDay.earlier.test(sentence)) return (current = null);
    if (!account) return null;
    if (!words.length) return current;
    const same = [...asked].reverse().find((entry) => words.every((word) => entry.words.has(word)));
    return (current = same?.day ?? null);
  };
  sentences.forEach(read);
  return read(playerText);
}

/** Day code of a souvenir (`J-1`, `S-3`, `aujourd'hui`), from its heading. */
export function souvenirDayOf(content: string): string | null {
  const id = souvenirHeadingRefs(content)[0]?.split(":")[1];
  return id ? id.slice(0, id.lastIndexOf(".")) : null;
}

/** That day's souvenirs first, the others after; the search order is kept inside each group. */
export function orderBySouvenirDay<T extends { content: string }>(matches: readonly T[], day: string): T[] {
  const onDay = (match: T) => souvenirDayOf(match.content) === day;
  return [...matches.filter(onDay), ...matches.filter((match) => !onDay(match))];
}
