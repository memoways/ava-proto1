/**
 * Speech lot 11 (Ulrich, 3 Dec 2026, call 42d6f8b1): when the player asks to be told, the character gets room.
 * Deterministic reading of the player's sentence, no extra LLM call. Speech-to-text text: accents and
 * punctuation as the recogniser writes them, « tu peux me mendire plus » included. A false positive only
 * gives more room, never forces a length.
 */
const REFUSALS = /\b(?:arr[eê]te[zr]? de|pas besoin de|inutile de|pas oblig[ée]e? de)\s+(?:me\s+|nous\s+)?(?:raconter|d[ée]tailler|d[ée]velopper|expliquer|continuer)|\bne\s+(?:me\s+|nous\s+)?(?:raconte[sz]?|d[ée]taille[sz]?|explique[sz]?|continue[sz]?)\s+(?:pas|rien|plus)/giu;

const REQUESTS: readonly RegExp[] = [
  // « raconte », « raconte-moi », « racontez » ; not the player's own « je te raconte ».
  /(?<!\bje\s(?:te\s|vous\s)?)(?<![\p{L}])racont(?:e|es|ez)(?![\p{L}])/iu,
  /(?<![\p{L}])(?:me|nous|m['’])\s*(?:le\s|la\s|les\s|en\s)?(?:raconter|expliquer|d[ée]crire|d[ée]tailler)/iu,
  /(?<![\p{L}])(?:tu|vous)\s+(?:peux|pouvez|veux|voulez|pourrais|pourriez)(?![\p{L}])[^.?!]{0,40}(?<![\p{L}])(?:raconter|d[ée]tailler|d[ée]velopper|expliquer|d[ée]crire|continuer)/iu,
  /(?<![\p{L}])(?:d[ée]taille|d[ée]taillez|d[ée]veloppe|d[ée]veloppez|d[ée]cris|d[ée]crivez|continue|continuez|explique|expliquez)(?:[-\s](?:moi|nous))?(?![\p{L}])/iu,
  /(?<![\p{L}])(?:en d[ée]tails?|plus de d[ée]tails?|tous les d[ée]tails|depuis le d[ée]but|toute la sc[èe]ne|toute l['’]histoire)/iu,
  /(?:dire|savoir)\s+(?:en\s+|un peu\s+)?(?:plus|davantage)(?![\p{L}])(?!\s+(?:tard|rien))/iu,
  /(?<![\p{L}])dis[-\s](?:moi|nous|m['’]en|nous en)[-\s]*(?:en\s+)?(?:un peu\s+)?(?:plus|davantage)(?!\s+(?:tard|rien))/iu,
  /(?:qu['’]est[-\s]ce qui|ce qui|c['’]est qui)\s+s['’]\s*(?:est\s+)?pass[ée]/iu,
  /\btell me (?:more|what|about|everything)\b|\bwhat happened\b|\bgo on\b/iu,
];

/** Sentences that ask for nothing but the next part: « Et puis après, », « D'accord. Puis, après », « Continue. ». */
const CONTINUATIONS: readonly RegExp[] = [
  /^(?:(?:d['’]accord|ok|oui|ah|et|alors|bon)[\s,.…!]*)*(?:puis(?:[\s,]+(?:apr[èe]s|ensuite))?|apr[èe]s|ensuite|la suite)(?:[\s,]+(?:quoi|alors))?[\s,.…?!]*$/iu,
  /^(?:(?:d['’]accord|ok|oui|ah|et|alors|bon)[\s,.…!]*)*(?:continue[zr]?|dis[-\s](?:moi|nous)[-\s]en (?:plus|davantage)|dis[-\s]m['’]en (?:plus|davantage))[\s,.…?!]*$/iu,
  /^(?:ok(?:ay)?[\s,.]*)?(?:and then(?: what)?|go on|tell me more)[\s,.…?!]*$/iu,
];

/**
 * What the recogniser left of an earlier sentence before a continuation (call 973aea25: « chalet. Et puis
 * après, »): three words at most, closed by a full stop or a question mark.
 */
const LEFTOVER = /^(?:[\p{L}\p{N}'’-]+\s+){0,2}[\p{L}\p{N}'’-]+\s*[.?!…]+\s*/u;

function withoutRefusals(playerText: string): string {
  return playerText.trim().replace(REFUSALS, ' ').trim();
}

/** The player asks for the rest of what is being told, without naming anything new. */
export function continuesAccount(playerText: string): boolean {
  const text = withoutRefusals(playerText);
  return [text, text.replace(LEFTOVER, '')].some((part) => CONTINUATIONS.some((pattern) => pattern.test(part)));
}

export function asksForAccount(playerText: string): boolean {
  const text = withoutRefusals(playerText);
  return Boolean(text) && (REQUESTS.some((pattern) => pattern.test(text)) || continuesAccount(text));
}

/**
 * A short yes to being told more (call 2a281016: « J'ai dit pourquoi pas » fell back to a factual reply). Only
 * meaningful just after a request to be told, see `accountState`.
 */
const ACCEPTANCE = /^(?:(?:euh|oui|ouais|ok|okay|d['’]accord|ah|bon|alors|ben|bah|j['’]ai dit|je dis)[\s,.…!]*)*(?:pourquoi pas|vas[-\s]y|allez[-\s]y|je (?:t['’]|vous )[ée]coute|je veux bien|(?:tu peux|vous pouvez) continuer|go ahead|why not)(?:[\s,.…!]*(?:vas[-\s]y|je t['’][ée]coute|max|emma))*[\s,.…?!]*$/iu;

export function acceptsAccount(playerText: string): boolean {
  return ACCEPTANCE.test(playerText.trim());
}
