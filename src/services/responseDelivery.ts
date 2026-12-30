import { AVA_CHARACTER_KEYS } from './characterRegistry';
import type { ConversationMessage, RuntimeCharacter } from '@/types';
import { normalizeResponseIntent, type ResponseIntent } from './responseIntentStream';
import { stripEndCallMarkersDeep } from './endCallMarker';

export interface ResponseDeliveryReceipt {
  turnId: string;
  turnIndex: number;
  character: RuntimeCharacter;
  intent: ResponseIntent | null;
  generated: string;
  delivered: string;
  uncertain: string;
  privateContinuation: string;
  status: 'completed' | 'interrupted' | 'failed' | 'cancelled' | 'unknown';
  scheduledSamples: number | null;
  playedSamples: number | null;
  sampleRate: number | null;
  /** Cut reply of a non-progressive output: how long its voice was audible before it stopped (0: never). */
  audibleMs?: number;
  /** The player spoke over this reply. */
  cutByPlayer?: boolean;
}

/** A cut reply counts as heard once its voice was audible this long (Ulrich, 3 Dec 2026, lot 8). */
export const HEARD_REPLY_MIN_AUDIBLE_MS = 2_000;

/** How long the voice of a reply was audible; null when the output could not tell. */
export function audibleReplyMs(receipt: ResponseDeliveryReceipt): number | null {
  if (typeof receipt.audibleMs === 'number') return receipt.audibleMs;
  if (receipt.playedSamples === 0) return 0;
  return receipt.playedSamples && receipt.sampleRate ? receipt.playedSamples / receipt.sampleRate * 1000 : null;
}
/** The player spoke over this reply before any of it was heard (an unknown duration is not "unheard"). */
export function cutUnheard(receipt: ResponseDeliveryReceipt): boolean {
  if (!receipt.cutByPlayer || receipt.delivered.trim()) return false;
  const audible = audibleReplyMs(receipt);
  return audible != null && audible < HEARD_REPLY_MIN_AUDIBLE_MS;
}
/**
 * Soft interruption: the part of `generated` that the player heard to the end. The segments played
 * in full are matched in order inside the generated text; the first one not found stops the prefix.
 * `delivered` is always a prefix of `generated` (what `normalizeDeliveries` requires).
 */
export function heardPrefix(generated: string, heardTexts: string[]): { delivered: string; uncertain: string } {
  let end = 0;
  for (const text of heardTexts) {
    const needle = text.trim();
    if (!needle) continue;
    const at = generated.indexOf(needle, end);
    if (at < 0 || generated.slice(end, at).trim()) break;
    end = at + needle.length;
  }
  const rest = generated.slice(end);
  // `uncertain` keeps its leading space: it must follow `delivered` exactly in `generated` (`normalizeDeliveries`).
  return { delivered: generated.slice(0, end), uncertain: rest.trim() ? rest.trimEnd() : '' };
}
export type DeliveryByCharacter = Partial<Record<RuntimeCharacter, ResponseDeliveryReceipt[]>>;
export function normalizeDeliveries(raw: unknown): DeliveryByCharacter {
  const result: DeliveryByCharacter = {};
  if (!raw || typeof raw !== 'object') return result;
  for (const character of AVA_CHARACTER_KEYS) {
    const entries = (raw as Record<string, unknown>)[character];
    if (!Array.isArray(entries)) continue;
    result[character] = entries.slice(-16).flatMap(entry => {
      if (!entry || typeof entry !== 'object') return [];
      const r = entry as ResponseDeliveryReceipt;
      if (r.character !== character || typeof r.turnId !== 'string' || !r.turnId || r.turnId.length > 160
        || !Number.isInteger(r.turnIndex) || r.turnIndex < 1 || typeof r.generated !== 'string' || r.generated.length > 12000) return [];
      const delivered = typeof r.delivered === 'string' && r.generated.startsWith(r.delivered) ? r.delivered : '';
      const uncertain = typeof r.uncertain === 'string' && r.generated.slice(delivered.length).startsWith(r.uncertain) ? r.uncertain : '';
      const number = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null;
      return [{ ...r, intent: normalizeResponseIntent(r.intent), delivered, uncertain,
        privateContinuation: r.generated.slice(delivered.length + uncertain.length),
        status: ['completed','interrupted','failed','cancelled','unknown'].includes(r.status) ? r.status : 'unknown' as const,
        scheduledSamples: number(r.scheduledSamples), playedSamples: number(r.playedSamples), sampleRate: number(r.sampleRate),
        audibleMs: number(r.audibleMs) ?? undefined }];
    });
  }
  return result;
}
export function projectDeliveredConversation(history: ConversationMessage[]): ConversationMessage[] {
  return history.flatMap(m => m.role === 'user' || !m.delivery ? [m]
    : m.delivery.delivered.trim() ? [{ ...m, content: m.delivery.delivered }] : []);
}
/** A cut reply with no confirmed text: say what is known about the voice, never which words. */
function describeAudibility(receipt: ResponseDeliveryReceipt): string {
  if (receipt.delivered || (receipt.status !== 'interrupted' && receipt.status !== 'cancelled')) return '';
  const audible = audibleReplyMs(receipt);
  if (audible == null) return '';
  if (audible < HEARD_REPLY_MIN_AUDIBLE_MS) return " Ton interlocuteur ne t'a pratiquement pas entendu.";
  return ` Tu as parlé environ ${Math.round(audible / 1000)} secondes avant d'être coupé : ton interlocuteur a entendu le début de la portion incertaine, on ne sait pas jusqu'où. Ne redis pas ce début à l'identique et ne tiens pas la suite pour dite.`;
}
/**
 * The player spoke over a reply with nothing confirmed heard, after two seconds or an unknown time. No intention nor
 * continuation to resume: with them the character said the whole reply again (call 01214128, 10 Dec 2026).
 */
function describePlayerCut(receipt: ResponseDeliveryReceipt): string {
  const audible = audibleReplyMs(receipt);
  const time = audible == null ? '' : ` après environ ${Math.round(audible / 1000)} secondes`;
  return `Tour ${receipt.turnIndex} : ton interlocuteur t'a coupé${time} pendant que tu disais : « ${(receipt.uncertain.trim() || receipt.generated).slice(0, 400)} ». On ne sait pas jusqu'où il a entendu : n'affirme pas qu'il connaît la suite. Réponds à ce qu'il vient de dire, sans recommencer cette réplique ni la redire mot pour mot.`;
}
/**
 * A reply cut unheard gets no note: handed its own words, the character copied them on the next turn instead of
 * answering the joined sentence (call f014f1db, 10 Dec 2026).
 */
export function formatPrivateDeliveryContext(receipts: ResponseDeliveryReceipt[] = []): string {
  // Receipts written before 22 Dec 2026 can still carry the hang-up marker.
  return receipts.slice(-2).map(stripEndCallMarkersDeep).map(r => {
    if (r.status === 'completed' || cutUnheard(r)) return '';
    if (r.cutByPlayer && !r.delivered.trim()) return describePlayerCut(r);
    return `Tour ${r.turnIndex} : livraison ${r.status}. Préfixe entendu : ${r.delivered || '(aucun confirmé)'}. Portion incertaine (ne pas affirmer entendue) : ${r.uncertain.trim().slice(0, 400)}.${describeAudibility(r)} Intention privée à reprendre si pertinente : ${JSON.stringify(r.intent)}. Continuation effectivement générée mais privée : ${r.privateContinuation.slice(0, 600)}. Ne jamais traiter ces éléments privés comme une confidence, un engagement ou un accord déjà partagé.`;
  }).filter(Boolean).join('\n');
}
