import { guardCharacterResponse, withoutPeopleShown, type CharacterExecutionContext } from './characterIdentityGuard';
import { AVA_CHARACTER_REGISTRY } from './characterRegistry';
import { CHARACTER_NAME_RULE, normalizeCharacterNames } from './characterNames';
import { getLexicon } from '@/services/lexicon';
import { getSessionLocale } from './locale/runtime';
import { DEFAULT_LOCALE, type Locale } from './locale/locales';
import { localizeHangUpLine, stripEndCallMarker, stripPartialEndCallMarker } from './endCallMarker';
import { RESPONSE_TARGET_WORDS } from '@/agents/responseHook';
import { enforceGravity } from '@/agents/gravity';
import { addressesInterlocutor, capSentences, describeReplyLimit, type ReplyLimit, type SpokenAmount } from './speechPace';

export interface ResponseIntent { goal: string; points: string[]; parole?: string }
export const SPEECH_BOUNDARY = '\n<speech>\n';
/** Output guidance reserves space for the private header without raising the API budget.
 * Word bounds are conservative guidance, not a tokenizer; SSE still rejects length. */
export type ResponseStreamContractVariant = 'v1' | 'lived_v2';
export const RESPONSE_STREAM_CONTRACT_VARIANTS: ResponseStreamContractVariant[] = ['v1', 'lived_v2'];

/** Delivery guidance of the contract: `v1` (before lot P) and `lived_v2` (lived experience first, no enumeration). */
const CONTRACT_DELIVERY: Record<ResponseStreamContractVariant, { scope: string; delivery: string }> = {
  v1: {
    scope: "Choisis l'essentiel si la demande est large ; termine le flux dans cette limite, avec une fin technique normale.",
    delivery: "Livre d'abord le contenu de ta réplique ; ensuite seulement, la pensée peut rester ouverte selon ta fiche : fragments volontaires, reprises et suspensions sont permis, sans conclusion ajoutée pour la boucler.",
  },
  lived_v2: {
    scope: "Si la demande est large, n'en prends qu'une chose, celle qui te pèse le plus maintenant, jamais un récapitulatif ; termine le flux dans cette limite, avec une fin technique normale.",
    delivery: "Réponds d'abord à ce qu'on te demande, depuis ce que tu as vécu : un fait n'entre dans ta réplique que par ce qu'il t'a fait, à toi ou aux tiens, et tu n'énumères jamais plusieurs faits à la suite ; ensuite seulement, la pensée peut rester ouverte selon ta fiche : fragments volontaires, reprises et suspensions sont permis, sans conclusion ajoutée pour la boucler.",
  },
};

/** A requested account replaces the « one thing only » and « no enumeration » wording of the contract. */
const ACCOUNT_DELIVERY = {
  scope: "Termine le flux dans cette limite, avec une fin technique normale.",
  delivery: "Raconte depuis ce que tu as vécu, jamais en liste ni en récapitulatif.",
};

export function isResponseStreamContractVariant(value: unknown): value is ResponseStreamContractVariant {
  return typeof value === 'string' && (RESPONSE_STREAM_CONTRACT_VARIANTS as string[]).includes(value);
}

/** Played contract. `lived_v2` adopted by lot P on judge measurements (run 837feca1, +0,33/10); `v1` stays selectable by the judge. */
export const ACTIVE_RESPONSE_STREAM_CONTRACT: ResponseStreamContractVariant = 'lived_v2';

