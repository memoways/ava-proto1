/**
 * English rules of the engine (lot M5), written for speech-to-text text: contractions with either apostrophe,
 * hesitations, little punctuation. Not reviewed by a native speaker yet; each rule has its sentences in
 * `en.corpus.test.ts`. A rule that does not conclude leaves the decision to the Game Master's evidence.
 */
import type { Lexicon } from "./types";

const OPENERS = String.raw`(?:(?:um|uh|ok|okay|yes|yeah|oh|and|so|well|right|alright|all right)[\s,.…!]*)*`;

export const enLexicon: Lexicon = {
  account: {
    refusals: /\b(?:stop|no need to|you (?:don['’]t|do not) (?:have|need) to|(?:please )?(?:don['’]t|do not))\s+(?:telling|tell|explaining|explain|describing|describe|going on|go on|continuing|continue)(?:\s+(?:me|us))?(?:\s+(?:any(?:thing| ?more)|more|about (?:it|that)))?/giu,
    requests: [
      /\btell (?:me|us) (?:more|about|everything|the (?:whole )?(?:story|thing)|what (?:happened|you (?:saw|heard|remember))|how (?:it|that|this) (?:happened|went|started|ended))\b/iu,
      /\b(?:can|could|will|would) you (?:please )?(?:tell (?:me|us) (?:more|the story)|explain|describe|elaborate|go on|continue|(?:walk|talk) (?:me|us) through)\b/iu,
      /(?:^|[.!?,…]\s*)(?:(?:please|so|ok|okay|and|just)[\s,]+)*(?:explain|describe|elaborate|continue|go on|keep going|carry on)\b/iu,
      /\b(?:walk|talk|take) (?:me|us) through\b/iu,
      /\b(?:in (?:more )?detail|more details?|all the details|from the (?:beginning|start)|the whole (?:story|scene))\b/iu,
      /\b(?:say|know|hear) (?:a (?:little|bit) )?more\b(?!\s+(?:later|than))/iu,
      /\bwhat (?:exactly )?(?:happened|went on)\b/iu,
    ],
    continuations: [
      new RegExp(String.raw`^${OPENERS}(?:(?:and )?then(?: what)?|what then|after that|next|what(?:['’]s| is)? next|what happened (?:next|then|after(?: that)?)|the rest)[\s,.…?!]*$`, "iu"),
      new RegExp(String.raw`^${OPENERS}(?:go on|continue|keep going|carry on|tell me more)[\s,.…?!]*$`, "iu"),
    ],
    leftover: /^(?:[\p{L}\p{N}'’-]+\s+){0,2}[\p{L}\p{N}'’-]+\s*[.?!…]+\s*/u,
    acceptance: /^(?:(?:um|uh|yes|yeah|yep|ok|okay|alright|all right|sure|oh|well|so|i said|i say)[\s,.…!]*)*(?:why not|go ahead|go on|please do|i(?:['’]m| am) listening|i(?:['’]d| would) like (?:that|to)|you can (?:go on|continue|tell me))(?:[\s,.…!]*(?:go ahead|i(?:['’]m| am) listening|please|max|emma))*[\s,.…?!]*$/iu,
  },
  memoryDay: {
    days: [
      ["J-2", /\bthe day before yesterday\b|\b(?:two|2) days ago\b/giu],
      ["J-1", /\byesterday\b|\b(?:one|a|1) day ago\b/giu],
      ["J-3", /\b(?:three|3) days ago\b/giu],
      ["J-4", /\b(?:four|4) days ago\b|\b(?:on )?the first day\b/giu],
      ["J-5", /\b(?:five|5) days ago\b/giu],
      ["J-7", /\b(?:seven|7) days ago\b|\b(?:a|one|1) week ago\b/giu],
      ["S-3", /\b(?:three|3) weeks ago\b/giu],
      ["M-1", /\b(?:a|one|1) month ago\b/giu],
      ["M-3", /\b(?:three|3) months ago\b/giu],
    ],
    today: /\b(?:today|this morning)\b/iu,
    denial: /\bnot[\s,]+$/iu,
    earlier: /\b(?:(?:and|just) before(?! yesterday)|before that)\b/iu,
    fillers: new Set(("about after again all and another any are bit but can carry continue could describe detail details did "
      + "does elaborate else exactly explain finally for from going happen happened happens hear how just keep know like "
      + "little more much next not now okay one please really say should so some start tell that the then there thing "
      + "things this told through uh um understand walk want was well were what when who why will with would yeah yes you your").split(" ")),
  },
  gravity: {
    levity: /\b(?:ha(?:\s?ha)+|hee(?:\s?hee)+|hehe|lol|lmao|jok(?:e|es|ed|ing)|funny|amusing|hilarious)\b|[😀-🙏]/iu,
    // Words that are also everyday verbs or idioms (« handle », « plate », « toast ») only count in their object form.
    trivialTerms: [
      "coffee", "coffeemaker", "teacup", "cup", "mug", "the smell", "smell of", "perfume", "scent", "kettle",
      "fridge", "refrigerator", "washing up", "dishes", "dishwasher", "croissant", "cake", "slice of toast",
      "piece of toast", "door handle", "doorknob", "radiator", "microwave",
    ],
  },
  identity: {
    claims: (other, active) => {
      // « It's Emma I'm worried about » and « I'm Max's wife » name someone else: they are not claims.
      const alone = `${other}(?=\\s*(?:$|[.,!?…;:—–]|(?:here|speaking)\\b))`;
      const notPossessive = `${other}\\b(?!['’])`;
      return [
        new RegExp(`\\bI(?:['’]m|\\s+am)\\s+(?!not\\b)${notPossessive}`, "i"),
        new RegExp(`\\bmy\\s+name(?:\\s+is|['’]s)\\s+${notPossessive}`, "i"),
        new RegExp(`(?<!\\b(?:don['’]t|not|never)\\s)\\bcall\\s+me\\s+${notPossessive}`, "i"),
        new RegExp(`\\bspeaking\\s+as\\s+${notPossessive}`, "i"),
        new RegExp(`(?:^|[.!?]\\s+)${other}\\s+(?:here|speaking)(?=\\s*(?:$|[.,!?…]))`, "i"),
        new RegExp(`^\\s*(?:this\\s+is|it['’]s)\\s+${alone}`, "i"),
        new RegExp(`\\b(?:hi|hello|hey)\\s+${active}\\b[^.!?]{0,30}[.!?]?\\s*(?:this\\s+is|it['’]s)\\s+${alone}`, "i"),
      ];
    },
    interruptedClaim: /\b(?:I(?:['’]m|\s+am)|my\s+name(?:\s+is|['’]s)|call\s+me|this\s+is)\s+([\p{L}-]+)\s*(?:…|\.{2,}|[—–])/giu,
  },
  player: {
    selfNaming: /\b(?:my\s+name(?:\s+is|['’]s)|I(?:['’]m|\s+am)\s+called|(?:they|people|everyone)\s+call\s+me|call\s+me|it['’]s\s+me\s*,?|I(?:['’]m|\s+am)|this\s+is)\s+([\p{L}][\p{L}'’-]*)/giu,
    selfIntroduction: /(?:^|[^\p{L}])(?:[Ii]t['’]s(?: me,?)?|[Tt]his is|[Ii]['’]m|I am|[Mm]y name(?: is|['’]s))\s+(?!(?:Max|Emma|Ava|Léo|Leo|Mona)(?![\p{L}]))\p{Lu}\p{Ll}+/u,
    // « see you », « take care » and « so long » alone are ordinary words of a conversation.
    farewellPhrases: [
      "goodbye", "good bye", "bye", "bye bye", "farewell", "see you later", "see you soon", "see you tomorrow",
      "see you around", "see you next time", "talk to you later", "talk to you soon", "talk soon", "speak soon",
      "good night", "goodnight", "have a good day", "have a nice day", "have a good evening", "have a good one",
      "take care of yourself", "i have to go", "i've got to go", "i gotta go", "i need to go now", "i must go",
      "i'll let you go", "i'm going to hang up", "i'm gonna hang up", "i'm hanging up", "i'll call you back",
      "i'll call you later",
    ],
  },
  speech: {
    addressed: /(?<![\p{L}])(?:you|your|yours|yourself)(?![\p{L}])/iu,
    satisfactionCheck: /(?<![\p{L}])is (?:that|this) (?:really )?what you (?:want(?:ed)? )?(?:to (?:know|hear)|me to (?:say|tell you))|(?<![\p{L}])(?:do you have|have you got|you have|you got) (?:any (?:more |other )?|another |other |more )questions?(?![\p{L}])|^\s*any (?:more |other )?questions?(?![\p{L}])|(?<![\p{L}])(?:(?:do )?you want|would you like) me to (?:go on|continue|carry on|start again|tell you (?:more|the story|what happened))/iu,
    // « I » is a word, not an initial: « Neither did I. » ends there.
    abbreviation: /(?:\b(?:Mr|Mrs|Ms|Dr|Prof|St|etc|vs|e\.g|i\.e)|\b[A-HJ-Z])$/u,
    hesitantLastWords: new Set([
      "um", "uh", "er", "erm", "hmm", "mmh", "well", "like",
      "and", "but", "or", "so", "because", "if", "when", "which", "who",
      "the", "a", "an", "of", "to", "with", "for", "from", "at",
      "i", "he", "she", "we", "they", "my", "your", "his", "our", "their",
    ]),
  },
  video: {
    asksFeeling: /(?<![\p{L}])(?:how (?:do|did|does) (?:you|that|it|this) (?:feel|make you feel)|how (?:are|were) you feeling|what (?:do|did) you feel|(?:does|did) (?:that|it|this) (?:make|leave) you(?!\s+(?:think|say|laugh))|do you feel|your feelings?)(?![\p{L}])/iu,
    asksOnlyWho: /^(?:(?:[Aa]nd|[Bb]ut|[Uu]m|[Ss]o|[Oo]k|[Oo]kay|[Yy]eah|[Yy]es|[Ww]ait)[\s,.…]+)*(?:[Ww]ho(?:['’]s| is| was)\s+\p{Lu}[\p{L}-]+(?:\s*,?\s*again)?|\p{Lu}[\p{L}-]+\s*,?\s*who(?:['’]s| is) that)[\s?.!…]*$/u,
    asksFeelingNow: /(?<![\p{L}])(?:how (?:do|does) (?:you|that|it|this) (?:feel|make you feel)|(?:do|are) you (?:feel|feeling|regret|regretting|afraid|scared|ok|okay|all right|alright)|how are you|your feelings?|today|nowadays|at the moment|now)(?![\p{L}])/iu,
    past: new RegExp([
      String.raw`(?<![\p{L}])(?:was|were|wasn['’]t|weren['’]t)(?![\p{L}])`,
      String.raw`(?<![\p{L}])(?:i|he|she|it|we|they|you)\s+(?:never |just |only |still )?(?:had|did|didn['’]t|got|went|came|saw|said|took|told|heard|found|left|ran|stood|fell|gave|made|thought|knew|felt|kept|put|held|shot|began|broke|drove|sat|woke|couldn['’]t|[\p{L}]{3,}ed)(?![\p{L}])`,
      String.raw`(?<![\p{L}])(?:i|he|she|we|they|you)['’](?:d|ve)\s+[\p{L}]+(?:ed|en)(?![\p{L}])`,
      String.raw`(?<![\p{L}])(?:(?:\p{L}+|\d+) (?:days?|nights?|hours?|evenings?) ago|yesterday|the day before|the night before|that (?:day|night|morning|evening))(?![\p{L}])`,
    ].join("|"), "iu"),
    feelingNow: new RegExp([
      String.raw`(?<![\p{L}])i (?:feel|can['’]t|cannot|can|don['’]t (?:know|understand|want|think)|know|want|think|believe|regret|miss|fear|understand|wish)(?![\p{L}])`,
      String.raw`(?<![\p{L}])(?:it|that|this) (?:makes me|haunts me|eats at me|weighs on me|burns|won['’]t leave me|still hurts|hurts)(?![\p{L}])`,
      String.raw`(?<![\p{L}])i(?:['’]m| am) (?:so |really |just )?(?:afraid|scared|ashamed|cold|tired|lost|empty|alone|sorry|guilty|exhausted|not (?:well|okay|all right)|here|trying)(?![\p{L}])`,
      String.raw`(?<![\p{L}])(?:now|today|these days|at the moment)(?![\p{L}])`,
    ].join("|"), "iu"),
    // Lot M6: what the reader drops before looking for a word shared with a video's texts. Words of three
    // letters or more matter (shorter ones are dropped anyway); proper names are handled apart.
    linkStopwords: ("the and but for nor not yet are was were been being have has had having does did doing done "
      + "will would shall should can could may might must you your yours she her hers him his its our ours they them "
      + "their theirs this that these those there here what which who whom whose when where why how all any both each "
      + "few more most other some such only own same than too very just also then once again ever even still into onto "
      + "from with without about above below over under after before between through during until upon off out "
      + "because while whether though although like get got gets make made say said tell told know knew want wanted "
      + "let lets yes yeah okay well really thing things something anything nothing everything one ones "
      + "isn aren wasn weren don doesn didn won wouldn can couldn shouldn haven hasn hadn").split(" "),
  },
};
