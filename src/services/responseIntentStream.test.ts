import { describe, expect, it } from 'vitest';
import { resetSessionLocaleForTests, setSessionLocale } from '@/services/locale/runtime';
import { ResponseIntentParser, SPEECH_BOUNDARY, stripTrailingGarble, ACTIVE_RESPONSE_STREAM_CONTRACT, buildResponseStreamContract, isResponseStreamContractVariant } from './responseIntentStream';
const context = { characterKey: 'max' as const, displayName: 'Max Lorenzo', characterId: '11111111-1111-4111-8111-111111111111', notionPageId: '30362322e5958011ad7bffb1ed6772bc', environmentId: 'sandbox-ulrich', promptUpdatedAt: '2026-10-13T00:00:00Z' };
const header = JSON.stringify({ goal: 'Rassurer sans divulguer', points: ['Écouter'] }) + SPEECH_BOUNDARY;
function parser() { const spoken: string[] = []; const intents: unknown[] = []; return { spoken, intents, p: new ResponseIntentParser(context, i => intents.push(i), s => spoken.push(s)) }; }
describe('a question hands the turn over (3 Dec 2026)', () => {
  const say = (speech: string) => {
    const wire = header + speech;
    let last = '';
    for (let i = 0; i <= wire.length; i++) {
      const { p, spoken } = parser(); p.push(wire.slice(0, i)); p.push(wire.slice(i));
      last = p.finish(true);
      expect(spoken.join(' ')).toBe(last);
      expect(p.generated.trim()).toBe(last);
    }
    return last;
  };
  it('never speaks what follows the question (session 1f7715ae)', () => {
    expect(say('Tu as quitté l’appel. Tu peux me dire ce qui s’est passé ? Ensuite… Ava est toujours enfermée dans sa chambre.'))
      .toBe('Tu as quitté l’appel. Tu peux me dire ce qui s’est passé ?');
  });
  it('keeps questions that follow each other, a short opening echo and quoted questions', () => {
    expect(say('Il s’est passé quelque chose ? Tu vas bien ?')).toBe('Il s’est passé quelque chose ? Tu vas bien ?');
    expect(say('Tagada ? C’est vraiment ton prénom ?')).toBe('Tagada ? C’est vraiment ton prénom ?');
    expect(say('Quoi ? Je ne comprends pas.')).toBe('Quoi ? Je ne comprends pas.');
    expect(say('Elle m’a crié « Pourquoi ? » et elle est partie.')).toBe('Elle m’a crié « Pourquoi ? » et elle est partie.');
  });
  it('a cut unterminated tail never fails the turn', () => {
    expect(say('Tu es toujours là ? Parce que « je')).toBe('Tu es toujours là ?');
  });
});
describe('stray tail at the end of a reply (3 Dec 2026)', () => {
  const say = (speech: string) => {
    const wire = header + speech;
    let last = '';
    for (let i = 0; i <= wire.length; i++) {
      const { p, spoken } = parser(); p.push(wire.slice(0, i)); p.push(wire.slice(i));
      last = p.finish(true);
      expect(spoken.join(' ')).toBe(last);
      expect(p.generated.trim()).toBe(last);
    }
    return last;
  };
  it.each([
    // The four replayed replies of speech lot 6, then the ones heard live.
    ['Hier soir, il a appris pour Mona. Après… chacun s’est enfermé. қурул', 'Hier soir, il a appris pour Mona. Après… chacun s’est enfermé.'],
    ['Oui… à tout à l’heure.ախոս', 'Oui… à tout à l’heure.'],
    ['Le fusil, les mensonges. Là, je ne vois plus la suite très clairement. аҧс', 'Le fusil, les mensonges. Là, je ne vois plus la suite très clairement.'],
    ['Elle a trouvé un thermos encore chaud sous le siège. шықәса', 'Elle a trouvé un thermos encore chaud sous le siège.'],
    ['Léo avait déjà tiré sur Karine, pour protéger Louise.cuntegn…', 'Léo avait déjà tiré sur Karine, pour protéger Louise.'],
    ['Après ça… je ne sais pas si elle voudra encore m’entendre. авази…', 'Après ça… je ne sais pas si elle voudra encore m’entendre.'],
    ['J’ai menti sur ce que j’avais fait de lui. ગંભ', 'J’ai menti sur ce que j’avais fait de lui.'],
    ['Quand tout ça sera allé jusqu’au bout. ฝ่ายขายข่าว…', 'Quand tout ça sera allé jusqu’au bout.'],
    // 20 Dec 2026, gpt-5.6-luna: the four heard since the first guard (15, 16 and 20 Dec ×2), then other languages.
    ['Je voudrais la faire sortir, mais je ne sais même pas si quelqu’un nous laissera l’approcher. unerquicklich…',
      'Je voudrais la faire sortir, mais je ne sais même pas si quelqu’un nous laissera l’approcher.'],
    ['J’ai dit que je ne sais pas ce qui va se passer pour Mona. Elle est dans un camp, et Ava vient seulement de l’apprendre… elle espérait la retrouver._RGCTX…',
      'J’ai dit que je ne sais pas ce qui va se passer pour Mona. Elle est dans un camp, et Ava vient seulement de l’apprendre… elle espérait la retrouver.'],
    ['Pour que ça me laisse tranquille. Il a trouvé la clé sans chercher. geschniegelt…', 'Pour que ça me laisse tranquille. Il a trouvé la clé sans chercher.'],
    ['Je ne sais pas comment la regarder après avoir pointé ce fusil sur elle. qa…', 'Je ne sais pas comment la regarder après avoir pointé ce fusil sur elle.'],
    ['She went out. I never saw her again. unerquicklich…', 'She went out. I never saw her again.'],
    ['Sie ist gegangen. Ich weiß es nicht. geschniegelt…', 'Sie ist gegangen. Ich weiß es nicht.'],
    ['Il est parti tôt. _RGCTX', 'Il est parti tôt.'],
    // 27 Dec 2026: the two heard after the 20 Dec guard (21 and 25 Dec), then variants.
    ['Emma non plus, peut-être. Pour Ava, je ne sais pas ce qu’elle a compris de moi. 天天中彩票qq…',
      'Emma non plus, peut-être. Pour Ava, je ne sais pas ce qu’elle a compris de moi.'],
    ['Anne et moi avons tiré au même moment. Je revois encore son corps tomber, et je n’arrive pas à… geschniegelt…',
      'Anne et moi avons tiré au même moment. Je revois encore son corps tomber, et je n’arrive pas à…'],
    ['Je ne sais pas. ab天c', 'Je ne sais pas.'],
    ['Elle est partie... unerquicklich...', 'Elle est partie...'],
  ])('never speaks it: %s', (speech, expected) => {
    expect(say(speech)).toBe(expected);
  });
  it.each([
    'Je parle de Mona. Louise',
    'Il m’a dit. Ich weiß es nicht.',
    'She left. I don’t know why',
    'Se fue. No sé nada…',
    'J’avais le fusil…et',
    'Je ne sais pas… vraiment',
    'On prend des choses, p.ex',
    'Tout est sur memoways.com.',
    // 20 Dec 2026: real endings of the same shape that must stay whole.
    'Elle est enfermée. Je... je peux aller voir si elle veut. Mais...',
    'Je n’arrive pas à imaginer. Je... C’est... c’est vide. Je...',
    'Il dormait sous les poutres, là, à la montagne. Les autres, non. Je…',
    'Je ne sais pas. Peut-être…',
    'Je l’ai vu partir… et puis… rien…',
    'I don’t know. Maybe…',
    'Ich weiß nicht. Vielleicht…',
    'Er hat es gesagt. Und dann… nichts.',
    // 27 Dec 2026: every « … word » ending heard in French until then that is not stray.
    'Je suis juste... là.',
    'Moi, j’arrive après. Enfin… j’essaie.',
    'Elle... elle est déjà... chamboulée.',
    'Il était dans les mains, et je n’ai pas su… protéger.',
    'C’est compliqué… vraiment.',
    'Va lui parler. Et… merci.',
    'Ce que j’ai fait… là-haut.',
    'Je ne l’ai pas ramené. Je… voilà.',
    'Il était déjà mort sous l’abri… écrasé.',
    'Il m’avait dit s’appeler Peter. Puis… Lise.',
    'Quand je pense à ce qui va changer, je… attends.',
  ])('keeps legitimate speech: %s', speech => {
    const out = say(speech);
    expect(out.replace(/…$/, '')).toBe(speech.replace(/…$/, ''));
  });
});
describe('stripTrailingGarble leaves the hang-up marker (removed by endCallMarker.ts) and a lower case after « ? » alone', () => {
  it.each([
    'Tu veux savoir ? non…',
    'Écoute, j\'ai plus envie de discuter avec toi. [END_CALL]…',
    'Listen, I don\'t want to talk to you anymore. [END_CALL]',
    'Écoute, j\'ai plus envie de discuter avec toi. [END_CALL].',
  ])('%s', text => {
    expect(stripTrailingGarble(text)).toBe(text);
  });
  it.each(['en', 'de'] as const)('keeps a word after a suspension outside French (%s)', locale => {
    for (const text of ['I went back… check…', 'Ich ging zurück… geschniegelt…', 'Er sagte… schön…']) {
      expect(stripTrailingGarble(text, locale)).toBe(text);
    }
  });
});
describe('P1 private intent and safe speech', () => {
  it('puts the exact-name rule in the output contract', () => {
    expect(buildResponseStreamContract(360)).toContain('jamais Eva');
  });
  it('rewrites a drifted Ava spelling before it is spoken, even split across fragments', () => {
    const wire = header + 'Eva m\'a laissé un mot. Éva ne répond plus. ';
    for (let i = 0; i <= wire.length; i++) {
      const { p, spoken } = parser(); p.push(wire.slice(0, i)); p.push(wire.slice(i));
      expect(p.finish()).toBe('Ava m\'a laissé un mot. Ava ne répond plus.');
      expect(spoken.join(' ')).not.toMatch(/\b[EÉ]va\b/);
    }
  });
  it('accepts all header fragment boundaries without leaking a private character', () => {
    for (let i = 0; i <= header.length; i++) {
      const {p, spoken, intents} = parser(); p.push(header.slice(0,i)); expect(spoken).toEqual([]);
      p.push(header.slice(i)); p.push('Oui. '); expect(spoken).toEqual(['Oui.']); expect(intents).toHaveLength(1); expect(p.finish()).toBe('Oui.');
    }
  });
  it.each(['\r\n<speech>\r\n', '\\n<speech>\\n', '\n\n<speech>\n\n', '<speech>'])('accepts equivalent marker layout %j without speaking private JSON', boundary => {
    const wire = JSON.stringify({ goal: 'PRIVATE_HEADER', points: [] }) + boundary + 'Je vous écoute.';
    for (let i = 0; i <= wire.length; i++) {
      const { p, spoken } = parser(); p.push(wire.slice(0, i)); p.push(wire.slice(i));
      expect(p.finish()).toBe('Je vous écoute.');
      expect(spoken).toEqual(['Je vous écoute.']);
    }
  });
  it.each(['{}', '{"goal":"x","points":[],"secret":"y"}', '{"goal":"x","points":[5]}', '```json\n{}', '{"goal":"' + 'x'.repeat(241) + '","points":[]}'])('rejects invalid intent %s before speech', value => {
    const {p,spoken} = parser(); expect(() => p.push(value + SPEECH_BOUNDARY + 'Bonjour. ')).toThrow(); expect(spoken).toEqual([]);
  });
  it('rejects missing intent, unterminated quotes and empty completion', () => {
    const {p} = parser(); p.push(header + '« Une phrase.'); expect(() => p.finish()).toThrow();
    expect(() => parser().p.finish()).toThrow(); const empty = parser(); empty.p.push(header); expect(() => empty.p.finish()).toThrow();
  });
  it('consumes an optional terminal speech closing marker at every fragment boundary', () => {
    const speech = 'Je vous écoute.';
    const wire = header + speech + '\n</speech>\n';
    for (let i = 0; i <= wire.length; i++) {
      const {p, spoken} = parser();
      p.push(wire.slice(0, i)); p.push(wire.slice(i));
      expect(p.finish(true)).toBe(speech);
      expect(spoken).toEqual([speech]);
      expect(p.generated.trim()).toBe(speech);
    }
  });
  it.each([
    'Une phrase incomplète\n</speech>',
    '« Une citation non fermée.\n</speech>',
    'Bonjour.\n</speech> Autre phrase.',
    'Bonjour.\n</speech><speech>',
  ])('keeps malformed speech closed with a terminal marker: %s', speech => {
    const {p} = parser();
    expect(() => { p.push(header + speech); p.finish(); }).toThrow();
  });
  it('holds abbreviations, decimal numbers and open quotations across fragments', () => {
    const {p,spoken} = parser(); p.push(header + 'M.'); expect(spoken).toEqual([]); p.push(' Munz dit « Je suis Emma.'); expect(spoken).toEqual([]);
    p.push(' » Il est 3.5 heures. '); expect(spoken).toEqual(['M. Munz dit « Je suis Emma. » Il est 3.5 heures.']); p.finish();
  });
  it('guards cumulative identity and never releases an incomplete foreign claim', () => {
    const {p,spoken} = parser(); p.push(header + 'Bonjour. Je suis Em'); expect(spoken).toEqual(['Bonjour.']); expect(() => p.push('ma. ')).toThrow(); expect(spoken).toEqual(['Bonjour.']);
  });
  it('allows closed quotations but blocks the same claim outside quotations', () => {
    const {p,spoken} = parser(); p.push(header + 'Elle a dit « Je suis Emma. » Puis elle est partie. '); p.finish(); expect(spoken).toHaveLength(1);
    const other = parser(); expect(() => other.p.push(header + 'Je suis Emma. ')).toThrow();
  });
  it('never sends a repeated JSON header or tags to the synth', () => {
    const {p,spoken} = parser(); expect(() => p.push(header + '{"goal":"private"}. ')).toThrow(); expect(spoken).toEqual([]);
  });
  it.each(["Moi, ça va. Non. J'en sais rien. Mais elle…", 'Je la laisserai pas toute seule.', 'Je… je sais pas. Emma, elle… elle reste Emma. Hein ?', 'Je... non. C’est pas...', 'Max, il… bon.', 'Emma, elle —', 'Je suis Max… enfin. Je suis fatigué…', 'Je suis le… enfin, leur père.', 'Elle disait « Je suis Emma… »'])('préserve les reprises et suspensions volontaires à chaque frontière : %s', speech => {
    const wire = header + speech;
    for (let split = 0; split <= wire.length; split++) {
      const { p, spoken } = parser(); p.push(wire.slice(0, split)); p.push(wire.slice(split));
      expect(p.finish(true)).toBe(speech);
      expect(spoken.join(' ')).toBe(speech);
    }
  });
  it('laisse désigner Léo ou Ava par une phrase suspendue, en anglais', () => {
    setSessionLocale('en');
    try {
      for (const speech of ['This is Leo… my son.', 'This is Ava… before the camp.']) {
        const {p,spoken} = parser(); p.push(header + speech + ' '); p.finish(); expect(spoken.join(' ')).toContain(speech.replace('Leo', 'Léo'));
      }
      expect(() => parser().p.push(header + 'I’m Leo… and I know. ')).toThrow();
    } finally { resetSessionLocaleForTests(); }
  });
  it.each(['Je suis Em…', 'Je suis Leo…', 'Je suis Lé…', 'Je suis Em...ma.', 'Je m’appelle Em…', 'je suis em…', 'Ici Em…', 'Une phrase incomplète', '« Emma, elle…', '{"parole":"Bloqué"}…'])('refuse encore les identités et réponses incomplètes : %s', speech => {
    const { p } = parser();
    expect(() => { p.push(header + speech); p.finish(); }).toThrow();
  });
});


