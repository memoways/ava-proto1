import { Link } from "react-router-dom";
import type { IntentTrialBench } from "@/components/admin/trials/useIntentTrial";
import { closedInGame } from "@/components/admin/characters/runtime/useCharacterActivation";
import type { Confirm } from "@/components/admin/unsaved/draftOptions";
import { settingFact } from "@/components/adminV2/facts";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { Segments } from "@/components/adminV2/Segments";
import { FactRow, SelectInput } from "@/components/adminV2/SettingField";
import { SettingCard } from "@/components/adminV2/SettingRow";
import { adminV2TabPath } from "@/services/adminV2Menu";
import { displayNameForCharacter } from "@/services/characterRegistry";
import { SETTING_CHARACTERS, settingCharacter, type SettingCharacter } from "@/services/characterSettings";
import { DEFAULT_LOCALE, LOCALE_ADMIN_NAMES, LOCALES, type Locale } from "@/services/locale";
import { INTENT_PASSAGES, PROVIDER_LABELS, recipeWords, WORKSHOP_INTENTS } from "@/services/tts/speechIntentWorkshop";
import { IntentTrialResults } from "./IntentTrialResults";
import { TrialSteps } from "./TrialSteps";
import { languageName, plain, proof } from "./voiceTrialText";

const SCORES = ["1", "2", "3", "4", "5"].map((value) => ({ value, label: value }));
type Card = IntentTrialBench["cards"][number];

/** One text and one emotion, played by several services and rated by ear. Nothing here reaches the game. */
export function IntentTrialView({ trial, confirm }: { trial: IntentTrialBench; confirm: Confirm }) {
  const { ready, error, status, step, character, name, locale, passageId, text, intent, cards, chosen, ratings, orphans, saving } = trial;
  const rated = Object.values(ratings).some((rating) => rating.rating || rating.off.trim());
  /** Runs at once, or after a yes when marks would be lost. */
  const dropping = (run: () => void) => async () => {
    if (!rated || await confirm({ title: "Oublier les notes non enregistrées ?", text: "Les notes et les remarques de cet essai seront perdues.", action: "Oublier" })) run();
  };
  const steps = [
    { title: "Texte à jouer", detail: `${name}, ${languageName(locale)} · ${passageId === "libre" ? "texte libre" : passageId}`, open: true },
    { title: "Émotion", detail: intent?.label ?? "à choisir", open: ready && Boolean(text.trim()) },
    { title: "Voix à comparer", detail: chosen.length > 0 ? `${chosen.length} voix` : "à choisir", open: ready && Boolean(text.trim() && intent) },
    { title: "Écouter et noter", detail: rated ? "notes à enregistrer" : "1 à 5, à l’oreille", open: ready && Boolean(text.trim() && intent && chosen.some((card) => card.available)) },
  ];
  return (
    <>
      <div className="adm2-with-tip">
        <h2>Un texte, une émotion, plusieurs services notés à l’oreille</h2>
        {step > 1 || rated ? <button type="button" className="adm2-button adm2-push" disabled={saving} onClick={dropping(() => trial.newTest(1))}>Recommencer un test</button> : null}
      </div>
      {error ? <p role="alert" className="adm2-notice adm2-notice-bad">Les voix ou les services ne se lisent pas : {plain(error)}. Rechargez la page pour réessayer.</p> : null}
      {!ready && !error ? <p role="status" className="adm2-help">Lecture des services et des voix…</p> : null}
      <TrialSteps label="Étapes de l’essai" steps={steps} step={step} onStep={trial.goTo} />
      {status ? <p role="status" className="adm2-notice adm2-notice-plain">{plain(status)}</p> : null}
      {orphans ? (
        <div className="adm2-notice adm2-line">
          <span>Des notes portent sur un son qui ne correspond plus au texte, à l’émotion ou à la voix choisis. Elles ne peuvent pas être enregistrées.</span>
          <button type="button" className="adm2-button" onClick={trial.dropOrphans}>Oublier ces notes</button>
        </div>
      ) : null}
      {step === 1 ? <TextStep trial={trial} /> : null}
      {step === 2 ? (
        <section className="adm2-card" aria-label="Émotion">
          <div className="adm2-card-head">
            <h2>Quelle émotion pour {name} ?</h2>
            <HelpTip subject="Émotion à jouer">{settingFact("essais-speech-workshop-intention-emotion").help}</HelpTip>
          </div>
          <div className="adm2-steps" role="group" aria-label="Émotion à jouer">
            {WORKSHOP_INTENTS.map((item) => (
              <button key={item.id} type="button" className="adm2-block" aria-pressed={item.id === trial.intentId} onClick={() => { trial.stop(); trial.setIntentId(item.id); }}>
                <b>{item.label}</b><small>{item.explanation}</small><small>Demandé : {recipeWords(item.recipe)}</small>
              </button>
            ))}
          </div>
          <div className="adm2-actions">
            <button type="button" className="adm2-button" onClick={() => trial.goTo(1)}>Revenir au texte</button>
            <button type="button" className="adm2-button adm2-button-main" disabled={!intent} onClick={() => trial.goTo(3)}>Continuer vers les services</button>
          </div>
        </section>
      ) : null}
      {step >= 3 && intent ? (
        <p className="adm2-help adm2-trial-asked"><strong>{name}, en {languageName(locale)}, « {intent.label} »</strong> : {recipeWords(intent.recipe)}. Même demande à tous les services.<q>{text.trim()}</q></p>
      ) : null}
      {step === 3 ? (
        <section className="adm2-card" aria-label="Voix à comparer">
          <div className="adm2-card-head">
            <h2>Voix à comparer</h2>
            <HelpTip subject="Voix à comparer">{settingFact("essais-speech-workshop-intention-services").help} Les réglages propres à chaque service diffèrent : chaque carte les montre.</HelpTip>
          </div>
          <div className="adm2-steps">
            {cards.map((card) => (
              <label key={card.provider} className="adm2-block">
                <span className="adm2-check">
                  <input type="checkbox" checked={trial.selected.includes(card.provider)} disabled={!card.available} onChange={(event) => trial.toggle(card.provider, event.target.checked)} />
                  <b>{PROVIDER_LABELS[card.provider]}</b>
                </span>
                <small>{card.voice.label}</small>
              </label>
            ))}
          </div>
          <p className="adm2-help">Les voix de {name} se choisissent dans <Link className="adm2-link" to={adminV2TabPath("voice")}>les réglages des voix</Link>. Une clé absente ou refusée se voit au premier essai.</p>
          <div className="adm2-actions">
            <button type="button" className="adm2-button" onClick={() => trial.goTo(2)}>Revenir à l’émotion</button>
            <button type="button" className="adm2-button adm2-button-main" disabled={!chosen.some((card) => card.available)} onClick={() => trial.goTo(4)}>Écouter et noter</button>
          </div>
        </section>
      ) : null}
      {step === 4 && intent ? <ListenStep trial={trial} rated={rated} /> : null}
      <IntentTrialResults trial={trial} onResume={(past) => void dropping(() => {
        // The same person in the same language, or the marks of the two trials could not be compared.
        const speaker = settingCharacter(past.character);
        if (speaker) trial.setCharacter(speaker);
        trial.setLocale(LOCALES.find((code) => code === past.locale) ?? DEFAULT_LOCALE);
        trial.resume(past);
      })()} />
    </>
  );
}

