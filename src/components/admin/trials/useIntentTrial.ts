import { useEffect, useMemo, useRef, useState } from 'react';
import { getActiveEnvironment } from '@/services/environmentContext';
import { characterVoice, loadCharacterVoicesFromDB, type CharacterVoiceCatalogue } from '@/services/tts/characterVoices';
import { listCharacterRuntimeProfiles } from '@/services/experienceOrchestration';
import { getTTSSettings } from '@/services/settingsService';
import { getProviderById } from '@/services/tts/registry';
import { getCartesiaSettings, getFishSettings, getInworldSettings, loadCartesiaSettingsFromDB, loadFishSettingsFromDB, loadInworldSettingsFromDB, resolveGradiumSettings } from '@/services/tts/providerSettings';
import { auditionKey, SpeechAuditionRunner, type AuditionEvidence } from '@/services/tts/speechAudition';
import {
 ELEVENLABS_WORKSHOP_MODEL, INTENT_PASSAGES, INTENT_PROVIDERS, intentPerformance, intentResults,
 performedText, providerPlan, resolveCardVoice, workshopIntent, type ProviderBaseSettings,
} from '@/services/tts/speechIntentWorkshop';
import { cardEvidence, readWorkshop, saveIntentTrial, type IntentTrial, type WorkshopDocument } from '@/services/tts/speechWorkshopStore';
import type { TTSProviderId } from '@/services/tts/types';
import { useUnsavedChanges } from "@/components/admin/unsaved/context";
import type { SettingCharacter } from '@/services/characterSettings';
import { displayNameForCharacter } from '@/services/characterRegistry';
import { DEFAULT_LOCALE, LOCALE_ADMIN_NAMES, loadLocaleServicesFromDB, type Locale, type LocaleServicesSettings, type LocaleVoiceCharacter } from '@/services/locale';

export const CHARACTER_NAMES: Record<LocaleVoiceCharacter, string> = { max: 'Max', emma: 'Emma' };

export type PassageId = IntentTrial['passage']['id'];
interface Generated { key: string; evidence: AuditionEvidence }
interface Rating { key: string; rating: number | null; off: string }
export const STEPS = ['Texte à jouer', 'Émotion du personnage', 'Fournisseurs à comparer', 'Écouter et noter'];
export const RATING_LABELS = ['1 — pas du tout', '2', '3', '4', '5 — totalement'];
export function save(content: string, name: string, type: string) {
 const url = URL.createObjectURL(new Blob([content], { type }));
 const a = document.createElement('a'); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url);
}
function baseSettings(character: SettingCharacter): ProviderBaseSettings {
 const gradium = resolveGradiumSettings(character), fish = getFishSettings(), eleven = getTTSSettings(), inworld = getInworldSettings(), cartesia = getCartesiaSettings();
 return { gradium: { temp: gradium.temp, paddingBonus: gradium.paddingBonus, cfgCoef: gradium.cfgCoef }, fish: { speed: fish.speed, emotionTags: fish.emotionTags, defaultEmotion: fish.defaultEmotion, model: fish.model, temperature: fish.temperature },
  elevenlabs: { style: eleven.style, stability: eleven.stability, speed: eleven.speed }, inworld: { deliveryMode: inworld.deliveryMode, speakingRate: inworld.speakingRate, modelId: inworld.modelId }, cartesia: { language: cartesia.language, modelId: cartesia.modelId } };
}
function providerDefaultVoice(provider: TTSProviderId, character: SettingCharacter): string | null {
 if (provider === 'gradium') return resolveGradiumSettings(character).voiceId;
 if (provider === 'fish') return getFishSettings().referenceId;
 if (provider === 'inworld') return getInworldSettings().voiceId;
 if (provider === 'cartesia') return getCartesiaSettings().voiceId;
 return null;
}

export interface IntentTrialOptions {
 /** The document read back after a save, and the one it was written over: the other bench of the same page may start from it. */
 onDocument?: (document: WorkshopDocument, before: WorkshopDocument | null) => void;
}

