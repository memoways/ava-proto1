/**
 * French rules of the engine, moved here unchanged from their modules (lot M5). French behaviour is the
 * reference of every multilingual lot: a change here is a change of the French game.
 */
import type { Lexicon } from "./types";

export const frLexicon: Lexicon = {
  account: {
    refusals: /\b(?:arr[eê]te[zr]? de|pas besoin de|inutile de|pas oblig[ée]e? de)\s+(?:me\s+|nous\s+)?(?:raconter|d[ée]tailler|d[ée]velopper|expliquer|continuer)|\bne\s+(?:me\s+|nous\s+)?(?:raconte[sz]?|d[ée]taille[sz]?|explique[sz]?|continue[sz]?)\s+(?:pas|rien|plus)/giu,
    requests: [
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
    ],
    continuations: [
      /^(?:(?:d['’]accord|ok|oui|ah|et|alors|bon)[\s,.…!]*)*(?:puis(?:[\s,]+(?:apr[èe]s|ensuite))?|apr[èe]s|ensuite|la suite)(?:[\s,]+(?:quoi|alors))?[\s,.…?!]*$/iu,
      /^(?:(?:d['’]accord|ok|oui|ah|et|alors|bon)[\s,.…!]*)*(?:continue[zr]?|dis[-\s](?:moi|nous)[-\s]en (?:plus|davantage)|dis[-\s]m['’]en (?:plus|davantage))[\s,.…?!]*$/iu,
      /^(?:ok(?:ay)?[\s,.]*)?(?:and then(?: what)?|go on|tell me more)[\s,.…?!]*$/iu,
    ],
    leftover: /^(?:[\p{L}\p{N}'’-]+\s+){0,2}[\p{L}\p{N}'’-]+\s*[.?!…]+\s*/u,
    acceptance: /^(?:(?:euh|oui|ouais|ok|okay|d['’]accord|ah|bon|alors|ben|bah|j['’]ai dit|je dis)[\s,.…!]*)*(?:pourquoi pas|vas[-\s]y|allez[-\s]y|je (?:t['’]|vous )[ée]coute|je veux bien|(?:tu peux|vous pouvez) continuer|go ahead|why not)(?:[\s,.…!]*(?:vas[-\s]y|je t['’][ée]coute|max|emma))*[\s,.…?!]*$/iu,
  },
  memoryDay: {
    days: [
      ["J-2", /(?<![\p{L}-])avant[-\s]hier(?![\p{L}])|(?<![\p{L}])il y a (?:deux|2) jours/giu],
      ["J-1", /(?<![\p{L}-])hier(?![\p{L}])|(?<![\p{L}])il y a (?:un|1) jour(?![\p{L}])/giu],
      ["J-3", /(?<![\p{L}])il y a (?:trois|3) jours/giu],
      ["J-4", /(?<![\p{L}])il y a (?:quatre|4) jours|(?<![\p{L}])le premier jour(?![\p{L}])/giu],
      ["J-5", /(?<![\p{L}])il y a (?:cinq|5) jours/giu],
      ["J-7", /(?<![\p{L}])il y a (?:sept|7) jours|(?<![\p{L}])il y a (?:une|1) semaine/giu],
      ["S-3", /(?<![\p{L}])il y a (?:trois|3) semaines/giu],
      ["M-1", /(?<![\p{L}])il y a (?:un|1) mois/giu],
      ["M-3", /(?<![\p{L}])il y a (?:trois|3) mois/giu],
    ],
    today: /(?<![\p{L}])(?:aujourd['’]hui|ce matin)(?![\p{L}])/iu,
    denial: /(?<![\p{L}])(?:pas|non)[\s,]+$/iu,
    earlier: /(?<![\p{L}])(?:(?:et|juste)\s+avant(?![\p{L}-])|avant (?:[çc]a|cela))/iu,
    fillers: new Set(("alors apres aussi autre autres avais avait avec bah beaucoup ben bien bon cela cette chose comme "
      + "comment comprends continue continuer continuez dans decris detail details dire dis donc dont elle elles encore "
      + "ensuite entendre est etait explique expliquer expliquez fait faire fais hein ils juste les leur lui maintenant "
      + "mais mes moi moment mon nous oui ouais pas passe passer pendant peu peux peut plus pour pourrais pouvez puis "
      + "quand que quel quelle qui quoi racontais raconte raconter racontes racontez rien savoir ses sont suis sur tes "
      + "toi ton tous tout toute tres une vas veux viens voir voudrais vraiment vous aimerais aimerai fois "
      + "finalement fond fin suite exactement vite stp plait merci non ecoute vrai accord").split(" ")),
  },
  gravity: {
    levity: /\b(?:ha(?:\s?ha)+|hi(?:\s?hi)+|ah\s?ah|mdr|lol|blague|rigol\w*|marrant\w*|amusant\w*)\b|[😀-🙏]/iu,
    trivialTerms: [
      "cafe", "cafetiere", "tasse", "odeur", "parfum", "bouilloire", "frigo",
      "refrigerateur", "vaisselle", "assiette", "croissant", "gateau", "tartine", "poignee",
      "radiateur", "lave-vaisselle", "micro-ondes",
    ],
  },
  identity: {
    claims: (other, active) => [
      new RegExp(`\\bje\\s+(?!ne\\s+|n['’]\\s*)suis\\s+(?!pas\\b)${other}\\b`, "i"),
      new RegExp(`\\bje\\s+m['’]appelle\\s+${other}\\b`, "i"),
      new RegExp(`\\bon\\s+m['’]appelle\\s+${other}\\b`, "i"),
      new RegExp(`\\bmon\\s+nom\\s+est\\s+${other}\\b`, "i"),
      new RegExp(`\\bappel(?:ez|le)[- ]?moi\\s+${other}\\b`, "i"),
      new RegExp(`\\ben\\s+tant\\s+que\\s+${other}\\b`, "i"),
      new RegExp(`(?:^|[.!?]\\s+)ici\\s+${other}\\b`, "i"),
      new RegExp(`(?:^|[.!?]\\s+)moi\\s*[,]?\\s*c['’]est\\s+${other}\\b`, "i"),
      new RegExp(`^\\s*c['’]est\\s+${other}\\b(?!\\s+qui\\b)`, "i"),
      new RegExp(`\\b(?:salut|bonjour)\\s+${active}\\b[^.!?]{0,30}[.!?]?\\s*c['’]est\\s+${other}\\b(?!\\s+qui\\b)`, "i"),
    ],
    interruptedClaim: /\b(?:je\s+suis|(?:je|on)\s+m['’]appelle|mon\s+nom\s+est|ici|moi\s*,?\s*c['’]est|appelle[z]?[- ]moi)\s+([\p{L}-]+)\s*(?:…|\.{2,}|[—–])/giu,
  },
  player: {
    selfNaming: /(?:je\s+m['’]\s*appelle|je\s+me\s+(?:nomme|pr[ée]nomme)|mon\s+(?:pr[ée])?nom\s*,?\s*(?:c['’]\s*)?est|appel(?:le|lez|les)[\s-]+moi|on\s+m['’]\s*appelle|moi\s*,?\s*c['’]\s*est|c['’]\s*est\s+moi\s*,?|je\s+suis)\s+([\p{L}][\p{L}'’-]*)/giu,
    selfIntroduction: /(?:^|[^\p{L}])(?:[Cc]['’]est|[Jj]e m['’]appelle|[Jj]e suis|[Ii]ci)\s+(?!(?:Max|Emma|Ava|Léo|Mona)(?![\p{L}]))\p{Lu}\p{Ll}+/u,
    farewellPhrases: [],
  },
  speech: {
    addressed: /(?<![\p{L}])(?:(?:tu|toi|te|ton|ta|tes|vous|votre|vos)(?![\p{L}])|t['’])/iu,
    satisfactionCheck: /c['’]est (?:bien )?(?:[çc]a|cela|ce(?: moment(?:-là)?| passage| que)?)[^?]*(?<![\p{L}])(?:tu|vous) (?:veux|voulez|voulais|vouliez) (?:savoir|entendre|que je)|(?<![\p{L}])(?:tu as|t['’]as|vous avez|as-tu|avez-vous) (?:une |des |d['’]autres )(?:autres? )?questions?(?![\p{L}])|(?<![\p{L}])(?:tu veux|veux-tu|vous voulez|voulez-vous) que je (?:te |vous )?(?:raconte|continue|reprenne)/iu,
    abbreviation: /(?:\b(?:M|Mme|Mlle|Dr|Pr|etc|p|ex)|\b[A-Z])$/u,
    hesitantLastWords: new Set([
      "euh", "heu", "hum", "hmm", "mmh", "ben", "bah", "bon", "enfin", "genre",
      "et", "mais", "ou", "donc", "alors", "puis", "parce", "que", "qui", "car", "si", "comme", "quand",
      "le", "la", "les", "l", "un", "une", "des", "du", "de", "d", "à", "au", "aux", "en", "pour", "avec", "sur", "dans",
      "je", "tu", "il", "elle", "on", "nous", "vous", "ils", "elles", "mon", "ma", "mes", "ton", "ta", "son", "sa",
    ]),
  },
  video: {
    asksFeeling: /(?<![\p{L}])(?:(?:ça|cela)\s+(?:te|vous)\s+(?:fait|rend)(?!\s+(?:penser|dire|rire))|(?:tu\s+te|vous\s+vous)\s+(?:sens|sentez)|(?:te\s+sens-tu|vous\s+sentez-vous|ressens-tu|ressentez-vous)|(?:tu|vous)\s+(?:ressens|ressentez)|(?:ton|votre)\s+ressenti|how do you feel)(?![\p{L}])/iu,
    asksOnlyWho: /^(?:(?:[Ee]t|[Mm]ais|[Ee]uh|[Aa]lors|[Oo]k|[Dd]['’]accord|[Oo]uais|[Oo]ui)[\s,.…]+)*(?:(?:[Cc]['’]est qui|[Qq]ui est|[Qq]ui c['’]est)\s+\p{Lu}[\p{L}-]+(?:\s*,?\s*[Dd]éjà)?|\p{Lu}[\p{L}-]+\s*,?\s*c['’]est qui)[\s?.!…]*$/u,
    asksFeelingNow: /(?<![\p{L}])(?:ça|cela)\s+(?:te|vous)\s+(?:fait|rend|pèse)|(?<![\p{L}])(?:tu|vous)\s+(?:te|vous\s+)?(?:sens|sentez|ressens|ressentez|regrettes?|regrettez|as peur|avez peur)|comment\s+(?:tu|vous)\s+(?:te\s+|vous\s+)?(?:sens|sentez|vas|allez|vis|vivez)|(?:ton|votre)\s+ressenti|aujourd['’]hui|maintenant|en ce moment|how do you feel|how are you/iu,
    past: new RegExp([
      // passé composé / plus-que-parfait with être or avoir
      String.raw`(?<![\p{L}])(?:j['’](?:ai|avais|étais)|(?:tu|il|elle|on)\s+(?:a|avait|était)|(?:nous|ils|elles)\s+(?:avons|avions|ont|avaient|étaient|sommes)|je\s+(?:suis|n['’]ai|l['’]ai|lui\s+ai|les\s+ai|m['’]étais))(?![\p{L}])`,
      // imparfait (3rd and 1st person), passé simple
      String.raw`(?<![\p{L}])(?:c['’]était|[\p{L}]{3,}(?:ait|aient|ais)(?![\p{L}])|[\p{L}]{3,}(?:èrent|a-t-il)(?![\p{L}]))`,
      // time markers of an account
      String.raw`il y a (?:\p{L}+|\d+) (?:jours?|nuits?|heures?|soirs?)|hier|avant-hier|ce (?:jour|soir|matin)-là|ce jour là|la veille`,
    ].join("|"), "iu"),
    pastFalsePositives: new RegExp([
      // words ending like an imparfait that are no verb in the past
      String.raw`(?<![\p{L}])(?:jamais|mauvais|parfait|désormais|portrait|retrait|extrait|attrait|souhait|bienfait|forfait|satisfait|stupéfait|palais|relais|marais|français|anglais)(?![\p{L}])`,
      // conditional present: every « -er » verb, then the common irregular ones
      String.raw`(?<![\p{L}])(?:[\p{L}]+erai(?:s|t|ent)|(?:voudr|pourr|devr|aur|saur|fer|ir|faudr|dir|verr|viendr|tiendr|vaudr|aimer)ai(?:s|t|ent))(?![\p{L}])`,
    ].join("|"), "giu"),
    feelingNow: new RegExp([
      String.raw`(?<![\p{L}])je (?:me sens|ne (?:sais|peux|veux|comprends|supporte|ressens)|sais|peux|veux|voudrais|pense|crois|ressens|regrette|crains|comprends|supporte)(?![\p{L}])`,
      String.raw`(?<![\p{L}])(?:ça|cela) (?:me (?:fait|rend|hante|ronge|pèse|brûle|serre)|ne ressemble plus|ne me quitte)`,
      String.raw`je n['’]arrive (?:plus|pas)|j['’]ai (?:peur|mal|honte|froid|besoin|du mal)(?![\p{L}])|je suis (?:fatigué|perdu|vide|seul|désolé|coupable|à bout|incapable|mal|là)(?![\p{L}])`,
      String.raw`(?<![\p{L}])(?:maintenant|aujourd['’]hui|en ce moment|encore aujourd['’]hui|à présent)(?![\p{L}])`,
    ].join("|"), "iu"),
    // Moved unchanged from `overlayVideoSelector.ts` (lot M6).
    linkStopwords: ("le la les un une des du de d l au aux et ou mais donc ni car que qui quoi dont ce cet cette ces "
      + "je tu il elle on nous vous ils elles me te se lui leur leurs mon ma mes ton ta tes son sa ses notre nos votre vos "
      + "en y a à dans sur sous par pour avec sans vers chez est sont était été être avoir ai as avait ont fait faire "
      + "fera ferai feras ferait font fais vais va vont peut peux pourra dois doit veux veut sais sait dire dit "
      + "pas plus ne n tout tous toute toutes très bien comme quand si ça cela ceci rien encore déjà même aussi alors "
      + "c s j m t qu").split(" "),
  },
};