export function buildResponseStreamContract(maxTokens: number, variant: ResponseStreamContractVariant = ACTIVE_RESPONSE_STREAM_CONTRACT,
  limit?: ReplyLimit): string {
  const wording = limit?.stage === 'account' ? ACCOUNT_DELIVERY : CONTRACT_DELIVERY[variant] ?? CONTRACT_DELIVERY.v1;
  const budget = Number.isFinite(maxTokens) ? Math.max(1, Math.floor(maxTokens)) : 360;
  const small = budget < 120;
  const speechWords = Math.min(limit?.words ?? RESPONSE_TARGET_WORDS, Math.max(1, Math.floor((budget - (small ? 32 : 70)) / 3)));
  const length = limit ? describeReplyLimit(limit, speechWords)
    : `Limite du discours : ${speechWords} mots maximum, y compris citations et questions : c'est une sécurité technique, pas une longueur à atteindre.`;
  const intent = small
    ? 'goal : 4 mots maximum ; points : tableau vide []'
    : 'goal : 8 mots maximum ; points : 0 à 2 points de 4 mots maximum chacun';
  return `\n# FORMAT DE SORTIE IMPÉRATIF\nDans cette même réponse, écris d'abord une seule ligne JSON {"goal":"objectif privé","points":[],"parole":"état"}. Garde cet en-tête privé compact : ${intent}. Objectif ≤240 caractères, chaque point ≤160 caractères. Ce sont des intentions de communication, pas un raisonnement détaillé. "parole" : le nom exact d'un état de « Tes états de parole » que tu joues dans cette réponse (≤40 caractères) ; omets-le si aucun ne convient. Puis écris le marqueur <speech> seul sur une ligne entre le JSON et ton discours in character, avec de vrais retours à la ligne. Ne ferme jamais <speech> : aucun marqueur de fermeture, même en fin de réponse. Termine directement après les mots prononcés. ${length} Le budget total de ${budget} tokens inclut le JSON et la parole : ne consomme pas la place de la parole avec l'intention. ${wording.scope} ${wording.delivery} Si tu poses une question à ton interlocuteur, ta réplique s'arrête dessus : rien après, tu le laisses répondre. Une réponse nette reste possible. Aucun markdown, aucune autre métadonnée, aucun tag dans le discours. ${CHARACTER_NAME_RULE.slice(2)} Tu les écris et tu les prononces toujours exactement ainsi. L'intention est privée, jamais entendue. Une intention ou une continuation privée n'est jamais une confidence déjà entendue. Respecte les mêmes limites de confidences et le canon.\n`;
}

/**
 * Sent after the player's message as soon as the character has already spoken (19 Dec 2026, model comparison lot 5):
 * its past replies are shown without their private header, so the model imitates them and drops it (1 real reply in 4,
 * 1 in 3 late in a call). The voice then waits for the whole reply and the speech state is lost.
 */
export const PRIVATE_HEADER_REMINDER = 'Rappel de format, jamais prononcé : commence par la ligne JSON privée {"goal":"…","points":[],"parole":"…"}, puis <speech> seul sur une ligne, puis ta réplique. Tes répliques précédentes sont affichées sans cet en-tête : écris-le quand même.';

export function normalizeResponseIntent(value: unknown): ResponseIntent | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  if (Object.keys(raw).some(k => k !== 'goal' && k !== 'points' && k !== 'parole') || typeof raw.goal !== 'string'
    || !raw.goal.trim() || raw.goal.length > 240 || !Array.isArray(raw.points) || raw.points.length > 4
    || raw.points.some(p => typeof p !== 'string' || !p.trim() || p.length > 160)) return null;
  // "parole" est déclaratif : une valeur malformée est ignorée, jamais fatale au tour.
  const parole = typeof raw.parole === 'string' && raw.parole.trim() && raw.parole.trim().length <= 40
    ? raw.parole.trim()
    : undefined;
  return { goal: raw.goal.trim(), points: raw.points.map(p => (p as string).trim()), ...(parole ? { parole } : {}) };
}