/** One text, one emotion, several services rated by ear: the logic of both admins. */
export function useIntentTrial({ onDocument }: IntentTrialOptions = {}) {
 const environment = getActiveEnvironment();
 const [ready, setReady] = useState(false);
 const [error, setError] = useState('');
 const [status, setStatus] = useState('');
 const [storeError, setStoreError] = useState('');
 const [storeReady, setStoreReady] = useState(false);
 const [document, setDocument] = useState<WorkshopDocument | null>(null);
 const [character, setCharacter] = useState<SettingCharacter>('max');
 const [locale, setLocale] = useState<Locale>(DEFAULT_LOCALE);
 const [localeServices, setLocaleServices] = useState<LocaleServicesSettings | null>(null);
 const [profiles, setProfiles] = useState<Array<{ character_key: string; tts_provider: string | null; tts_voice_id: string | null }>>([]);
 const [step, setStep] = useState(1);
 const [passageId, setPassageId] = useState<PassageId>('P1');
 const [text, setText] = useState(INTENT_PASSAGES[0].text);
 const [intentId, setIntentId] = useState('');
 const [selected, setSelected] = useState<TTSProviderId[]>([]);
 const [voices, setVoices] = useState<CharacterVoiceCatalogue>({});
 const [savedOnce, setSavedOnce] = useState(false);
 const [generated, setGenerated] = useState<Partial<Record<TTSProviderId, Generated>>>({});
 const [failures, setFailures] = useState<Partial<Record<TTSProviderId, string>>>({});
 const [ratings, setRatings] = useState<Partial<Record<TTSProviderId, Rating>>>({});
 const [busy, setBusy] = useState<TTSProviderId | null>(null);
 const [saving, setSaving] = useState(false);
 const [trialId, setTrialId] = useState(() => crypto.randomUUID());
 const runner = useRef(new SpeechAuditionRunner());
 const sequence = useRef(0);
 const mounted = useRef(true);
 const stillHere = () => mounted.current && getActiveEnvironment() === environment;
 useEffect(() => {
  mounted.current = true;
  if (environment === 'prod') return;
  const owner = runner.current, counter = sequence;
  void readWorkshop(environment).then(value => { if (stillHere()) { setDocument(value); setStoreReady(true); } }).catch(e => { if (stillHere()) setStoreError(e instanceof Error ? e.message : String(e)); });
  Promise.all([listCharacterRuntimeProfiles(), loadCharacterVoicesFromDB(), loadFishSettingsFromDB(), loadInworldSettingsFromDB(), loadCartesiaSettingsFromDB(), loadLocaleServicesFromDB()]).then(([loadedProfiles, catalogue, , , , services]) => {
   if (!stillHere()) return;
   setVoices(catalogue); setProfiles(loadedProfiles); setLocaleServices(services); setReady(true);
  }).catch(e => { if (stillHere()) setError(e instanceof Error ? e.message : String(e)); });
  return () => { mounted.current = false; counter.current++; owner.clear(); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
 }, [environment]);
 const name = displayNameForCharacter(character);
 const game = useMemo(() => {
  const profile = profiles.find(p => p.character_key === character);
  return { provider: (profile?.tts_provider as TTSProviderId | null) ?? null, voice: profile?.tts_voice_id ?? null };
 }, [profiles, character]);
 const base = useMemo<ProviderBaseSettings | null>(() => ready ? baseSettings(character) : null, [ready, character]);
 const intent = intentId ? workshopIntent(intentId) : null;
 const passage = INTENT_PASSAGES.find(p => p.id === passageId);
 const situation = passage?.situation ?? 'Texte libre écrit dans l’atelier.';
 const cards = useMemo(() => !intent || !base ? [] : INTENT_PROVIDERS.map(provider => {
  const localeVoice = localeServices?.[locale].characters[character]?.voices[provider];
  const voice = resolveCardVoice(provider, game, characterVoice(voices, character, provider), providerDefaultVoice(provider, character), name,
   { voice: localeVoice, language: LOCALE_ADMIN_NAMES[locale].toLowerCase() });
  const plan = providerPlan(provider, intent, base);
  const key = auditionKey({ text: performedText(intent, text), intent: intent.recipe, provider, voice: voice.voice, plan, character, locale, localeTTS: localeServices?.[locale].tts });
  return { provider, voice, plan, key, available: voice.source !== null };
 }), [intent, base, game, voices, text, character, locale, localeServices, name]);
 const chosen = cards.filter(card => selected.includes(card.provider));
 const ratedCards = chosen.filter(card => ratings[card.provider]?.key === card.key && ratings[card.provider]?.rating);
 const canSave = storeReady && ratedCards.length > 0 && ratedCards.every(card => ratings[card.provider]!.rating === 5 || ratings[card.provider]!.off.trim()) && !busy && !saving;
 const table = intentResults(document?.intentTrials ?? []);
 function stop() { sequence.current++; runner.current.stop(); setBusy(null); }
 function choosePassage(id: PassageId) { stop(); setPassageId(id); setText(INTENT_PASSAGES.find(p => p.id === id)?.text ?? ''); setStatus(''); }
 function toggle(provider: TTSProviderId, on: boolean) { stop(); setSelected(old => on ? INTENT_PROVIDERS.filter(p => p === provider || old.includes(p)) : old.filter(p => p !== provider)); }
 function goTo(next: number) {
  stop(); if (next === 3 && !selected.length) setSelected(cards.filter(card => card.available).map(card => card.provider));
  setStep(next); setStatus('');
 }
 async function generate(card: (typeof cards)[number]) {
  if (!intent || !card.available || !stillHere()) return;
  stop(); const request = ++sequence.current; setBusy(card.provider); setFailures(old => ({ ...old, [card.provider]: '' }));
  try {
   const evidence = await runner.current.listen(card.key, performedText(intent, text), getProviderById(card.provider), {
    characterKey: character, locale, ...(card.voice.voice ? { voiceId: card.voice.voice } : {}), performance: intentPerformance(intent),
    ...(card.provider === 'elevenlabs' ? { auditionModelId: ELEVENLABS_WORKSHOP_MODEL } : {}),
   }, 'rest');
   if (request !== sequence.current || !stillHere()) return;
   setGenerated(old => ({ ...old, [card.provider]: { key: card.key, evidence } }));
  } catch (e) {
   if (request === sequence.current && stillHere() && !(e instanceof DOMException && e.name === 'AbortError')) setFailures(old => ({ ...old, [card.provider]: e instanceof Error ? e.message : String(e) }));
  } finally { if (request === sequence.current && stillHere()) setBusy(null); }
 }
 function rate(card: (typeof cards)[number], patch: Partial<Omit<Rating, 'key'>>) {
  setStatus('Notes modifiées : essai non enregistré.');
  setRatings(old => { const current = old[card.provider]?.key === card.key ? old[card.provider]! : { key: card.key, rating: null, off: '' }; return { ...old, [card.provider]: { ...current, ...patch } }; });
 }
 async function saveTrial() {
  if (!intent || !canSave) return;
  stop(); setSaving(true); setStoreError(''); setStatus('');
  const trial: IntentTrial = {
   id: trialId, environment, createdAt: new Date().toISOString(), character, locale,
   passage: { id: passageId, situation, text: text.trim(), edited: passage ? text.trim() !== passage.text : false },
   intent: { id: intent.id, label: intent.label, recipe: structuredClone(intent.recipe) },
   cards: chosen.map(card => {
    const done = generated[card.provider]?.key === card.key ? generated[card.provider]! : null;
    const rating = done && ratings[card.provider]?.key === card.key ? ratings[card.provider]! : null;
    return { provider: card.provider, voice: card.voice.voice, voiceSource: card.voice.source ?? 'provider_default', ...(card.plan.model ? { model: card.plan.model } : {}),
     planned: Object.fromEntries(card.plan.parameters.map(p => [p.label, p.value])), ignored: card.plan.ignored,
     evidence: done ? cardEvidence(done.evidence) : null, rating: rating?.rating ?? null, off: rating && rating.rating !== 5 ? rating.off.trim() : '' };
   }),
  };
  try {
   const confirmed = await saveIntentTrial(trial, document, environment);
   if (!stillHere()) return;
   setDocument(confirmed); onDocument?.(confirmed, document); setTrialId(crypto.randomUUID()); setRatings({}); setSavedOnce(true);
   setStatus('Essai enregistré et relu dans cette sandbox. Les notes sont des avis : aucun réglage du jeu modifié.');
  } catch (e) { if (stillHere()) setStoreError(e instanceof Error ? e.message : String(e)); return false; }
  finally { if (stillHere()) setSaving(false); }
 }
 /** Marks given to a sound whose text, emotion or voice changed since: no chosen card can save them. */
 const isOrphan = ([provider, rating]: [string, Rating]) => Boolean(rating.rating || rating.off.trim()) && !chosen.some(card => card.provider === provider && card.key === rating.key);
 const orphans = Object.entries(ratings).some(isOrphan);
 const dropOrphans = () => setRatings(old => Object.fromEntries(Object.entries(old).filter(entry => !isOrphan(entry))));
 const dropRatings = onDocument ? () => setRatings({}) : undefined;
 useUnsavedChanges({
  dirty: Object.values(ratings).some(r => r.rating || r.off.trim()), label: 'Test texte vers voix : notes de l’essai', saving, save: saveTrial, discard: dropRatings,
  blocked: canSave ? null : 'Une note ou un commentaire manque.',
 });
 async function reload() {
  setStoreError(''); setStoreReady(false);
  try { const value = await readWorkshop(environment); if (stillHere()) { setDocument(value); setStoreReady(true); setStatus('Essais rechargés ; votre brouillon est conservé.'); } }
  catch (e) { if (stillHere()) setStoreError(e instanceof Error ? e.message : String(e)); }
 }
 /** After a saved trial: start another one without leaving the tab; heard audio stays replayable this session. */
 function newTest(target: 1 | 2) {
  stop(); setRatings({}); setFailures({}); setTrialId(crypto.randomUUID()); setSavedOnce(false); setStatus('');
  if (target === 2) setIntentId('');
  setStep(target);
 }
 function resume(trial: IntentTrial) {
  stop(); setPassageId(trial.passage.id); setText(trial.passage.text); setIntentId(trial.intent.id); setSelected(trial.cards.map(c => c.provider)); setRatings({}); setTrialId(crypto.randomUUID()); setStep(4);
  setStatus('Texte, intention et fournisseurs repris sans audio : chaque génération est un nouvel appel.');
 }
 return {
  environment, ready, error, status, storeError, storeReady, document, character, setCharacter, locale, setLocale, localeServices, step, passageId, text, setText, intentId, setIntentId, selected, savedOnce, generated, failures, ratings, busy, saving, name, intent, situation, cards, chosen, canSave, table, stop, choosePassage, toggle, goTo, generate, rate, saveTrial, reload, newTest, resume,
  setDocument, orphans, dropOrphans,
 };
}
export type IntentTrialBench = ReturnType<typeof useIntentTrial>;
