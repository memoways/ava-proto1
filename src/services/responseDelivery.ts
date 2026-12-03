import type { ConversationMessage, RuntimeCharacter } from '@/types';
import { normalizeResponseIntent, type ResponseIntent } from './responseIntentStream';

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
  /** Cut reply of a non-progressive output: how long its voice was audible before it stopped. */
  audibleMs?: number;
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
  return { delivered: generated.slice(0, end), uncertain: generated.slice(end).trim() };
}
export type DeliveryByCharacter = Partial<Record<RuntimeCharacter, ResponseDeliveryReceipt[]>>;
export function normalizeDeliveries(raw: unknown): DeliveryByCharacter {
  const result: DeliveryByCharacter = {};
  if (!raw || typeof raw !== 'object') return result;
  for (const character of ['max', 'emma'] as const) {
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
export function formatPrivateDeliveryContext(receipts: ResponseDeliveryReceipt[] = []): string {
  return receipts.slice(-2).map(r => {
    if (r.status === 'completed') return '';
    return `Tour ${r.turnIndex} : livraison ${r.status}. Préfixe entendu : ${r.delivered || '(aucun confirmé)'}. Portion incertaine (ne pas affirmer entendue) : ${r.uncertain.slice(0, 400)}. Intention privée à reprendre si pertinente : ${JSON.stringify(r.intent)}. Continuation effectivement générée mais privée : ${r.privateContinuation.slice(0, 600)}. Ne jamais traiter ces éléments privés comme une confidence, un engagement ou un accord déjà partagé.`;
  }).filter(Boolean).join('\n');
}