/** Closed quotes and a safe spoken unit are required before identity checks/emission. */
export function safeSentenceEnd(text: string, eof = false): number {
  const quotes: string[] = [];
  let end = 0;
  const { abbreviation } = getLexicon().speech;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    // German low opener „ closes with “ (U+201C), which French and English read as an opener.
    if (c === '“' && quotes.at(-1) === '“') quotes.pop();
    else if (c === '„') quotes.push('“');
    else if (c === '«' || c === '“') quotes.push(c === '«' ? '»' : '”');
    else if (c === '"') { if (quotes.at(-1) === '"') quotes.pop(); else quotes.push('"'); }
    else if (quotes.at(-1) === c) quotes.pop();
    if (!/[.!?…]/.test(c)) continue;
    if (c === '.' && (/\d/.test(text[i - 1] ?? '') && /\d/.test(text[i + 1] ?? '')
      || abbreviation.test(text.slice(0, i)))) continue;
    let j = i + 1;
    while ((/[.!?…»”"]/.test(text[j] ?? '') || text[j] === '“' && quotes.at(-1) === '“') && j < text.length) {
      if (quotes.at(-1) === text[j]) quotes.pop();
      j++;
    }
    // A suspension is part of the utterance, not an incremental sentence
    // boundary. Otherwise Gradium prepares "Je…" / "je sais" as "Je." / "je sais".
    if (/[.…]/.test(c) && (c === '…' || text.slice(i, j).includes('..'))) {
      if (!eof || j < text.length) { i = j - 1; continue; }
    }
    // A single terminal period may still become "..." in the next token.
    if (!eof && j === text.length) { i = j - 1; continue; }
    if (!quotes.length && (j < text.length && /\s/.test(text[j]) || eof && j === text.length)) end = j;
    i = j - 1;
  }
  if (eof && !quotes.length && /\s[—–]$/.test(text.trimEnd())) end = text.trimEnd().length;
  if (eof && !quotes.length && /[.!?…]\s*[»”"“]$/.test(text.trimEnd())) end = text.trimEnd().length;
  return end;
}

/** An opening echo this short (« Quoi ? », « Tagada ? ») is a reaction, not a question left to the other person. */
const ECHO_QUESTION_MAX_WORDS = 2;

/** Splits already safe speech into sentences; punctuation inside quotes never ends one. */
function spokenSentences(text: string): string[] {
  const parts: string[] = [];
  const rest = text.trim();
  let from = 0;
  for (let i = 0; i < rest.length; i++) {
    if (!/[.!?…]/.test(rest[i]) || /[.!?…]/.test(rest[i + 1] ?? '')) continue;
    const head = rest.slice(from, i + 1);
    const next = rest.slice(i + 1);
    // A suspension followed by a lower-case word stays inside its sentence.
    if (!/^\s+(?!\p{Ll})/u.test(next) || hasOpenQuote(head)) continue;
    parts.push(head.trim());
    from = i + 1;
  }
  const tail = rest.slice(from).trim();
  if (tail) parts.push(tail);
  return parts;
}

const isQuestion = (sentence: string) => /\?[\s.!?…]*$/.test(sentence);

/**
 * 3 Dec 2026 (Ulrich, call test: « Qu'est-ce qui s'est passé ? » followed at once by another subject): a question
 * hands the turn over. Once the character has asked one, only further questions may follow; the first other
 * sentence and everything after it are never spoken. `asked` carries the state across streamed segments.
 */
export function stopAfterQuestion(text: string, asked: boolean, opening: boolean,
  handsOver: (question: string) => boolean = () => true): { text: string; asked: boolean; closed: boolean } {
  const kept: string[] = [];
  const sentences = spokenSentences(text);
  for (const [index, sentence] of sentences.entries()) {
    if (isQuestion(sentence)) {
      kept.push(sentence);
      const words = sentence.match(/[\p{L}\p{N}'’-]+/gu)?.length ?? 0;
      if (!(opening && index === 0 && words <= ECHO_QUESTION_MAX_WORDS) && handsOver(sentence)) asked = true;
    } else if (asked) return { text: kept.join(' '), asked, closed: true };
    else kept.push(sentence);
  }
  return { text: kept.length === sentences.length ? text.trim() : kept.join(' '), asked, closed: false };
}

/**
 * Removes the questions the turn does not allow: satisfaction checks everywhere, and any question to the other
 * person when the account of this turn ends without one. A reply made of nothing else is left whole.
 * Satisfaction checks (4 Dec 2026, call 2a281016: « C'est ça que tu veux savoir ? » after something monstrous
 * makes it sound trivial) are listed per language in `lexicon/`.
 */
function dropUnwantedQuestions(text: string, limit: ReplyLimit | null, alreadySpeaking: boolean): { text: string; removed: boolean } {
  const sentences = spokenSentences(text);
  const closedEnding = limit?.stage === 'account' && limit.ending !== 'question';
  const { satisfactionCheck } = getLexicon().speech;
  const kept = sentences.filter((sentence) => !isQuestion(sentence)
    || !(satisfactionCheck.test(sentence) || closedEnding && addressesInterlocutor(sentence)));
  if (kept.length === sentences.length || !kept.length && !alreadySpeaking) return { text, removed: false };
  return { text: kept.join(' '), removed: true };
}

function hasOpenQuote(text: string): boolean {
  const count = (pattern: RegExp) => (text.match(pattern) ?? []).length;
  // „…“ (German): the closing “ pairs with „, not with ”.
  const low = count(/„/g);
  return count(/«/g) !== count(/»/g) || (low > 0 ? low !== count(/“/g) : count(/“/g) !== count(/”/g)) || count(/"/g) % 2 === 1;
}

/**
 * 3 Dec 2026 (call test « …pour protéger Louise.cuntegn… », 4 replayed replies of 109, 4 heard ones of 988 since
 * 1 Nov): the model sometimes appends a stray token after its final punctuation, which the voice then reads.
 * Only the very end of a finished reply is looked at: (a) a tail whose letters are all outside the Latin script,
 * (b) one lower-case word glued to « . », « ! » or « ? » and left without punctuation of its own (or suspended).
 * 20 Dec 2026 (gpt-5.6-luna, 4 heard replies since this guard, of 1283 in December: « approcher. unerquicklich… »,
 * « retrouver._RGCTX… », « chercher. geschniegelt… », « sur elle. qa… »): also (c) one lower-case word
 * after a single « . » and one space, then suspended or unpunctuated — a sentence never restarts in lower case
 * in French, English or German, while « Je… », « Mais... » or « … c'est vide » keep their capital or follow a
 * suspension; (d) one token carrying « _ », which no spoken word has. The hang-up marker « [END_CALL] » is not a
 * stray token: `endCallMarker.ts` removes it first.
 * 27 Dec 2026 (check after publication, 2 heard replies of 547 since 21 Dec: « de moi. 天天中彩票qq… »,
 * « je n’arrive pas à… geschniegelt… »): also (e) one token holding any letter outside the Latin script, even
 * mixed with Latin letters — 4 such endings in 3949 replies, all stray; (f) in a French session (the default language) only, one
 * lower-case word after a suspension that holds a letter group foreign to spoken French (sch, ck, tz, ß, ä, ö, å,
 * ø, ñ) — « …protéger. », « … voilà. », « … attends. » or « … Lise. » keep their word. Returns the text without that tail.
 */
export function stripTrailingGarble(text: string, locale: Locale = getSessionLocale()): string {
  const body = text.trimEnd();
  const suffix = /[.!?…]*$/.exec(body)![0];
  const match = /^([^]*[.!?…][»”"“]?)([^.!?…]+)$/u.exec(body.slice(0, body.length - suffix.length));
  if (!match) return text;
  const [, kept, tail] = match;
  const suspendedOrBare = suffix === '' || suffix.includes('…') || suffix.startsWith('..');
  const otherScript = /[^\P{L}\p{Script=Latin}]/u.test(tail) && !/\p{Script=Latin}/u.test(tail);
  const lowerWord = /^\p{Ll}[\p{Ll}\p{M}'’-]*$/u;
  const gluedWord = /\p{L}{2}[.!?]$/u.test(kept) && lowerWord.test(tail) && suspendedOrBare;
  const spacedWord = /\p{L}{2}\.$/u.test(kept) && /^ \S/u.test(tail) && lowerWord.test(tail.slice(1)) && suspendedOrBare;
  const underscoreToken = /^\s?[\p{L}\p{N}_]*_[\p{L}\p{N}_]*$/u.test(tail);
  const mixedScriptToken = /^\s?\S+$/u.test(tail) && /[^\P{L}\p{Script=Latin}]/u.test(tail);
  const foreignAfterSuspension = locale === DEFAULT_LOCALE && /(?:…|\.\.)$/u.test(kept) && /^ \S/u.test(tail)
    && lowerWord.test(tail.slice(1)) && /sch|ck|tz|[ßäöåøñ]/u.test(tail) && suspendedOrBare;
  return otherScript || gluedWord || spacedWord || underscoreToken || mixedScriptToken || foreignAfterSuspension ? kept : text;
}

export class ResponseIntentParser {
  private header = '';
  private pending = '';
  private emitted = '';
  private intentValue: ResponseIntent | null = null;
  private terminal = false;
  private asked = false;
  private limit: ReplyLimit | null = null;
  private spoken: SpokenAmount = { sentences: 0, words: 0 };
  /** Set once a sentence followed a question or passed the turn limit: the rest of the stream is never spoken. */
  private closed = false;
  /** Sentences dropped by the gravity guard (G1), for diagnostics. */
  gravityRemoved = 0;
  constructor(private context: CharacterExecutionContext, private onIntent: (i: ResponseIntent) => void,
    private onSegment: (text: string) => void) {}
  /** Limit of this turn (speech crescendo); set before the first token, null keeps the whole reply. */
  setLimit(limit: ReplyLimit | null) {
    this.limit = limit;
    this.spoken = { sentences: 0, words: 0 };
  }
  get intent() { return this.intentValue; }
  /** Text generated so far, without the hang-up marker, even cut in the middle. */
  get generated() { return this.emitted + stripPartialEndCallMarker(this.pending); }
  push(chunk: string) {
    if (this.terminal) throw new Error('Response stream already closed');
    if (!this.intentValue) {
      this.header += chunk;
      // The marker is structural. CRLF, extra whitespace or a model spelling
      // the documented newline escapes must not discard an otherwise valid
      // private JSON header and complete speech. JSON validation stays strict.
      const boundary = this.header.indexOf('<speech>');
      if (boundary < 0) { if (this.header.length > 1200) throw new Error('Response intent header too large'); return; }
      if (boundary > 1100) throw new Error('Response intent header too large');
      let value: unknown;
      try { value = JSON.parse(this.header.slice(0, boundary).replace(/(?:\\[rn]|\s)+$/, '')); } catch { throw new Error('Invalid response intent JSON'); }
      const intent = normalizeResponseIntent(value);
      if (!intent) throw new Error('Invalid response intent');
      this.intentValue = intent;
      this.pending = this.header.slice(boundary + '<speech>'.length);
      this.header = '';
      this.onIntent(intent);
    } else this.pending += chunk;
    if (this.generated.length > 12000) throw new Error('Response stream too large');
    this.emit(false);
  }
  private emit(eof: boolean) {
    if (this.closed) { this.pending = ''; return; }
    if (!this.emitted) this.pending = this.pending.replace(/^(?:\\[rn]|\s)+/, '');
    const end = safeSentenceEnd(this.pending, eof);
    if (!end) return;
    // The hang-up marker goes before the bracket guard below, which stays closed for anything else.
    const unmarked = stripEndCallMarker(this.pending.slice(0, end));
    const spoken = this.emitted ? unmarked : unmarked.trimStart();
    if (!spoken.trim()) { this.pending = this.pending.slice(end); return; }
    const segment = normalizeCharacterNames(localizeHangUpLine(spoken, getLexicon().speech.hangUpLine));
    const prefix = this.emitted + segment;
    // Do not make an interrupted self-identification pronounceable simply by
    // adding a suspension. Full foreign claims still use the shared guard.
    const identityText = withoutPeopleShown(prefix.replace(/«[^»]*»|„[^“]*“|“[^”]*”|"[^"]*"/g, ' '));
    const interruptedClaims = [...identityText.matchAll(getLexicon().identity.interruptedClaim)];
    // One letter (« this is a… ») names nobody, although « Ava » starts with it.
    if (interruptedClaims.some(claim => claim[1].length > 1 && AVA_CHARACTER_REGISTRY.entries.some(entry =>
      entry.availability === 'active' && entry.key !== this.context.characterKey
      // Accent kept: `segment` already spells « Leo » « Léo », and « je suis le… » is an article.
      && entry.displayName.toLocaleLowerCase('fr').startsWith(claim[1].toLocaleLowerCase('fr'))))) {
      throw new Error('Incomplete identity in response stream');
    }
    if (guardCharacterResponse(prefix, this.context).blocked) throw new Error('Foreign character identity in response stream');
    // Tags/structured payloads in speech fail closed, including a repeated private header.
    if (/[<>[\]{}]/.test(segment)) throw new Error('Structured data in speech');
    this.pending = this.pending.slice(end);
    // Gravity guard: trivial or light sentences are dropped before they can be spoken.
    const grave = enforceGravity(segment.trim(), !this.emitted);
    this.gravityRemoved += grave.removed;
    if (!grave.text.trim()) return;
    const wanted = dropUnwantedQuestions(grave.text, this.limit, Boolean(this.emitted));
    if (!wanted.text) return;
    // In an account the character also questions itself (« Pourquoi j'ai fait ça ? ») and goes on.
    const turn = stopAfterQuestion(wanted.text, this.asked, !this.emitted,
      this.limit?.stage === 'account' ? addressesInterlocutor : undefined);
    this.asked = turn.asked;
    let text = turn.text;
    let cut = false;
    if (this.limit && text) {
      const capped = capSentences(spokenSentences(text), this.spoken, this.limit);
      this.spoken = capped.spoken;
      cut = capped.closed;
      if (cut) text = capped.kept.join(' ');
    }
    if (turn.closed || cut) { this.closed = true; this.pending = ''; }
    if (!text) return;
    const rewritten = grave.removed > 0 || wanted.removed || turn.closed || cut;
    this.emitted = rewritten ? `${this.emitted}${this.emitted ? ' ' : ''}${text}` : prefix;
    this.onSegment(text.trim());
  }
  finish(normalCompletion = false) {
    if (!this.intentValue) throw new Error('Missing response intent');
    // Compatibility for known terminal markers only, after upstream stop + DONE
    // (or a batch stop). Never infer transport completion from punctuation.
    // No arbitrary tag/prefix stripping: </spe, attributes and trailing text fail.
    // A marker without punctuation of its own is still pending here; cut in the middle, only a normal stop excuses it.
    this.pending = normalCompletion ? stripPartialEndCallMarker(this.pending) : stripEndCallMarker(this.pending);
    const beforeResidue = this.pending;
    if (normalCompletion) this.pending = this.pending.replace(/\s*<\/speech>?\s*$/, '');
    const closingResidue = this.pending !== beforeResidue;
    // The stray tail goes before the open-thought suspension below would dress it up as speech.
    if (this.pending.trim()) {
      const clean = stripTrailingGarble(this.emitted + this.pending);
      this.pending = clean.slice(this.emitted.length);
    }
    // R1 lets a thought stay open. After a normal upstream stop, an unpunctuated
    // final fragment is that open thought, not a cut stream: speak it as a
    // suspension instead of relaunching the whole LLM call (G1). Quotes and a
    // fragment followed by a closing residue stay strict.
    if (normalCompletion && !closingResidue && this.pending.trim() && !hasOpenQuote(this.pending) && !safeSentenceEnd(this.pending, true)) {
      this.pending = `${this.pending.trimEnd().replace(/[,;:—–-]+$/, '').trimEnd()}…`;
    }
    this.emit(true);
    // After a question, an unfinished tail is never spoken either: it cannot fail the turn.
    if (this.closed || this.asked && normalCompletion) this.pending = '';
    if (this.pending.trim()) throw new Error('Incomplete response sentence or quote');
    if (!this.emitted.trim()) throw new Error('Empty response speech');
    this.terminal = true;
    return this.emitted.trim();
  }
}

/** Validate a complete recovery before emitting any of it; same speech guards. */
export function validateRecoverySpeech(text: string, context: CharacterExecutionContext, normalCompletion = false,
  limit: ReplyLimit | null = null): string {
  const parser = new ResponseIntentParser(context, () => {}, () => {});
  parser.setLimit(limit);
  parser.push(JSON.stringify({ goal: 'Validation de parole', points: [] }) + SPEECH_BOUNDARY + text);
  return parser.finish(normalCompletion);
}
