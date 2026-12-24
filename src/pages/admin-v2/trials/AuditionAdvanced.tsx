import type { AuditionBench } from "@/components/admin/trials/useAuditionBench";
import type { SettingId } from "@/components/adminV2/facts";
import { Fold } from "@/components/adminV2/Levels";
import { FactRow, SelectInput } from "@/components/adminV2/SettingField";
import { SettingCard, SettingRow } from "@/components/adminV2/SettingRow";
import { GRADIUM_BUFFER_PRESETS, type GradiumBufferPreset } from "@/services/tts/gradiumStreamPlayer";
import { PROVIDER_ACTING_SUPPORT } from "@/services/tts/performanceIntent";
import { AUDITION_PROVIDERS, type AuditionTransport } from "@/services/tts/speechAudition";
import { ELEVENLABS_WORKSHOP_MODEL, PROVIDER_LABELS } from "@/services/tts/speechIntentWorkshop";
import type { TTSProviderId } from "@/services/tts/types";

const id = (name: string) => `essais-speech-workshop-comparaison-${name}` as SettingId;
const ONLY_GRADIUM = "Seulement avec Gradium.";

/** Another character, service, voice or line; each change starts the pair again. */
export function AuditionAdvanced({ bench, dropping }: { bench: AuditionBench; dropping: (run: () => void) => Promise<void> }) {
  const { characters, character, provider, voice, level, phase, corpora, finalists, comparison, requestedTransport, bufferPreset, resetPair } = bench;
  const gradium = provider === "gradium";
  return (
    <Fold title="Autre personnage, autre service, autres répliques" count={7}>
      <div className="adm2-stack">
        <div className="adm2-cards">
          <SettingCard title="Personnage et service">
            <FactRow id={id("personnage")}>
              {(field) => <SelectInput {...field} value={character} options={characters.map(({ key, name }) => ({ value: key, label: name }))} onChange={(value) => void dropping(() => bench.selectCharacter(String(value)))} />}
            </FactRow>
            <FactRow id={id("service")}>
              {(field) => (
                <SelectInput {...field} value={provider} options={AUDITION_PROVIDERS.map((value) => ({ value, label: PROVIDER_LABELS[value] }))}
                  onChange={(value) => { resetPair(); bench.setProvider(value as TTSProviderId); bench.setComparison("vocal"); }} />
              )}
            </FactRow>
            <p className="adm2-help">{PROVIDER_ACTING_SUPPORT[provider].detailFr}{provider === "elevenlabs" ? ` Ici, ElevenLabs parle avec ${ELEVENLABS_WORKSHOP_MODEL}, pas avec le modèle du jeu.` : ""}</p>
            <FactRow id={id("voix")}>
              {(field) => <input {...field} className="adm2-input" type="text" spellCheck={false} autoComplete="off" maxLength={500} placeholder="Aucune voix pour ce service" value={voice ?? ""} onChange={(event) => { resetPair(); bench.setVoices((old) => ({ ...old, [`${character}:${provider}`]: event.target.value })); }} />}
            </FactRow>
            <FactRow id={id("rugosite")}>
              {(field) => <SelectInput {...field} value={level} options={[0, 1, 2, 3].map((value) => ({ value, label: String(value) }))} onChange={(value) => { resetPair(); bench.setLevel(Number(value)); }} />}
            </FactRow>
          </SettingCard>
          <SettingCard title="Répliques et envoi du son">
            <SettingRow label="Répliques écoutables" help="Les deux premières, ou celles que vous cochez. Ce choix n’est pas enregistré.">
              {(field) => <SelectInput {...field} value={phase} options={[{ value: "initial", label: "Les deux premières" }, { value: "finalists", label: "Celles que je coche" }]} onChange={(value) => { resetPair(); bench.setPhase(value as typeof phase); }} />}
            </SettingRow>
            {phase === "finalists" ? (
              <div className="adm2-with-tip" role="group" aria-label="Répliques cochées">
                {(corpora[character] ?? []).map((item) => (
                  <label key={item.id} className="adm2-check">
                    <input type="checkbox" checked={finalists.includes(item.id)} onChange={(event) => { resetPair(); const on = event.target.checked; bench.setFinalists((old) => (on ? [...old, item.id] : old.filter((other) => other !== item.id))); }} />{item.id}
                  </label>
                ))}
              </div>
            ) : null}
            <FactRow id={id("type")} blocked={gradium ? undefined : ONLY_GRADIUM}>
              {(field) => <SelectInput {...field} value={comparison} options={[{ value: "vocal", label: "Un réglage de la voix" }, { value: "pauses", label: "Pauses expérimentales" }]} onChange={(value) => { resetPair(); bench.setComparison(value as typeof comparison); }} />}
            </FactRow>
            <FactRow id={id("envoi")} blocked={!gradium ? ONLY_GRADIUM : comparison === "pauses" ? "Les pauses demandent un son reçu au fur et à mesure." : undefined}>
              {(field) => <SelectInput {...field} value={requestedTransport} options={[{ value: "rest", label: "En une fois" }, { value: "websocket", label: "Au fur et à mesure, sinon en une fois" }]} onChange={(value) => { resetPair(); bench.setTransport(value as AuditionTransport); }} />}
            </FactRow>
            <FactRow id={id("reserve")} blocked={!gradium ? ONLY_GRADIUM : requestedTransport !== "websocket" ? "Seulement quand le son est reçu au fur et à mesure." : undefined}>
              {(field) => <SelectInput {...field} value={bufferPreset} options={Object.entries(GRADIUM_BUFFER_PRESETS).map(([value, preset]) => ({ value, label: `${value === "current" ? "Actuelle" : value} : ${preset.prebufferMs} ms, puis ${preset.rebufferMs} ms` }))} onChange={(value) => { resetPair(); bench.setBufferPreset(value as GradiumBufferPreset); }} />}
            </FactRow>
            {gradium ? <p className="adm2-help">Les pauses expérimentales suivent les limites du rendu dans le jeu. Un son reçu en une fois ne permet pas de les juger.</p> : null}
          </SettingCard>
        </div>
        <DraftWithoutListening bench={bench} />
      </div>
    </Fold>
  );
}

