/**
 * Linguistic rules of the engine for one language (multilingual plan, section 3.5, lot M5). Deterministic
 * readings of what the player or a character says; no model call, no setting. Each module keeps its decision
 * and reads only the words of the language here.
 *
 * Regular expressions carrying the `g` flag are used with `replace`, `match` or `matchAll` only, never `test`.
 */
export interface Lexicon {
  /** `accountRequest.ts`: the player asks to be told, asks for the rest, says yes to more. */
  account: {
    /** Removed from the sentence before anything else is read (`g`). */
    refusals: RegExp;
    requests: readonly RegExp[];
    continuations: readonly RegExp[];
    /** What the recogniser left of an earlier sentence before a continuation. */
    leftover: RegExp;
    acceptance: RegExp;
  };
  /** `souvenirDay.ts`: the day of the story the player asks about, and whether a request stays on it. */
  memoryDay: {
    /** Day code of the souvenir references (`J-1`) and the words naming it, longest wording first (`g`). */
    days: ReadonlyArray<readonly [string, RegExp]>;
    /** Today: names a day only inside a request to be told (« comment tu vas aujourd'hui » asks nothing). */
    today: RegExp;
    /** Ends the words before a day that is being denied (« pas hier »). */
    denial: RegExp;
    /** The player goes back before what is being told. */
    earlier: RegExp;
    /** Words that name no subject (no accents, lower case, three letters or more). */
    fillers: ReadonlySet<string>;
  };
  /** `agents/gravity.ts`: lightness and domestic or sensory trivia a character never says. */
  gravity: {
    /** Read on the folded sentence (no accents, lower case). */
    levity: RegExp;
    /** Folded words, plural « s » accepted. */
    trivialTerms: readonly string[];
  };
  /** `characterIdentityGuard.ts` and `responseIntentStream.ts`. Names arrive already escaped. */
  identity: {
    claims: (otherName: string, activeName: string) => readonly RegExp[];
    /** A self-identification left hanging on a suspension; group 1 is the start of the name (`g`). */
    interruptedClaim: RegExp;
  };
  /** Names and farewells of the player. */
  player: {
    /** The player names themself; group 1 is the name (`g`). */
    selfNaming: RegExp;
    /** A sentence that may carry a name: a capitalised word follows. Case-sensitive. */
    selfIntroduction: RegExp;
    /** Added to the editable list of Conversation › « Formules d'au revoir ». Empty in French: that list is the French one. */
    farewellPhrases: readonly string[];
  };
  speech: {
    /** A sentence spoken to the other person, as opposed to a question the character asks itself. */
    addressed: RegExp;
    /** « Is that what you wanted to know? »: never spoken. */
    satisfactionCheck: RegExp;
    /** The text before a full stop ends on an abbreviation: no sentence end there. */
    abbreviation: RegExp;
    /** Last words showing that the player has not finished (no accents, lower case). */
    hesitantLastWords: ReadonlySet<string>;
  };
  /** Film extracts and cinematics. */
  video: {
    asksFeeling: RegExp;
    /** The whole question only asks who a name is. Case-sensitive. */
    asksOnlyWho: RegExp;
    asksFeelingNow: RegExp;
    /** A reply sentence telling past facts. */
    past: RegExp;
    /**
     * Words the `past` pattern wrongly reads as past (global flag), removed first when the « récit au passé » fix is on
     * (cinematics lot 7): conditionals and words that merely end like an imparfait.
     */
    pastFalsePositives?: RegExp;
    /** A reply sentence saying what the character lives or feels now, whatever its tense. */
    feelingNow: RegExp;
    /**
     * Words never read as a concrete link between what is heard and a video's texts (lot M6): articles,
     * pronouns, auxiliaries. Folded by the reader (accents removed, lower case). Outside French, the French list applies too
     * (`overlayVideoSelector.ts`): a video text without a translation is still French.
     */
    linkStopwords: readonly string[];
    /**
     * Every common noun starts with a capital (German): a capital inside a sentence is then no sign of a proper name, and the
     * names of the story are listed in `storyNames` instead. Absent: a capital inside a sentence marks a name (French, English).
     */
    nounsCapitalized?: boolean;
    /** First names of the story a link never rests on alone, when capitals cannot tell them (see `nounsCapitalized`). Folded by the reader. */
    storyNames?: readonly string[];
  };
}