function TextStep({ trial }: { trial: IntentTrialBench }) {
  const { character, locale, localeServices, passageId, situation, text, name, ready, stop } = trial;
  return (
    <div className="adm2-cards">
      <SettingCard title="Qui parle, et en quelle langue">
        <FactRow id="essais-speech-workshop-intention-personnage" immediate={false}>
          {(field) => <SelectInput {...field} value={character} options={SETTING_CHARACTERS.map((value) => ({ value, label: `${displayNameForCharacter(value)}${closedInGame(value) ? " (inactif)" : ""}` }))} onChange={(value) => { stop(); trial.setCharacter(value as SettingCharacter); }} />}
        </FactRow>
        <FactRow id="essais-speech-workshop-intention-langue">
          {(field) => <SelectInput {...field} value={locale} options={LOCALES.map((value) => ({ value, label: LOCALE_ADMIN_NAMES[value] }))} onChange={(value) => { stop(); trial.setLocale(value as Locale); }} />}
        </FactRow>
        {locale === DEFAULT_LOCALE ? null : (
          <p className="adm2-help">Comme une partie en {languageName(locale)} : le code « {localeServices?.[locale].tts.languageCode || locale} » est envoyé au service, avec les prononciations et la voix de cette langue, sinon la voix française de {name}. Écrivez le texte dans cette langue.</p>
        )}
        <FactRow id="essais-speech-workshop-intention-passage">
          {(field) => (
            <SelectInput {...field} value={passageId} options={[...INTENT_PASSAGES.map((passage) => ({ value: passage.id, label: `${passage.id} · ${passage.title}` })), { value: "libre", label: "Texte libre" }]}
              onChange={(value) => trial.choosePassage(value as typeof passageId)} />
          )}
        </FactRow>
        <p className="adm2-help">Situation : {plain(situation)}{character === "max" || passageId === "libre" ? "" : " Les trois passages sont écrits pour Max."}</p>
      </SettingCard>
      <SettingCard title="Ce qui est dit">
        <FactRow id="essais-speech-workshop-intention-texte" more="Il n’est ni envoyé dans le jeu, ni écrit dans la fiche.">
          {(field) => <textarea {...field} className="adm2-input" rows={8} maxLength={1200} value={text} onChange={(event) => { stop(); trial.setText(event.target.value); }} />}
        </FactRow>
        <p className="adm2-help">{text.length.toLocaleString("fr-CH")} caractères sur 1’200. Un texte plus court coûte moins cher.</p>
        <div className="adm2-actions"><button type="button" className="adm2-button adm2-button-main" disabled={!text.trim() || !ready} onClick={() => trial.goTo(2)}>Continuer vers l’émotion</button></div>
      </SettingCard>
    </div>
  );
}

