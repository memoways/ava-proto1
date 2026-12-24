import type { AuditionBench } from "@/components/admin/trials/useAuditionBench";
import type { Confirm } from "@/components/admin/unsaved/draftOptions";
import { settingFact, type SettingId } from "@/components/adminV2/facts";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { FactRow, NumberInput, SelectInput } from "@/components/adminV2/SettingField";
import { PROVIDER_ACTING_SUPPORT } from "@/services/tts/performanceIntent";
import { PROVIDER_LABELS } from "@/services/tts/speechIntentWorkshop";
import { VOCAL_CONTROLS, type VocalControl } from "@/services/tts/speechWorkshop";
import type { WorkshopComparison } from "@/services/tts/speechWorkshopStore";
import { AuditionAdvanced } from "./AuditionAdvanced";
import { AuditionExpert } from "./AuditionExpert";
import { SavedComparisons } from "./SavedComparisons";
import { TrialSteps } from "./TrialSteps";
import { choices, CONTROLS, controlValue, DECISIONS, DELIVERIES, EMOTIONS, NOTES, plain, proof, TRANSPORTS } from "./voiceTrialText";

const id = (name: string) => `essais-speech-workshop-comparaison-${name}` as SettingId;
type MappingControl = AuditionBench["mappingControl"];

