import { useEffect, useRef, useState } from 'react';
import { Button } from './ui/button';
import { Textarea } from './ui/textarea';
import { InfoHint } from '@/components/admin/layout/InfoHint';
import SpeechAuditionBench from './SpeechAuditionBench';
import { CHARACTER_NAMES, RATING_LABELS, save, STEPS, useIntentTrial, type PassageId } from './admin/trials/useIntentTrial';
import { adminTabPath } from '@/services/adminNavigation';
import { INTENT_PASSAGES, INTENT_PROVIDERS, PROVIDER_LABELS, WORKSHOP_INTENTS, exportIntentResults, recipeWords } from '@/services/tts/speechIntentWorkshop';
import { DEFAULT_LOCALE, LOCALES, LOCALE_ADMIN_NAMES, type Locale, type LocaleVoiceCharacter } from '@/services/locale';

/**
 * AP4: one text, one acting intent, one card per provider, rated by ear. The AP2
 * bench stays under advanced options. Lot M2: Max or Emma, in the language
 * chosen (code, pronunciations and voice of that language, as in a session).
 */
export default function SpeechIntentWorkshop() {
 const {
  environment, ready, error, status, storeError, storeReady, document, character, setCharacter, locale, setLocale, localeServices, step, passageId, text, setText, intentId, setIntentId, selected, savedOnce, generated, failures, ratings, busy, saving, name, intent, situation, cards, chosen, canSave, table, stop, choosePassage, toggle, goTo, generate, rate, saveTrial, reload, newTest, resume,
 } = useIntentTrial();
 const [advanced, setAdvanced] = useState(false);
 const heading = useRef<HTMLParagraphElement>(null);
 useEffect(() => { heading.current?.focus(); }, [step]);
 if (environment === 'prod') return <section><h3>Atelier de test texte vers voix</h3><p>Réservé aux environnements sandbox.</p></section>;
 return <section aria-label="Atelier de test texte vers voix" className="min-w-0 space-y-4 break-words">
  <fieldset disabled={saving} className="min-w-0 space-y-4">
  <h3 className="text-xl font-semibold">Atelier de test texte vers voix — {name}{locale === DEFAULT_LOCALE ? '' : ` en ${LOCALE_ADMIN_NAMES[locale].toLowerCase()}`}</h3>
  <p className="text-sm text-muted-foreground">Un texte, une émotion, plusieurs fournisseurs notés à l’oreille. <InfoHint text={`Rien ne change dans le jeu. Environnement : ${environment}.`} /></p>
  {error && <p role="alert" className="text-destructive">{error}</p>}
  {status && <p role="status">{status}</p>}
  {!ready && !error && <p>Chargement des fournisseurs…</p>}
  <div className="flex flex-wrap items-center justify-between gap-2"><p ref={heading} tabIndex={-1} aria-label="Étape courante" className="font-medium outline-none">Étape {step} sur 4 — {STEPS[step - 1]}</p>
   {step > 1 && <Button size="sm" variant="outline" disabled={saving} onClick={() => newTest(1)}>Recommencer un test</Button>}</div>
  {step === 1 && <div className="space-y-3 rounded border p-4">
   <div className="flex flex-wrap gap-3">
    <label className="block">Personnage<select className="block rounded border bg-background p-2" aria-label="Personnage" value={character} onChange={e => { stop(); setCharacter(e.target.value as LocaleVoiceCharacter); }}>
     {(Object.keys(CHARACTER_NAMES) as LocaleVoiceCharacter[]).map(key => <option key={key} value={key}>{CHARACTER_NAMES[key]}</option>)}</select></label>
    <label className="block">Langue d’écoute<select className="block rounded border bg-background p-2" aria-label="Langue d’écoute" value={locale} onChange={e => { stop(); setLocale(e.target.value as Locale); }}>
     {LOCALES.map(code => <option key={code} value={code}>{LOCALE_ADMIN_NAMES[code]} ({code})</option>)}</select></label>
   </div>
   {locale !== DEFAULT_LOCALE && <p className="text-sm text-muted-foreground">Écoute comme une session en {LOCALE_ADMIN_NAMES[locale].toLowerCase()} : code « {localeServices?.[locale].tts.languageCode || locale} » envoyé au moteur, prononciations et voix de la langue (Diffusion › Langues), sinon la voix française du personnage. Écrire le texte dans la langue pour juger la voix native.</p>}
   <label className="block">Passage de Max<select className="block w-full max-w-full rounded border bg-background p-2" aria-label="Passage" value={passageId} onChange={e => choosePassage(e.target.value as PassageId)}>
    {INTENT_PASSAGES.map(p => <option key={p.id} value={p.id}>{p.id} — {p.title}</option>)}<option value="libre">Texte libre</option></select></label>
   <p className="text-sm"><strong>Situation :</strong> {situation}</p>
   <label className="block">Texte à jouer (modifiable) <InfoHint text="Ce texte sert seulement à l’atelier : il n’est pas injecté dans le jeu et la fiche Notion n’est pas modifiée." /><Textarea aria-label="Texte à jouer" rows={4} maxLength={1200} value={text} onChange={e => { stop(); setText(e.target.value); }}/></label>
   <Button disabled={!text.trim() || !ready} onClick={() => goTo(2)}>Continuer vers l’émotion</Button>
  </div>}
  {step === 2 && <fieldset className="space-y-2 rounded border p-4"><legend className="px-1 font-medium">Quelle émotion {name} doit-{character === 'emma' ? 'elle' : 'il'} jouer ?</legend>
   <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">{WORKSHOP_INTENTS.map(item => <label key={item.id} className="flex gap-2 rounded border p-2 text-sm"><input type="radio" name="intent" value={item.id} checked={intentId === item.id} onChange={() => { stop(); setIntentId(item.id); }}/><span><strong>{item.label}</strong> — {item.explanation}<br/><span className="text-xs text-muted-foreground">Recette : {recipeWords(item.recipe)}</span></span></label>)}</div>
   <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => goTo(1)}>Revenir au texte</Button><Button disabled={!intent} onClick={() => goTo(3)}>Continuer vers les fournisseurs</Button></div>
  </fieldset>}
  {step >= 3 && intent && <div className="space-y-1 rounded border p-3 text-sm"><p><strong>{intent.label}</strong> — recette identique sur toutes les cartes : {recipeWords(intent.recipe)}.</p><blockquote className="border-l-2 pl-2">{text.trim()}</blockquote></div>}
  {step === 3 && <fieldset className="space-y-2 rounded border p-4"><legend className="px-1 font-medium">Fournisseurs à comparer</legend>
   <p className="text-sm">Même texte, même intention, même recette neutre. <InfoHint text="Les réglages natifs et la voix diffèrent par nature : chaque carte les montre." /></p>
   <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{cards.map(card => <label key={card.provider} className={`flex gap-2 rounded border p-2 text-sm ${card.available ? '' : 'opacity-70'}`}><input type="checkbox" aria-label={`Comparer ${PROVIDER_LABELS[card.provider]}`} checked={selected.includes(card.provider)} disabled={!card.available} onChange={e => toggle(card.provider, e.target.checked)}/><span><strong>{PROVIDER_LABELS[card.provider]}</strong><br/><span className="text-xs">{card.voice.label}</span></span></label>)}</div>
   <p className="text-xs text-muted-foreground">Voix de {name} : <a className="underline" href={adminTabPath('voice')}>Technique → Configuration TTS</a>. <InfoHint text="Elles s’y saisissent une seule fois. Une clé absente ou refusée apparaît sur la carte au premier essai ; aucun son n’est simulé." /></p>
   <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => goTo(2)}>Revenir à l’émotion</Button><Button disabled={!chosen.some(card => card.available)} onClick={() => goTo(4)}>Afficher les cartes côte à côte</Button></div>
  </fieldset>}
  {step === 4 && intent && <div className="space-y-3">
   <p className="text-sm">Un clic = une génération auprès du fournisseur (coût inconnu). <InfoHint text="Un son déjà généré pendant la séance est rejoué sans nouvel appel. Tous en REST : on compare la voix, pas la latence. Seules les cartes écoutées peuvent être notées ; une note de 5 n’active rien et ne change pas le fournisseur du jeu." /></p>
   <div className="grid min-w-0 grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">{chosen.map(card => {
    const done = generated[card.provider]?.key === card.key ? generated[card.provider] : undefined;
    const rating = ratings[card.provider]?.key === card.key ? ratings[card.provider] : undefined;
    const label = PROVIDER_LABELS[card.provider];
    return <article key={card.provider} aria-label={`Carte ${label}`} className="min-w-0 space-y-2 rounded border p-3">
     <h4 className="font-semibold">{label}{card.plan.model ? ` · ${card.plan.model}` : ''}</h4>
     <p className="text-sm">{card.voice.label}</p>
     {card.plan.note && <p role="note" className="text-xs text-amber-300/90">{card.plan.note}</p>}
     <div className="text-xs"><strong>Paramètres appliqués</strong><ul className="list-disc pl-5">{card.plan.parameters.map(p => <li key={p.label}>{p.label} : {String(p.value)}</li>)}</ul></div>
     <div className="text-xs"><strong>Ignoré par ce fournisseur</strong><ul className="list-disc pl-5">{card.plan.ignored.map(item => <li key={item}>{item}</li>)}</ul></div>
     {!card.available ? <p role="note">Indisponible : aucune voix configurée dans Technique → Configuration TTS.</p>
      : <Button disabled={!!busy || saving || !text.trim()} onClick={() => void generate(card)}>{done ? `Réécouter ${label} (sans nouvel appel)` : `Générer et écouter ${label}`}</Button>}
     {busy === card.provider && <Button variant="outline" onClick={stop}>Arrêter</Button>}
     {failures[card.provider] && <p role="alert" className="text-destructive">{label} indisponible ou en échec : {failures[card.provider]}</p>}
     {done && <p className="text-sm">{done.evidence.cached ? 'Rejeu du son de cette séance' : `${done.evidence.providerCalls} requête(s) fournisseur attestée(s)`}{done.evidence.model ? ` · modèle ${done.evidence.model}` : ''}</p>}
     <fieldset disabled={!done} className="space-y-1"><legend className="text-sm font-medium">Est-ce que ça correspond à l’intention ?</legend>
      <div className="flex flex-wrap gap-2">{RATING_LABELS.map((choice, i) => <label key={choice} className="flex items-center gap-1 text-sm"><input type="radio" name={`note-${card.provider}`} aria-label={`Note ${i + 1} ${label}`} checked={rating?.rating === i + 1} onChange={() => rate(card, { rating: i + 1 })}/>{choice}</label>)}</div>
      {!done && <p className="text-xs text-muted-foreground">Générez d’abord le son pour noter.</p>}
      {rating?.rating && rating.rating < 5 && <label className="block text-sm">Qu’est-ce qui est off ? (obligatoire sous 5)<Textarea aria-label={`Ce qui est off ${label}`} maxLength={500} value={rating.off} onChange={e => rate(card, { off: e.target.value })}/></label>}
     </fieldset>
    </article>;
   })}</div>
   {savedOnce ? <div className="flex flex-wrap gap-2 rounded border p-3"><span className="w-full text-sm font-medium">Essai enregistré. Faire un autre test :</span>
     <Button onClick={() => newTest(2)}>Même texte, autre émotion</Button><Button variant="outline" onClick={() => newTest(1)}>Autre texte</Button></div>
    : <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => goTo(3)}>Revenir aux fournisseurs</Button><Button disabled={!canSave} onClick={() => void saveTrial()}>Enregistrer l’essai et mes notes</Button></div>}
  </div>}
  <section aria-label="Résultats par intention" className="space-y-2 rounded border p-4">
   <h4 className="font-semibold">Résultats : intention × fournisseur</h4>
   <p className="text-sm">Moyenne des notes humaines (nombre d’essais). Aucun juge automatique. Audio non conservé.</p>
   {storeError && <p role="alert">{storeError}</p>}
   {!storeReady ? <p>Lecture non confirmée ; aucune sauvegarde autorisée.</p> : !document?.intentTrials?.length && <p>Aucun essai noté dans cette sandbox.</p>}
   {!!document?.intentTrials?.length && <div className="max-w-full overflow-x-auto"><table className="w-full text-sm"><thead><tr><th className="text-left">Intention</th>{INTENT_PROVIDERS.map(p => <th key={p} className="text-left">{PROVIDER_LABELS[p]}</th>)}</tr></thead>
    <tbody>{WORKSHOP_INTENTS.filter(item => table[item.id]).map(item => <tr key={item.id}><td>{item.label}</td>{INTENT_PROVIDERS.map(p => <td key={p}>{table[item.id][p] ? `${table[item.id][p]!.mean} (${table[item.id][p]!.count})` : '—'}</td>)}</tr>)}</tbody></table></div>}
   <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={saving} onClick={() => void reload()}>Recharger les essais</Button>
    <Button variant="outline" disabled={!document?.intentTrials?.length} onClick={() => save(exportIntentResults(document?.intentTrials ?? [], 'csv'), 'atelier-intentions.csv', 'text/csv;charset=utf-8')}>Exporter le tableau (CSV)</Button>
    <Button variant="outline" disabled={!document?.intentTrials?.length} onClick={() => save(exportIntentResults(document?.intentTrials ?? [], 'json'), 'atelier-intentions.json', 'application/json')}>Exporter le tableau (JSON)</Button></div>
   {document?.intentTrials?.slice(0, 20).map(trial => <details key={trial.id}><summary className="cursor-pointer">{trial.intent.label} · {trial.passage.id} · {trial.cards.filter(c => c.rating !== null).map(c => `${PROVIDER_LABELS[c.provider]} ${c.rating}/5`).join(', ')}</summary><div className="space-y-1 py-2 text-sm"><p>{trial.passage.text}</p>
    {trial.cards.map(c => <p key={c.provider}>{PROVIDER_LABELS[c.provider]} : {c.rating === null ? 'non noté' : `${c.rating}/5`}{c.off ? ` — off : ${c.off}` : ''}</p>)}
    <Button variant="outline" disabled={saving} onClick={() => resume(trial)}>Reprendre ce texte et cette intention</Button></div></details>)}
  </section>
  </fieldset>
  <details onToggle={e => setAdvanced((e.currentTarget as HTMLDetailsElement).open)}><summary className="cursor-pointer">Options avancées — réglages bruts et A/B (AP2), Emma, transports, mapping du jeu et preuves</summary>
   <div className="py-3">{advanced && <SpeechAuditionBench />}</div></details>
 </section>;
}