function DraftWithoutListening({ bench }: { bench: AuditionBench }) {
  const { valid, differs, name, hypothesis, storeReady, busy, saving } = bench;
  return (
    <SettingCard title="Enregistrer un brouillon sans écoute" help="Garde les choix, le nom et la question, en disant qu’ils n’ont pas été écoutés. Il faut une seule différence entre les deux versions.">
      <SettingRow label="Nom du brouillon" help="Le même que « Nom de la comparaison ».">
        {(field) => <input {...field} className="adm2-input adm2-input-wide" type="text" maxLength={100} value={name} onChange={(event) => { bench.setName(event.target.value); bench.setUnsavedNotes(true); }} />}
      </SettingRow>
      <SettingRow label="Question du brouillon" help="La même que « Question posée »." stacked>
        {(field) => <input {...field} className="adm2-input" type="text" maxLength={500} value={hypothesis} onChange={(event) => { bench.setHypothesis(event.target.value); bench.setUnsavedNotes(true); }} />}
      </SettingRow>
      <div className="adm2-actions">
        <button type="button" className="adm2-button" disabled={!valid || !differs || !name.trim() || !hypothesis.trim() || !storeReady || busy || saving} onClick={() => void bench.saveComparison()}>Enregistrer ce brouillon</button>
        <span className="adm2-help">{!valid ? "Choisissez d’abord une réplique, son état et une voix." : !differs ? "Les deux versions sont identiques." : !name.trim() ? "Donnez un nom." : "Gardé dans ce bac à sable. Rien n’est appliqué au jeu."}</span>
      </div>
    </SettingCard>
  );
}