/** One line played twice, with a single difference. Nothing here reaches the game. */
export function AuditionView({ bench, confirm }: { bench: AuditionBench; confirm: Confirm }) {
  const { ready, error, status, step, line, active, provider, valid, differs, aResult, bResult, busy, saving, unsavedNotes, eligible, voice, control, comparison, mappingControl } = bench;
  /** Runs at once, or after a yes when an opinion not saved would be lost. */
  const dropping = async (run: () => void) => {
    if (unsavedNotes && !await confirm({ title: "Oublier l’avis non enregistré ?", text: "Le nom, la question et les notes de cette comparaison seront perdus.", action: "Oublier" })) return;
    run();
    bench.setUnsavedNotes(false);
  };
  const missing = [
    !line?.state && "choisir un état",
    !line?.text.trim() && "écrire un texte",
    !voice && "indiquer une voix dans les options avancées",
    !eligible && "cocher cette réplique dans les options avancées",
  ].filter(Boolean);
  const tested = comparison === "pauses" ? "pauses" : provider === "gradium" ? control : mappingControl;
  const steps = [
    { title: "Choisir la réplique", detail: line ? `${line.id} · ${line.state || "état à choisir"}` : "", open: !busy },
    { title: "Écouter la version actuelle", detail: aResult ? "écoutée" : "à écouter", open: !busy && Boolean(valid) },
    { title: "Écouter un essai", detail: `${CONTROLS[tested]}${bResult ? ", écouté" : ""}`, open: !busy && Boolean(valid && aResult) },
    { title: "Donner son avis", detail: aResult && bResult ? DECISIONS[bench.decision].label : "après les deux écoutes", open: !busy && Boolean(valid && aResult && bResult) },
  ];
  return (
    <>
      <div className="adm2-with-tip"><h2>Une réplique, deux versions, une seule différence</h2></div>
      {error ? <p role="alert" className="adm2-notice adm2-notice-bad">{plain(error)}</p> : null}
      {!ready && !error ? <p role="status" className="adm2-help">Lecture des fiches et des réglages de voix…</p> : null}
      {!ready ? null : (
        <>
          {bench.providerParametersChanged ? (
            <div role="status" className="adm2-notice">
              <p>Les réglages de ce service ont changé depuis la comparaison chargée. Elle est gardée ; pour écouter à nouveau, préparez une comparaison avec les réglages d’aujourd’hui.</p>
              <button type="button" className="adm2-button" onClick={() => void dropping(() => bench.selectCharacter(bench.character))}>Préparer avec les réglages actuels</button>
            </div>
          ) : null}
          {bench.referencesChanged ? <p role="status" className="adm2-notice">Des réglages ou la fiche ont changé depuis la comparaison chargée. Le brouillon garde ses anciennes valeurs : voir « Références et différences », plus bas.</p> : null}
          {status ? <p role="status" className="adm2-notice adm2-notice-plain">{plain(status)}</p> : null}
          <TrialSteps label="Étapes de la comparaison" steps={steps} step={step} onStep={(next) => { if (next === 1) bench.resetPair(); else bench.setStep(next); }} />
          <section className="adm2-card" aria-label={steps[step - 1].title}>
            <div className="adm2-card-head"><h2>{steps[step - 1].title}</h2></div>
            {step === 1 ? <LineStep bench={bench} missing={missing.join(", puis ")} /> : (
              <>
                <p className="adm2-help adm2-trial-asked"><strong>{active?.name}, {line?.id}, état « {line?.state} »</strong>, avec {PROVIDER_LABELS[provider]}. Même voix et même texte pour les deux écoutes.<q>{line?.text}</q></p>
                {step === 2 ? <p>Écoutez d’abord la voix avec les réglages actuels.</p> : null}
                {step === 3 ? <TestedSetting bench={bench} /> : null}
                {step >= 3 ? <Difference bench={bench} tested={tested} /> : null}
                <Heard bench={bench} />
                {step === 4 ? <OpinionStep bench={bench} /> : null}
                <div className="adm2-actions">
                  {step === 2 ? <button type="button" className="adm2-button adm2-button-main" disabled={!valid || busy || saving} onClick={() => void bench.listen("A")}>{busy ? "Son en cours…" : "Écouter la version actuelle"}</button> : null}
                  {step === 3 ? <button type="button" className="adm2-button adm2-button-main" disabled={!valid || !differs || !aResult || busy || saving} onClick={() => void bench.listen("B")}>{busy ? "Son en cours…" : "Écouter l’essai"}</button> : null}
                  {step === 4 ? (
                    <button type="button" className="adm2-button adm2-button-main" disabled={!bench.storeReady || !bench.name.trim() || !bench.hypothesis.trim() || !aResult || !bResult || busy || saving} onClick={() => void bench.saveComparison()}>
                      {saving ? "Enregistrement…" : "Enregistrer la comparaison et mon avis"}
                    </button>
                  ) : null}
                  {busy ? <button type="button" className="adm2-button" onClick={bench.stop}>Arrêter</button> : null}
                  {!busy && step > 2 ? <button type="button" className="adm2-button" onClick={() => bench.setStep(2)}>Réécouter la version actuelle</button> : null}
                  {!busy && step === 4 ? <button type="button" className="adm2-button" onClick={() => bench.setStep(3)}>Réécouter ou modifier l’essai</button> : null}
                  {!busy ? <button type="button" className="adm2-button" onClick={bench.resetPair}>Revenir au choix de la réplique</button> : null}
                </div>
                {step === 4 && bench.savedApart ? <p className="adm2-help">La réplique, la voix ou un réglage a changé : ce sera une nouvelle comparaison. « {bench.editing?.name} » reste telle quelle.</p> : null}
                {step === 4
                  ? <p className="adm2-help">{bench.storeReady ? bench.name.trim() && bench.hypothesis.trim() ? "Gardé dans ce bac à sable, sans le son. Rien n’est appliqué au jeu." : "Il manque un nom ou une question." : "Les comparaisons enregistrées ne sont pas lues : enregistrement impossible."}</p>
                  : <p className="adm2-help">Chaque écoute nouvelle est un appel payant au service, au coût inconnu ici. Les 16 derniers sons de la séance se réécoutent sans nouvel appel.</p>}
              </>
            )}
          </section>
          <AuditionAdvanced bench={bench} dropping={dropping} />
        </>
      )}
      <SavedComparisons bench={bench} dropping={dropping} />
      {ready ? <AuditionExpert bench={bench} /> : null}
    </>
  );
}

