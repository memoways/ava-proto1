/**
 * German rules of the engine (lot M9a), written for speech-to-text text like `en.ts`: hesitations, little
 * punctuation, nouns capitalised. Both registers are read, « du » and « Sie », whatever register the screens and
 * characters use: a player may switch, and reading one more form never changes the French or English game.
 * Not reviewed by a native speaker yet; each rule has its sentences in `de.corpus.test.ts`. A rule that does not
 * conclude leaves the decision to the Game Master's evidence.
 *
 * German puts pronouns and verb particles at the end of ordinary sentences (« Das weiß ich », « Hör auf »): the
 * hesitant last words keep only what cannot end a finished sentence.
 */
import type { Lexicon } from "./types";

/** No letter before or after: `\b` only knows ASCII letters, and German words carry umlauts and « ß ». */
const B = String.raw`(?<![\p{L}])`;
const E = String.raw`(?![\p{L}])`;

const OPENERS = String.raw`(?:(?:ähm|äh|ehm|hm|ok|okay|ja|jaa|und|also|gut|na|so|achso|ach so|alles klar)[\s,.…!]*)*`;
const TELL = String.raw`(?:erzählen|erklären|beschreiben|weitermachen|weitererzählen|weiterreden)`;

export const deLexicon: Lexicon = {
  account: {
    refusals: new RegExp([
      String.raw`${B}(?:hör|hört|hören sie)\s+auf(?:,)?\s+(?:mir\s+|uns\s+)?(?:das\s+|es\s+)?(?:zu\s+)?${TELL}`,
      String.raw`${B}(?:du\s+musst|sie\s+müssen|ihr\s+müsst)\s+(?:mir\s+|uns\s+)?(?:das\s+|es\s+)?(?:nichts|nicht)\s+(?:mehr\s+)?(?:zu\s+)?${TELL}`,
      String.raw`${B}(?:kein\s+grund|nicht\s+nötig|unnötig)[,\s]+(?:mir\s+|uns\s+)?(?:das\s+|es\s+|etwas\s+)?(?:zu\s+)?${TELL}`,
      String.raw`${B}(?:erzähl|erzähle|erzählt|erklär|erkläre|beschreib|beschreibe)(?:n\s+sie)?\s+(?:mir\s+|uns\s+)?(?:das\s+|es\s+)?(?:nichts|nicht|bloß\s+nicht)(?:\s+(?:mehr|weiter|davon))?`,
    ].join("|"), "giu"),
    requests: [
      // « erzähl », « erzähl mal », « erzählen Sie » ; not the player's own « ich erzähle dir ».
      new RegExp(String.raw`(?<!${B}ich\s(?:dir\s|ihnen\s|euch\s)?)${B}(?:erzähl|erzähle|erzählt|erzählen\s+sie)${E}(?!\s+(?:mir\s+|uns\s+)?(?:nichts|nicht)${E})`, "iu"),
      new RegExp(String.raw`${B}(?:kannst\s+du|könntest\s+du|willst\s+du|würdest\s+du|können\s+sie|könnten\s+sie|würden\s+sie|wollen\s+sie)${E}[^.?!]{0,40}${B}(?:erzählen|erklären|beschreiben|schildern|weitermachen|weitererzählen)${E}`, "iu"),
      new RegExp(String.raw`(?:^|[.!?,…]\s*)(?:(?:bitte|also|ok|okay|und|dann|na)[\s,]+)*(?:erklär|erkläre|erklären\s+sie|beschreib|beschreibe|beschreiben\s+sie|schildere|schildern\s+sie|mach\s+weiter|machen\s+sie\s+weiter|red\s+weiter)${E}`, "iu"),
      new RegExp(String.raw`${B}(?:im\s+detail|genauer|ausführlicher|mehr\s+details?|alle\s+details|von\s+anfang\s+an|die\s+ganze\s+geschichte|die\s+ganze\s+szene)${E}`, "iu"),
      new RegExp(String.raw`${B}(?:mehr|noch\s+mehr)\s+(?:darüber\s+|davon\s+)?(?:wissen|hören|erfahren)${E}`, "iu"),
      new RegExp(String.raw`${B}was\s+(?:genau\s+)?(?:ist|war)\s+(?:denn\s+|da\s+|genau\s+|dann\s+)*(?:passiert|geschehen|los)${E}|${B}was\s+(?:genau\s+)?(?:passierte|geschah)${E}`, "iu"),
    ],
    continuations: [
      new RegExp(String.raw`^${OPENERS}(?:und\s+)?(?:dann|danach|weiter|und\s+weiter|was\s+dann|und\s+was\s+dann|was\s+(?:passierte|geschah)\s+dann|was\s+ist\s+dann\s+(?:passiert|geschehen)|wie\s+ging\s+es\s+weiter|wie\s+ging['’]s\s+weiter|der\s+rest)[\s,.…?!]*$`, "iu"),
      new RegExp(String.raw`^${OPENERS}(?:erzähl\s+weiter|erzählen\s+sie\s+weiter|mach\s+weiter|machen\s+sie\s+weiter|weiter\s+bitte|bitte\s+weiter)[\s,.…?!]*$`, "iu"),
    ],
    leftover: /^(?:[\p{L}\p{N}'’-]+\s+){0,2}[\p{L}\p{N}'’-]+\s*[.?!…]+\s*/u,
    acceptance: new RegExp(String.raw`^(?:(?:ähm|äh|ja|jaa|jo|ok|okay|also|na|gut|klar|sicher|ich\s+sagte|ich\s+sag(?:e)?)[\s,.…!]*)*(?:warum\s+nicht|wieso\s+nicht|nur\s+zu|leg\s+los|legen\s+sie\s+los|schieß\s+los|gerne?|bitte\s+(?:erzähl|erzählen\s+sie)|ich\s+(?:höre|hör)\s+(?:dir\s+|ihnen\s+|euch\s+)?zu|ich\s+würde\s+(?:das\s+)?gerne?\s+hören|(?:du\s+kannst|sie\s+können)\s+(?:weitermachen|weitererzählen|erzählen))(?:[\s,.…!]*(?:nur\s+zu|leg\s+los|ich\s+höre\s+(?:dir\s+|ihnen\s+)?zu|bitte|max|emma))*[\s,.…?!]*$`, "iu"),
  },
  memoryDay: {
    days: [
      ["J-2", /(?<![\p{L}])(?:vorgestern|vor (?:zwei|2) tagen)(?![\p{L}])/giu],
      ["J-1", /(?<![\p{L}])(?:gestern|vor (?:einem|1) tag)(?![\p{L}])/giu],
      ["J-3", /(?<![\p{L}])vor (?:drei|3) tagen(?![\p{L}])/giu],
      ["J-4", /(?<![\p{L}])(?:vor (?:vier|4) tagen|am ersten tag)(?![\p{L}])/giu],
      ["J-5", /(?<![\p{L}])vor (?:fünf|5) tagen(?![\p{L}])/giu],
      ["J-7", /(?<![\p{L}])(?:vor (?:sieben|7) tagen|vor (?:einer|1) woche)(?![\p{L}])/giu],
      ["S-3", /(?<![\p{L}])vor (?:drei|3) wochen(?![\p{L}])/giu],
      ["M-1", /(?<![\p{L}])vor (?:einem|1) monat(?![\p{L}])/giu],
      ["M-3", /(?<![\p{L}])vor (?:drei|3) monaten(?![\p{L}])/giu],
    ],
    today: /(?<![\p{L}])(?:heute|heute früh)(?![\p{L}])/iu,
    denial: /(?<![\p{L}])nicht[\s,]+$/iu,
    earlier: /(?<![\p{L}])(?:davor|und vorher|kurz vorher)(?![\p{L}])/iu,
    // Folded: umlauts lose their dots.
    fillers: new Set(("aber alle alles also auch bitte dabei dann danach das dass denn der die dir doch erklar erklare erklaren "
      + "erzahl erzahle erzahlen es etwas genau geschah geschehen ging halt ich ist kannst konnen konntest mal mehr mich mir "
      + "nicht noch nun okay passiert passierte schon sie und uns verstehe von war was weiter weitererzahlen wie wirklich "
      + "wissen wurde wurden zu zum").split(" ")),
  },
  gravity: {
    // Read on the folded sentence: « Spaß » keeps its « ß », umlauts lose their dots.
    levity: /(?<![\p{L}])(?:ha(?:\s?ha)+|hi(?:\s?hi)+|he(?:\s?he)+|lol|witz(?:e|ig\p{L}*)?|scherz\p{L}*|lustig\p{L}*|amusant\p{L}*)(?![\p{L}])|[😀-🙏]/iu,
    // Folded nouns; German plurals that do not end in « s » are written out.
    trivialTerms: [
      "kaffee", "kaffeemaschine", "tasse", "tassen", "becher", "geruch", "geruche", "duft", "parfum", "wasserkocher",
      "kuhlschrank", "geschirr", "spulmaschine", "teller", "croissant", "kuchen", "toastbrot", "turgriff", "turklinke",
      "heizung", "heizkorper", "mikrowelle",
    ],
  },
  identity: {
    claims: (other, active) => {
      // « Ich bin Emma begegnet » (I met Emma) and « Ich bin Emmas Freundin » name someone else: they are not claims.
      const alone = `${other}(?=\\s*(?:$|[.,!?…;:—–]|und\\b|hier\\b))`;
      const notPossessive = `${other}(?![\\p{L}'’])`;
      return [
        new RegExp(`(?<![\\p{L}])ich\\s+bin\\s+(?!nicht\\s)${alone}`, "iu"),
        new RegExp(`(?<![\\p{L}])ich\\s+hei(?:ß|ss)e\\s+${notPossessive}`, "iu"),
        new RegExp(`(?<![\\p{L}])mein\\s+name\\s+ist\\s+${notPossessive}`, "iu"),
        new RegExp(`(?<![\\p{L}](?:nicht|nie)\\s)(?<![\\p{L}])(?:nenn|nennt|nennen\\s+sie)\\s+mich\\s+${notPossessive}`, "iu"),
        new RegExp(`(?:^|[.!?]\\s+)hier\\s+(?:ist|spricht)\\s+${alone}`, "iu"),
        new RegExp(`(?:^|[.!?]\\s+)${other}\\s+(?:hier|am\\s+apparat)(?=\\s*(?:$|[.,!?…]))`, "iu"),
        new RegExp(`(?<![\\p{L}])ich\\s+bin['’]s\\s*,?\\s+${alone}`, "iu"),
        new RegExp(`(?<![\\p{L}])(?:hallo|hi|hey|guten\\s+tag)\\s+${active}(?![\\p{L}])[^.!?]{0,30}[.!?]?\\s*(?:hier\\s+(?:ist|spricht)|ich\\s+bin['’]?s?\\s*,?)\\s+${alone}`, "iu"),
      ];
    },
    interruptedClaim: /(?<![\p{L}])(?:ich\s+bin(?:['’]s)?|ich\s+hei(?:ß|ss)e|mein\s+name\s+ist|hier\s+(?:ist|spricht)|nenn(?:en\s+sie)?\s+mich)\s+([\p{L}-]+)\s*(?:…|\.{2,}|[—–])/giu,
  },
  player: {
    selfNaming: /(?<![\p{L}])(?:mein\s+name\s+ist|ich\s+hei(?:ß|ss)e|man\s+nennt\s+mich|(?:alle|sie)\s+nennen\s+mich|nenn(?:en\s+sie)?\s+mich|ich\s+bin['’]s\s*,?|hier\s+(?:ist|spricht)|ich\s+bin)\s+([\p{L}][\p{L}'’-]*)/giu,
    // Nouns are capitalised in German: « Ich bin Lehrer » is kept as a possible introduction too; it is only quoted
    // back to the Game Master on a later call.
    selfIntroduction: /(?:^|[^\p{L}])(?:[Ii]ch bin(?:['’]s,?)?|[Hh]ier ist|[Hh]ier spricht|[Ii]ch hei(?:ß|ss)e|[Mm]ein Name ist)\s+(?!(?:Max|Emma|Ava|Léo|Leo|Mona)(?![\p{L}]))\p{Lu}\p{Ll}+/u,
    // « bis dann », « ich melde mich » and « mach weiter » also open ordinary sentences: left out.
    farewellPhrases: [
      "auf wiedersehen", "auf wiederhören", "tschüss", "tschüs", "tschau", "ciao", "servus", "adieu", "bye",
      "bis bald", "bis später", "bis morgen", "bis zum nächsten mal", "mach's gut", "machs gut", "macht's gut",
      "gute nacht", "schönen tag noch", "einen schönen tag", "schönen abend noch", "ich muss gehen",
      "ich muss jetzt gehen", "ich muss los", "ich muss jetzt los", "ich lege auf", "ich lege jetzt auf",
      "ich rufe dich zurück", "ich rufe sie zurück", "ich rufe später wieder an",
    ],
  },
  speech: {
    // Case-sensitive: « Sie », « Ihnen », « Ihr » address the person; « sie » is she or they. A « Sie » followed
    // by a verb of the third person singular is she (« Sie war nicht da »).
    addressed: /(?<![\p{L}])(?:[Dd]u|[Dd]ich|[Dd]ir|[Dd]ein(?:e|en|em|er|es)?|[Ee]uch|[Ee]uer|[Ee]ure(?:n|m|r|s)?|Ihnen|Ihr(?:e|en|em|er|es)?|Sie(?!\s+(?:war|hat|ist|hatte|wollte|sagte|kam|ging|wird|kann|konnte|musste|weiß|wusste|lag|stand|rief)(?![\p{L}])))(?![\p{L}])/u,
    satisfactionCheck: /(?<![\p{L}])(?:ist|war) (?:es|das)(?: das)?,? was (?:du|sie|ihr) (?:wissen|hören) (?:wolltest|wollten|willst|wollen|wolltet)|(?<![\p{L}])wollte(?:st|n)? (?:du|sie|ihr) das (?:wissen|hören)|(?<![\p{L}])(?:hast du|haben sie|habt ihr) (?:noch )?(?:weitere |andere |mehr )?fragen(?![\p{L}])|^\s*(?:noch )?(?:weitere |andere )?fragen\s*\?|(?<![\p{L}])(?:soll ich|(?:möchtest|willst) du,? dass ich|(?:möchten|wollen) sie,? dass ich) (?:weiter(?:erzählen|erzähle|machen|mache|reden|rede)?|fortfahren|fortfahre|von vorne anfangen)(?![\p{L}])/iu,
    // « z. B. », « usw. », « Hr. », an initial, and a date (« am 3. Dezember ») do not end a sentence.
    abbreviation: /(?:(?<![\p{L}])(?:Hr|Fr|Dr|Prof|St|Nr|usw|bzw|ca|evtl|vgl|etc|z|d|u|z\.\s?B|d\.\s?h|u\.\s?a)|\b[A-Z]|(?<![\p{L}])(?:[Aa]m|[Vv]om|[Zz]um|[Bb]is zum|[Dd]en|[Dd]em|[Dd]er|[Aa]b|[Ss]eit dem)\s+\d{1,2})$/u,
    // Folded like the reader (no accents, a-z). Pronouns, « das », « es » and verb particles (auf, an, aus, mit,
    // zu, ein, um…) end ordinary German sentences: they are left out.
    hesitantLastWords: new Set([
      "ahm", "ah", "ehm", "hm", "hmm", "mmh", "naja", "sozusagen", "quasi",
      "und", "aber", "oder", "weil", "dass", "wenn", "ob", "sondern", "obwohl", "als",
      "der", "den", "dem", "des", "eine", "einen", "einem", "einer", "fur", "von", "bei", "in",
      "mein", "meine", "dein", "deine", "unser", "unsere",
    ]),
  },
  video: {
    asksFeeling: /(?<![\p{L}])(?:wie (?:fühlst du dich|fühlen sie sich|fühlt ihr euch|geht es (?:dir|ihnen|euch) (?:damit|dabei)|geht['’]s (?:dir|ihnen) (?:damit|dabei)|war das für (?:dich|sie)|ist das für (?:dich|sie))|was (?:fühlst|empfindest) du|was (?:fühlen|empfinden) sie|(?:fühlst du|fühlen sie) (?:dich|sich)|(?:macht|lässt) (?:dich|sie) das (?:traurig|wütend|fertig|kaputt|angst|nicht los)|(?:deine|ihre|eure) gefühle?)(?![\p{L}])/iu,
    asksOnlyWho: /^(?:(?:[Uu]nd|[Aa]ber|[Ää]hm|[Ää]h|[Aa]lso|[Oo]k|[Oo]kay|[Jj]a|[Mm]oment|[Nn]a|[Ww]arte)[\s,.…]+)*(?:[Ww]er (?:ist|war) (?:denn |eigentlich |nochmal )?(?!(?:Ihr|Ihre|Ihren|Sie|Du|Dein|Deine)(?![\p{L}]))\p{Lu}[\p{L}-]+(?:\s*,?\s*(?:nochmal|noch mal|nochmals|eigentlich|denn))?|\p{Lu}[\p{L}-]+\s*,?\s*wer (?:ist|war) (?:das|der|die)(?:\s*,?\s*(?:nochmal|denn))?)[\s?.!…]*$/u,
    asksFeelingNow: /(?<![\p{L}])(?:wie (?:fühlst du dich|fühlen sie sich|geht es (?:dir|ihnen|euch)|geht['’]s(?: dir| ihnen)?)|(?:fühlst du|fühlen sie) (?:dich|sich)|(?:hast du|haben sie) angst|bereust du|bereuen sie|(?:macht|lässt) (?:dich|sie) das (?:traurig|wütend|fertig|kaputt|angst|nicht los)|(?:deine|ihre) gefühle?|jetzt|heute|heutzutage|im moment|momentan)(?![\p{L}])/iu,
    past: new RegExp([
      // Präteritum of sein, haben, werden, modals and the verbs of an account
      String.raw`${B}(?:war|waren|warst|wart|hatte|hatten|hattest|wurde|wurden|ging|gingen|kam|kamen|sah|sahen|sagte|sagten|stand|standen|fiel|lag|saß|rief|fuhr|lief|wusste|dachte|fand|nahm|gab|hielt|ließ|blieb|stieg|trat|schrie|hörte|machte|wollte|konnte|musste|sollte|durfte|starb|verschwand|passierte|geschah)${E}`,
      // Perfekt: auxiliary, then a participle within a few words
      String.raw`${B}(?:habe|hab|hat|haben|habt|hast|bin|ist|sind|seid|bist)\s+(?:[\p{L}]+\s+){0,5}?(?:ge[\p{L}]{2,}(?:t|en)|passiert|verloren|verschwunden|vergessen|bekommen|erzählt|entdeckt|erkannt|verlassen|gestorben|zerbrochen|erschossen|versucht)${E}`,
      // time markers of an account
      String.raw`${B}(?:gestern|vorgestern|damals|am vorabend|am abend davor|in (?:dieser|jener|der) nacht|an (?:diesem|jenem|dem) (?:tag|abend|morgen)|vor (?:\p{L}+|\d+) (?:tagen|nächten|stunden|wochen|abenden))${E}`,
    ].join("|"), "iu"),
    feelingNow: new RegExp([
      String.raw`${B}ich (?:fühle mich|fühle|weiß nicht|kann nicht|will nicht|verstehe nicht|ertrage|weiß|kann|will|möchte|denke|glaube|bereue|vermisse|fürchte|verstehe|hoffe|wünschte|schäme mich)${E}`,
      String.raw`${B}(?:das|es) (?:macht mich|verfolgt mich|lässt mich nicht los|lastet auf mir|frisst mich auf|quält mich|zerreißt mich|tut (?:mir )?(?:noch )?weh|tut mir leid)${E}`,
      String.raw`${B}ich (?:bin|habe|hab) (?:so |wirklich |einfach |ganz |solche |noch )?(?:müde|verloren|leer|allein|erschöpft|schuldig|traurig|kaputt|am ende|nicht in ordnung|hier|angst|schmerzen|keine kraft)${E}|${B}mir ist (?:so )?(?:kalt|schlecht)${E}`,
      String.raw`${B}(?:jetzt|heute|im moment|momentan|immer noch|noch heute|inzwischen)${E}`,
    ].join("|"), "iu"),
    // What the reader drops before looking for a word shared with a video's texts (folded by the reader). Words of
    // three letters or more matter; proper names are handled apart.
    linkStopwords: ("der die das den dem des ein eine einen einem einer eines und oder aber denn doch nicht kein keine "
      + "keinen ich du er sie es wir ihr mich dich sich uns euch mir dir ihm ihn ihnen mein meine dein deine sein seine "
      + "ihre unser euer ist sind war waren bin bist seid wird werden wurde wurden hat habe haben hatte hatten kann "
      + "konnte muss musste will wollte soll sollte darf mag gibt gab mit von bei aus nach vor zum zur auf unter über "
      + "für durch gegen ohne bis seit als wie wenn dass weil ob auch noch schon nur sehr dann hier dort was wer wo "
      + "wann warum welche welcher welches dieser diese dieses jener alle alles etwas nichts viel mehr immer wieder "
      + "nein okay also gut einfach mal halt eben sagen sagte gesagt machen macht gemacht wissen weiß wusste").split(" "),
    nounsCapitalized: true,
    storyNames: ["anne", "agotha", "philippe", "peter", "lise", "mona", "rosa", "leo", "max", "emma", "ava"],
  },
};