describe('lot 3 — terminal closing residue', () => {
  it('distingue fin technique et pensée ouverte dans le même budget', () => {
    const contract = buildResponseStreamContract(360);
    expect(contract).not.toContain('achève ta réponse');
    expect(contract).toContain('fin technique normale');
    expect(contract).toContain('pensée peut rester ouverte');
    expect(contract).toContain('96 mots maximum');
    expect(contract).toContain('goal : 8 mots maximum');
  });
  it('livre le contenu avant de rester ouvert, sans longueur visée ni fin imposée', () => {
    const contract = buildResponseStreamContract(360, 'v1');
    expect(contract.indexOf("Livre d'abord le contenu")).toBeLessThan(contract.indexOf('pensée peut rester ouverte'));
    expect(contract).toContain("c'est une sécurité technique, pas une longueur à atteindre");
    expect(contract).not.toMatch(/Vise deux|autour de 60 mots|Termine sur une accroche|fil de ton drame/);
    expect(contract).toContain('ta réplique s\'arrête dessus');
    expect(contract).not.toContain('sans explication ni conclusion ajoutée pour achever la pensée');
  });
  it('lot P — lived_v2, joué par défaut, remplace seulement la consigne de livraison de v1', () => {
    expect(ACTIVE_RESPONSE_STREAM_CONTRACT).toBe('lived_v2');
    const v1 = buildResponseStreamContract(360, 'v1');
    const lived = buildResponseStreamContract(360);
    expect(buildResponseStreamContract(360, 'lived_v2')).toBe(lived);
    expect(lived).not.toContain("Livre d'abord le contenu");
    expect(lived).not.toContain("Choisis l'essentiel");
    expect(lived).toContain("depuis ce que tu as vécu");
    expect(lived).toContain("tu n'énumères jamais plusieurs faits à la suite");
    expect(lived.indexOf('depuis ce que tu as vécu')).toBeLessThan(lived.indexOf('pensée peut rester ouverte'));
    // Everything else in the contract is identical.
    const strip = (text: string) => text.replace(/Choisis l'essentiel[^]*?boucler\./, '').replace(/Si la demande est large[^]*?boucler\./, '');
    expect(strip(lived)).toBe(strip(v1));
    expect(isResponseStreamContractVariant('lived_v2')).toBe(true);
    expect(isResponseStreamContractVariant('v3')).toBe(false);
  });
  it('garde la limite de mots sous le budget, plafonnée à 180 mots', () => {
    expect(buildResponseStreamContract(700)).toContain('180 mots maximum');
    expect(buildResponseStreamContract(2000)).toContain('180 mots maximum');
    expect(buildResponseStreamContract(480)).toContain('136 mots maximum');
    expect(buildResponseStreamContract(220)).toContain('50 mots maximum');
    expect(buildResponseStreamContract(100)).toContain('22 mots maximum');
  });
  it('forbids model-generated closing markers in the effective contract', () => {
    expect(buildResponseStreamContract(220)).toContain('Ne ferme jamais <speech>');
  });
  it('accepts only the known T2 residue after confirmed normal completion at every token boundary', () => {
    const speech = 'Je vous écoute.';
    const wire = header + speech + '\n</speech';
    for (let split = 0; split <= wire.length; split++) {
      const { p, spoken } = parser();
      p.push(wire.slice(0, split)); p.push(wire.slice(split));
      expect(p.finish(true)).toBe(speech);
      expect(spoken).toEqual([speech]);
      expect(p.generated.trim()).toBe(speech);
    }
  });
  it.each(['Une phrase coupée', '« Une citation.', 'Je suis Em…', 'Je suis Emma.', '{"goal":"privé"}.'])('never rescues unsafe speech %s', speech => {
    const { p } = parser();
    expect(() => { p.push(header + speech + '\n</speech'); p.finish(true); }).toThrow();
  });
  it.each(['</spe', '</speech x', '</other>', '</speech> Autre phrase.', '</speech><speech>'])('rejects other residues %s', residue => {
    const { p } = parser();
    expect(() => { p.push(header + 'Bonjour.\n' + residue); p.finish(true); }).toThrow();
  });
  it('requires a normal upstream completion for a truncated closing marker', () => {
    const { p } = parser(); p.push(header + 'Bonjour.\n</speech');
    expect(() => p.finish(false)).toThrow();
  });
});

describe('G1 — open final thought and gravity guard', () => {
  it('speaks an unpunctuated final fragment as a suspension after a normal stop', () => {
    const { p, spoken } = parser();
    p.push(header + 'Il y a autre chose, sur la montagne. Pas maintenant');
    expect(p.finish(true)).toBe('Il y a autre chose, sur la montagne. Pas maintenant…');
    expect(spoken.join(' ')).toBe('Il y a autre chose, sur la montagne. Pas maintenant…');
  });
  it('still rejects the same fragment without a normal stop, or with an open quote', () => {
    const cut = parser(); cut.p.push(header + 'Pas maintenant'); expect(() => cut.p.finish(false)).toThrow();
    const quote = parser(); quote.p.push(header + '« Pas maintenant'); expect(() => quote.p.finish(true)).toThrow();
  });
  it('drops a trivial or light sentence before it can be spoken, keeping the answer', () => {
    const { p, spoken } = parser();
    p.push(header + 'Non, pas vraiment. Elle est dans sa chambre. ');
    p.push('Le café refroidit sûrement dans sa tasse.');
    expect(p.finish(true)).toBe('Non, pas vraiment. Elle est dans sa chambre.');
    expect(spoken.join(' ')).not.toMatch(/café/);
    expect(p.gravityRemoved).toBe(1);
  });
});
describe('German quotation marks „…“ (9 Dec 2026, call test: « Incomplete response sentence or quote »)', () => {
  // The closing “ (U+201C) of „…“ is the French/English opener: it must not leave the sentence open.
  const say = (speech: string) => {
    const wire = header + speech;
    let last = '';
    for (let i = 0; i <= wire.length; i++) {
      const { p, spoken } = parser(); p.push(wire.slice(0, i)); p.push(wire.slice(i));
      last = p.finish(true);
      expect(spoken.join(' ')).toBe(last);
    }
    return last;
  };
  it('a whole reply in German quotes ends cleanly', () => {
    expect(say('„Ja, wie geht’s? Es scheint ein Problem zu geben.“')).toBe('„Ja, wie geht’s? Es scheint ein Problem zu geben.“');
  });
  it('a quoted passage inside a reply does not swallow the end of the reply', () => {
    expect(say('Sie hat „Warum?“ gerufen und ist gegangen. Ich weiß es nicht.')).toBe('Sie hat „Warum?“ gerufen und ist gegangen. Ich weiß es nicht.');
  });
  it('French and English quotes are read as before', () => {
    expect(say('Elle m’a crié « Pourquoi ? » et elle est partie.')).toBe('Elle m’a crié « Pourquoi ? » et elle est partie.');
    expect(say('She said “Why?” and left. I do not know.')).toBe('She said “Why?” and left. I do not know.');
  });
  it('an unterminated German quote still fails the turn', () => {
    const { p } = parser(); p.push(header + 'Er sagte: „Ich weiß');
    expect(() => p.finish(false)).toThrow('Incomplete response sentence or quote');
  });
});