function LineStep({ bench, missing }: { bench: AuditionBench; missing: string }) {
  const { corpora, character, lineIndex, line, active, valid, busy, saving } = bench;
  return (
    <>
      <FactRow id={id("replique")}>
        {(field) => (
          <SelectInput {...field} value={lineIndex} options={(corpora[character] ?? []).map((item, index) => ({ value: index, label: `${item.id} · ${item.text.slice(0, 60)}` }))}
            onChange={(value) => { bench.resetPair(); bench.setLineIndex(Number(value)); }} />
        )}
      </FactRow>
      <p className="adm2-help">Moment de l’appel : {line?.context}. Max et Emma ont quatre répliques chacun ; aucune n’est écrite pour Ava et Léo.</p>
      <FactRow id={id("etat")}>
        {(field) => (
          <SelectInput {...field} value={line?.state ?? ""} options={[{ value: "", label: "Choisir un état" }, ...(active?.states ?? []).map((state) => ({ value: state.name, label: state.name }))]}
            onChange={(value) => bench.patchLine({ state: String(value) })} />
        )}
      </FactRow>
      {line?.state ? <p className="adm2-help">{active?.states.find((state) => state.name === line.state)?.description}</p> : null}
      <FactRow id={id("texte")}>
        {(field) => <textarea {...field} className="adm2-input" rows={3} maxLength={500} value={line?.text ?? ""} onChange={(event) => bench.patchLine({ text: event.target.value })} />}
      </FactRow>
      <div className="adm2-actions">
        <button type="button" className="adm2-button adm2-button-main" disabled={!valid || busy || saving} onClick={() => bench.setStep(2)}>Continuer vers la version actuelle</button>
        <span className="adm2-help">{missing ? `Il reste à ${missing}.` : "Aucun son ne démarre encore."}</span>
      </div>
    </>
  );
}

function TestedSetting({ bench }: { bench: AuditionBench }) {
  const { provider, comparison, control, vocalValue, mappingControl, mappingValue, speed, a, character, line, stop, differs } = bench;
  const saved = a?.settings.byCharacter[character]?.[line?.state ?? ""];
  if (provider === "gradium" && comparison === "pauses") return <p>L’essai ajoute les pauses expérimentales de Gradium, avec un son reçu au fur et à mesure.</p>;
  const limits = VOCAL_CONTROLS[control];
  const gradium = provider === "gradium";
  const number = gradium || mappingControl === "speed";
  const range = gradium ? limits : { min: 0.7, max: 1.2, step: 0.01 };
  const chooseControl = (value: unknown) => {
    stop();
    if (gradium) { const key = value as VocalControl; bench.setControl(key); bench.setVocalValue(a?.gradium[key] ?? 0); return; }
    const key = value as MappingControl;
    bench.setMappingControl(key);
    bench.setMappingValue(String(saved?.[key] ?? "neutral"));
  };
  const words = mappingControl === "emotion" ? EMOTIONS : DELIVERIES;
  return (
    <>
      <p>Changez un seul réglage, puis écoutez l’essai sur la même réplique.</p>
      <FactRow id={id("reglage")}>
        {(field) => <SelectInput {...field} value={gradium ? control : mappingControl} options={(gradium ? Object.keys(VOCAL_CONTROLS) : ["speed", "emotion", "delivery", "instruction"]).map((value) => ({ value, label: CONTROLS[value] }))} onChange={chooseControl} />}
      </FactRow>
      <FactRow id={id("valeur")} more={number ? `De ${range.min.toLocaleString("fr-CH")} à ${range.max.toLocaleString("fr-CH")}.` : undefined}>
        {(field) => (number ? (
          <NumberInput {...field} {...range} value={gradium ? vocalValue : speed} onChange={(next) => {
            if (next === null || next < range.min || next > range.max) return;
            stop();
            if (gradium) bench.setVocalValue(next); else bench.setSpeed(next);
          }} />
        ) : mappingControl === "instruction" ? (
          <input {...field} className="adm2-input" type="text" maxLength={70} value={mappingValue} onChange={(event) => { stop(); bench.setMappingValue(event.target.value); }} />
        ) : <SelectInput {...field} value={mappingValue} options={choices(words)} onChange={(value) => { stop(); bench.setMappingValue(String(value)); }} />)}
      </FactRow>
      {number ? <p className="adm2-help">De {range.min.toLocaleString("fr-CH")} à {range.max.toLocaleString("fr-CH")}.{gradium && control === "paddingBonus" ? " Plus bas : la voix accélère. Plus haut : elle ralentit. L’état du personnage peut limiter la valeur envoyée." : ""}{gradium && control === "cfgCoef" ? " Gradium ne tient plus compte de ce réglage : les deux versions sonneront pareil." : ""}</p> : null}
      {gradium ? null : (
        <div className="adm2-help adm2-with-tip"><span>Ce que {PROVIDER_LABELS[provider]} sait jouer : <strong>{PROVIDER_ACTING_SUPPORT[provider].labelFr}</strong></span><HelpTip subject={`Ce que ${PROVIDER_LABELS[provider]} sait jouer`}>{PROVIDER_ACTING_SUPPORT[provider].detailFr}</HelpTip></div>
      )}
      {differs ? null : (
        <p className="adm2-notice">{!gradium && !saved ? "Aucun rendu enregistré pour cet état : enregistrez-le d’abord dans « Rendu dans le jeu »."
          : !gradium && a?.settings.enabled !== true ? "« Voix adaptée à l’état du personnage » était coupée à l’ouverture de cette comparaison : l’essai serait identique."
            : "Les deux versions ont la même valeur : changez l’essai pour l’écouter."}</p>
      )}
    </>
  );
}