function ListenStep({ trial, rated }: { trial: IntentTrialBench; rated: boolean }) {
  const { chosen, canSave, savedOnce, saving, storeReady } = trial;
  return (
    <>
      <p className="adm2-help adm2-with-tip">Chaque « Générer » est un appel payant au service, au coût inconnu ici.
        <HelpTip subject="Coût des écoutes">Les 16 derniers sons de la séance se réécoutent sans nouvel appel ; un son plus ancien est généré à nouveau. Tous les services répondent en une fois : on compare la voix, pas l’attente.</HelpTip>
      </p>
      <div className="adm2-thirds">{chosen.map((card) => <ServiceCard key={card.provider} card={card} trial={trial} />)}</div>
      {savedOnce && !rated ? (
        <div className="adm2-notice adm2-notice-plain adm2-line">
          <span>Essai enregistré. Faire un autre test :</span>
          <button type="button" className="adm2-button adm2-button-main" onClick={() => trial.newTest(2)}>Même texte, autre émotion</button>
          <button type="button" className="adm2-button" onClick={() => trial.newTest(1)}>Autre texte</button>
        </div>
      ) : (
        <div className="adm2-actions">
          <button type="button" className="adm2-button" disabled={saving} onClick={() => trial.goTo(3)}>Revenir aux services</button>
          <button type="button" className="adm2-button adm2-button-main" disabled={!canSave} onClick={() => void trial.saveTrial()}>{saving ? "Enregistrement…" : "Enregistrer l’essai et mes notes"}</button>
          <span className="adm2-help">{!storeReady ? "Les essais enregistrés ne sont pas lus : enregistrement impossible." : canSave || !rated ? "Gardé dans ce bac à sable, sans le son." : "Une remarque manque pour une note sous 5."}</span>
        </div>
      )}
    </>
  );
}

function ServiceCard({ card, trial }: { card: Card; trial: IntentTrialBench }) {
  const { provider, voice, plan, key, available } = card;
  const { busy, saving, text, failures } = trial;
  const label = PROVIDER_LABELS[provider];
  const done = trial.generated[provider]?.key === key ? trial.generated[provider] : undefined;
  const rating = trial.ratings[provider]?.key === key ? trial.ratings[provider] : undefined;
  return (
    <article className="adm2-card" aria-label={`Carte ${label}`}>
      <div className="adm2-card-head"><h2>{label}</h2></div>
      <p className="adm2-help">{voice.label}{plan.model ? <>, modèle <span className="adm2-mono">{plan.model}</span></> : null}</p>
      {available ? (
        <div className="adm2-actions">
          <button type="button" className={done ? "adm2-button" : "adm2-button adm2-button-main"} disabled={Boolean(busy) || saving || !text.trim()} onClick={() => void trial.generate(card)}>
            {busy === provider ? "Son en cours…" : done ? `Réécouter ${label}` : `Générer et écouter ${label}`}
          </button>
          {busy === provider ? <button type="button" className="adm2-button" onClick={trial.stop}>Arrêter</button> : null}
        </div>
      ) : <p className="adm2-notice">Aucune voix réglée pour ce service.</p>}
      {failures[provider] ? <p role="alert" className="adm2-error">{label} n’a pas répondu : {plain(failures[provider] ?? "")}</p> : null}
      {done ? <p className="adm2-help">Dernière écoute : {proof(done.evidence)}{done.evidence.model ? `, modèle ${done.evidence.model}` : ""}.</p> : null}
      {plan.note ? <p className="adm2-help">{plan.note}</p> : null}
      <div className="adm2-trial-rating">
        <span className="adm2-with-tip"><strong>Votre note</strong><HelpTip subject={`Votre note, ${label}`}>{settingFact("essais-speech-workshop-intention-note").help} 1 : ne correspond pas du tout à l’émotion ; 5 : correspond totalement.</HelpTip></span>
        {done ? <Segments label={`Votre note, ${label}`} options={SCORES} value={String(rating?.rating ?? "")} onChange={(value) => trial.rate(card, { rating: Number(value) })} /> : <p className="adm2-help">Générez d’abord le son pour noter.</p>}
        {done ? <p className="adm2-help">1 : pas du tout l’émotion. 5 : totalement.</p> : null}
      </div>
      {rating?.rating && rating.rating < 5 ? (
        <div className="adm2-trial">
          <label>Ce qui ne va pas (obligatoire sous 5)
            <textarea className="adm2-input" rows={2} maxLength={500} aria-label={`Ce qui ne va pas, ${label}`} value={rating.off} onChange={(event) => trial.rate(card, { off: event.target.value })} />
          </label>
        </div>
      ) : null}
      <details className="adm2-changes">
        <summary>Réglages envoyés</summary>
        <ul>{plan.parameters.map((parameter) => <li key={parameter.label}><span>{parameter.label}</span><strong>{String(parameter.value)}</strong></li>)}</ul>
        <p className="adm2-help">Sans effet avec ce service : {plan.ignored.join(" ; ")}.</p>
      </details>
    </article>
  );
}
