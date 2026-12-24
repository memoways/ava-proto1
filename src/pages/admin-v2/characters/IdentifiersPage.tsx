import { useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import { useCharacterIdentifiers } from "@/components/admin/characters/identifiers/useCharacterIdentifiers";
import { useConfirmLeave } from "@/components/admin/unsaved/context";
import { ChangesInBar } from "@/components/adminV2/ChangesInBar";
import { settingFact, type SettingId } from "@/components/adminV2/facts";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { Fold } from "@/components/adminV2/Levels";
import { SelectInput, SettingField } from "@/components/adminV2/SettingField";
import { useFieldNames, useSettingForm, type SettingForm } from "@/components/adminV2/settingForm";
import { useConfirm } from "@/components/adminV2/useConfirm";
import { useHoldPage } from "@/components/adminV2/useHoldPage";
import { adminTabPath } from "@/services/adminNavigation";
import { characterIdentifierStatus } from "@/services/characterIdentifiers";
import { getActiveEnvironment } from "@/services/environmentContext";
import { VIDEO_SERVICE_LABELS, videoIdError, type VideoIdService } from "@/services/streamingAvatar/characterIds";
import { VOICE_CHARACTERS, VOICE_PROVIDERS, voiceIdError } from "@/services/tts/characterVoices";
import { PROVIDER_LABELS } from "@/services/tts/speechIntentWorkshop";
import { NUANCE_PERSONAS } from "../../../../supabase/functions/_shared/streamingAvatarRequest";
import { allFields, IDENTIFIER_GUARDS } from "./IdentifiersDraft";
import { IdentifiersFaceTrainer } from "./IdentifiersFaceTrainer";

type Identifiers = ReturnType<typeof useCharacterIdentifiers>;
interface Line { id: SettingId; /** Where the field is, for one character. */ path: (character: string) => string[]; error: (value: string) => string | null }

const video = (id: string, service: VideoIdService, field: string): Line => ({
  id: `personnages-id-${id}` as SettingId, path: (character) => ["characterIds", character, service, field], error: (value) => videoIdError(field, value),
});
const VIDEO_LINES: Line[] = [
  video("tavus-visage", "tavus", "faceId"),
  video("heygen-avatar", "heygen", "avatarId"), video("heygen-voix", "heygen", "voiceId"),
  video("anam-avatar", "anam", "avatarId"), video("anam-voix", "anam", "voiceId"),
  video("lemonslice-agent", "lemonslice", "agentId"), video("lemonslice-image", "lemonslice", "agentImageUrl"),
  video("nuance-persona", "nuance", "personaId"),
];
const VOICE_LINES: Line[] = VOICE_PROVIDERS.map((provider) => ({
  id: `personnages-voix-${provider}` as SettingId, path: (character) => ["voices", character, provider], error: voiceIdError,
}));
const PERSONAS = [{ value: "", label: "Aucune" }, ...NUANCE_PERSONAS.map((value) => ({ value, label: value.charAt(0).toUpperCase() + value.slice(1) }))];

/** « Identifiants » of the new admin: each ID typed once, for every environment. Same logic as the current panel. */
export default function IdentifiersPage() {
  const { confirm, dialog } = useConfirm();
  const ask = useRef<() => boolean | Promise<boolean>>(() => true);
  const guards = useMemo(() => ({ ...IDENTIFIER_GUARDS, confirm: () => ask.current() }), []);
  const identifiers = useCharacterIdentifiers(guards);
  const confirmLeave = useConfirmLeave();
  const { settings, savedSettings, voices, savedVoices, profilesError, ready, rereading, error, unread, dirty, reload, setIdentifiers, assignFace } = identifiers;
  useHoldPage(rereading);
  const value = useMemo(() => allFields({ characterIds: settings.characterIds, voices }), [settings.characterIds, voices]);
  const saved = useMemo(() => allFields({ characterIds: savedSettings.characterIds, voices: savedVoices }), [savedSettings.characterIds, savedVoices]);
  const names = useFieldNames();
  const form = useSettingForm({ value, saved, setValue: setIdentifiers, names });
  ask.current = () => {
    const changes = form.changes();
    // Copying again voices already saved only touches this environment.
    if (getActiveEnvironment() === "prod" || changes.length === 0) return true;
    return confirm({
      title: "Enregistrer pour tous les environnements, production comprise ?",
      text: `La production change aussitôt. ${changes.length > 1 ? `${changes.length} identifiants` : "1 identifiant"} : ${changes.map(({ label, before, after }) => `${label} (${before} → ${after})`).join(" ; ")}.`,
      action: "Enregistrer partout",
    });
  };

  if (!ready) {
    return (
      <div className="adm2-stack" data-testid="identifiers-page">
        {error ? (
          <div className="adm2-notice adm2-notice-bad" role="alert">
            <p><strong>Identifiants non lus.</strong> {error}</p>
            <button type="button" className="adm2-button" onClick={reload}>Réessayer</button>
          </div>
        ) : <p className="adm2-help" role="status">Chargement…</p>}
      </div>
    );
  }
  return (
    <div className="adm2-stack" data-testid="identifiers-page">
      {dialog}
      <ChangesInBar form={form} />
      {error ? <p className="adm2-notice adm2-notice-bad" role="alert"><strong>{error.includes("la relecture a échoué") ? "Enregistrement à vérifier." : "Tout n’est pas enregistré."}</strong> {error}</p> : null}
      {unread ? (
        <div className="adm2-notice" role="alert">
          <p><strong>Tout est enregistré, mais la page n’a pas pu être relue.</strong> {unread}</p>
          <button type="button" className="adm2-button" onClick={() => (dirty ? confirmLeave(reload) : reload())}>Relire</button>
        </div>
      ) : null}
      <div className="adm2-notice">
        <p className="adm2-line">
          <span className="adm2-tag adm2-tag-shared">Partagé avec la production</span>
          <Link className="adm2-button" to={adminTabPath("character-runtime")}>Choisir le service</Link>
        </p>
        <p>
          <strong>Chaque identifiant vaut partout, production comprise</strong>, même saisi depuis une sandbox. Il ne se règle nulle part ailleurs.
          Chaque environnement choisit seulement quel service il utilise.
        </p>
      </div>
      {profilesError ? <p className="adm2-notice adm2-notice-bad" role="alert"><strong>Services de voix non lus.</strong> {profilesError}. L’état des voix est inconnu.</p> : null}
      <div className="adm2-stats">
        {VOICE_CHARACTERS.map(({ key, label }) => <CharacterState key={key} character={key} name={label} identifiers={identifiers} />)}
      </div>
      <Table title="Vidéo, par service" lines={VIDEO_LINES} form={form} />
      <Table title="Voix, par service" lines={VOICE_LINES} form={form} />
      <div>
        <Fold title="Entraîner un nouveau visage vidéo (Tavus)" note="téléverser une vidéo, lancer, attribuer">
          <IdentifiersFaceTrainer characterIds={settings.characterIds} confirm={confirm} onAssign={assignFace} />
        </Fold>
      </div>
    </div>
  );
}

/** What the character lacks for the services this environment chose. */
function CharacterState({ character, name, identifiers: { settings, voices, profiles, profilesError } }: { character: string; name: string; identifiers: Identifiers }) {
  const provider = settings.characterLinks[character]?.provider;
  const engine = profiles.find((profile) => profile.character_key === character)?.tts_provider;
  const engineName = engine ? PROVIDER_LABELS[engine as keyof typeof PROVIDER_LABELS] ?? engine : null;
  const status = characterIdentifierStatus({ character, videoProvider: provider, characterIds: settings.characterIds, ttsProvider: engine, voices });
  const missing = [
    ...(status.video.ok ? [] : [status.video.hint]),
    ...(status.voice.ok || profilesError ? [] : [engineName ? `Voix ${engineName} : identifiant vide` : "Choisir le service de voix"]),
  ];
  const [state, tone] = missing.length > 0 ? ["Manque", "watch"] : profilesError ? ["Non lu", "watch"] : ["Complet", "ok"];
  return (
    <section className="adm2-stat" aria-label={name} data-testid={`identifiers-${character}`}>
      <p className="adm2-item-name"><strong>{name}</strong><span className={`adm2-tag adm2-tag-${tone}`}>{state}</span></p>
      {missing.length > 0 ? <ul className="adm2-lines">{missing.map((text) => <li key={text}>{text}</li>)}</ul> : null}
      <p className="adm2-help">
        Cet environnement : vidéo {provider === "none" ? "désactivée" : provider ? VIDEO_SERVICE_LABELS[provider] : "non choisie"}, voix {profilesError ? "non lue" : engineName ?? "non choisie"}.
      </p>
    </section>
  );
}

function Table({ title, lines, form }: { title: string; lines: Line[]; form: SettingForm }) {
  return (
    <section className="adm2-card" aria-label={title}>
      <div className="adm2-card-head"><h2>{title}</h2></div>
      <div className="adm2-table-scroll">
        <table className="adm2-table adm2-grid-fields">
          <thead><tr><th scope="col">Service</th>{VOICE_CHARACTERS.map(({ key, label }) => <th key={key} scope="col">{label}</th>)}</tr></thead>
          <tbody>
            {lines.map(({ id, path, error }) => {
              const fact = settingFact(id);
              return (
                <tr key={id}>
                  <th scope="row">
                    <span className="adm2-with-tip">{fact.label}<HelpTip subject={fact.label}>{fact.help}{fact.old ? <> Ancien nom : « {fact.old} ».</> : null}</HelpTip></span>
                  </th>
                  {VOICE_CHARACTERS.map(({ key, label }) => {
                    const problem = error(String(form.get(path(key)) ?? ""));
                    return (
                      <td key={key} className={form.changed(path(key)) ? "adm2-cell-changed" : undefined}>
                        <SettingField form={form} id={id} path={path(key)} of={label} bare options={fact.type === "select" ? PERSONAS : undefined}>
                          {({ value, onChange, ...field }) => (fact.type === "select"
                            ? <SelectInput {...field} value={value} options={PERSONAS} onChange={onChange} />
                            : <input {...field} className="adm2-input" type="text" spellCheck={false} autoComplete="off" placeholder="Vide" title={String(value ?? "") || undefined}
                                aria-invalid={problem ? true : undefined} value={String(value ?? "")} onChange={(event) => onChange(event.target.value)} />)}
                        </SettingField>
                        {problem ? <p className="adm2-error" role="alert">{problem}</p> : null}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