/** Before and after, read from the two versions themselves. */
function Difference({ bench: { a, b, character, line, provider }, tested }: { bench: AuditionBench; tested: string }) {
  const read = (version: AuditionBench["a"]) => (tested === "pauses" ? null : provider === "gradium" ? version?.gradium[tested as VocalControl] : version?.settings.byCharacter[character]?.[line?.state ?? ""]?.[tested as MappingControl]);
  const [before, after] = tested === "pauses" ? ["sans", "expérimentales"] : [read(a), read(b)].map((value) => (value === undefined ? "rien d’enregistré" : controlValue(tested, value)));
  return <p className="adm2-headline" aria-label="Différence comparée">{CONTROLS[tested]} : {before} <span aria-hidden>→</span><span className="adm2-only-read"> devient </span> {after}</p>;
}

function Heard({ bench: { aResult, bResult, step } }: { bench: AuditionBench }) {
  const heard = [{ name: "Version actuelle", result: aResult }, ...(step > 2 ? [{ name: "Essai", result: bResult }] : [])];
  return (
    <div className="adm2-steps">
      {heard.map(({ name, result }) => (
        <div key={name} className="adm2-block">
          <b>{name}</b>
          <small>{result ? `Écoutée : ${proof(result.evidence)}, ${TRANSPORTS[result.evidence.transport]}.` : "Pas encore écoutée avec ces choix."}</small>
          {result?.evidence.transport === "rest_fallback" ? <small>Cette écoute ne permet pas de juger les pauses.</small> : null}
        </div>
      ))}
    </div>
  );
}

function OpinionStep({ bench }: { bench: AuditionBench }) {
  const { name, hypothesis, notes, decision, setUnsavedNotes, setStatus } = bench;
  const touch = () => { setUnsavedNotes(true); setStatus(""); };
  return (
    <>
      <FactRow id={id("avis")}>
        {(field) => <SelectInput {...field} value={decision} options={Object.entries(DECISIONS).map(([value, { label }]) => ({ value, label }))} onChange={(value) => { bench.setDecision(value as WorkshopComparison["decision"]); touch(); }} />}
      </FactRow>
      <FactRow id={id("nom")}>
        {(field) => <input {...field} className="adm2-input adm2-input-wide" type="text" maxLength={100} value={name} onChange={(event) => { bench.setName(event.target.value); touch(); }} />}
      </FactRow>
      <FactRow id={id("question")}>
        {(field) => <textarea {...field} className="adm2-input" rows={2} maxLength={500} value={hypothesis} onChange={(event) => { bench.setHypothesis(event.target.value); touch(); }} />}
      </FactRow>
      {NOTES.map((note) => (
        <FactRow key={note.field} id={id(`note-${note.id}`)}>
          {(field) => <input {...field} className="adm2-input adm2-input-wide" type="text" maxLength={500} placeholder="Facultatif" value={notes[note.field]} onChange={(event) => { bench.setNotes((old) => ({ ...old, [note.field]: event.target.value })); touch(); }} />}
        </FactRow>
      ))}
    </>
  );
}
