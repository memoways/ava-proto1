import { useState } from "react";
import { Link } from "react-router-dom";
import { useStreamingAvatarSettings } from "@/components/admin/avatars/useStreamingAvatarSettings";
import { videoIdsStatus } from "@/components/admin/characters/runtime/characterVideo";
import { useVoiceProfiles, type VoiceProfiles } from "@/components/admin/EffectiveVoiceSummary";
import { ChangesInBar } from "@/components/adminV2/ChangesInBar";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { Fold, LevelPicker } from "@/components/adminV2/Levels";
import { Segments } from "@/components/adminV2/Segments";
import { SettingField } from "@/components/adminV2/SettingField";
import { SettingCard } from "@/components/adminV2/SettingRow";
import { useFieldNames, useSettingForm, type SettingForm } from "@/components/adminV2/settingForm";
import { useConfirm } from "@/components/adminV2/useConfirm";
import { useLevelView } from "@/components/adminV2/useLevelView";
import { adminTabPath } from "@/services/adminNavigation";
import { displayNameForCharacter } from "@/services/characterRegistry";
import { closedInGame } from "@/components/admin/characters/runtime/useCharacterActivation";
import { PREPARED_CHARACTERS, type SettingCharacter } from "@/services/characterSettings";
import { VOICE_CHARACTERS } from "@/services/deviceServices";
import { AVATAR_LABELS } from "@/services/effectiveVoice";
import { getOutputSettings, type StreamingAvatarProviderId, type StreamingAvatarSettings } from "@/services/streamingAvatar";
import { AnamCheck, TavusCheck } from "./AvatarCheck";
import { FieldGroups, FieldLines, VoiceEngineCard } from "./AvatarFieldList";
import { AnamEmotions, PlayedVoices, TavusCharacters } from "./AvatarTables";
import { AvatarTestCard } from "./AvatarTestCard";
import { fieldsOf, GENERAL_FIELDS, missingIds, PROVIDER_FIELDS, routesOf, visibleCount, type AvatarField } from "./avatarFields";
import { avatarGuards } from "./avatarGuards";

type Avatars = ReturnType<typeof useStreamingAvatarSettings>;
const PROVIDERS = ["tavus", "anam", "heygen", "lemonslice", "nuance"] as const satisfies readonly StreamingAvatarProviderId[];
const OPTIONS = PROVIDERS.map((value) => ({ value, label: AVATAR_LABELS[value] }));

/** « Avatars vidéo »: which service is used and by whom, then the settings of one service at a time. Same logic as the current panel. */
export default function AvatarsPage() {
  const { confirm, dialog } = useConfirm();
  const names = useFieldNames();
  const [guards] = useState(() => avatarGuards(names, confirm));
  const avatars = useStreamingAvatarSettings(guards);
  const { settings, saved, setSettings, dirty, loading, error, reload } = avatars;
  const { profiles, ready, error: voicesUnread } = useVoiceProfiles({ fresh: true, everyone: true });
  const form = useSettingForm({ value: settings, saved, setValue: setSettings, names });
  const [view, setView] = useLevelView();
  const [viewed, setViewed] = useState<StreamingAvatarProviderId | null>(null);

  if (loading || error) {
    return (
      <div className="adm2-stack" data-testid="avatars-page">
        {error && !loading ? (
          <div className="adm2-notice adm2-notice-bad" role="alert">
            <p><strong>Réglages vidéo non lus.</strong> {error} Rien n’est affiché, pour ne pas enregistrer de fausses valeurs.</p>
            <button type="button" className="adm2-button" onClick={reload}>Réessayer</button>
          </div>
        ) : <p className="adm2-help" role="status">Chargement…</p>}
      </div>
    );
  }
  const provider = viewed ?? settings.activeProvider;
  const users = (service: StreamingAvatarProviderId) => (ready && voicesUnread === null ? VOICE_CHARACTERS : []).flatMap((character) => routesOf(saved, character, profiles[character])
    .filter((route) => route.service === service)
    .map(({ devices }) => `${displayNameForCharacter(character)}${devices ? ` (${devices})` : ""}`));
  return (
    <div className="adm2-stack adm2-avatars" data-testid="avatars-page">
      {dialog}
      <ChangesInBar form={form} />
      <div><LevelPicker value={view} onChange={setView} /></div>
      <State saved={saved} profiles={profiles} ready={ready} unread={voicesUnread !== null} />
      <Services avatars={avatars} form={form} users={users} onChosen={setViewed} />
      <div className="adm2-split">
        <PlayedVoices settings={settings} profiles={profiles} ready={ready} />
        <AvatarTestCard settings={settings} saved={saved} dirty={dirty} confirm={confirm} />
      </div>
      <div className="adm2-line adm2-avatars-viewed">
        <span className="adm2-item-name">
          <strong>Réglages de</strong>
          <Segments<StreamingAvatarProviderId> label="Réglages du service" value={provider} onChange={setViewed}
            options={OPTIONS.map(({ value, label }) => ({ value, label: form.count([value]) > 0 ? `${label} · ${form.count([value])} modifié${form.count([value]) > 1 ? "s" : ""}` : label }))} />
          <HelpTip subject={AVATAR_LABELS[provider]}>{PROVIDER_FIELDS[provider].help}</HelpTip>
        </span>
        {!ready ? <span className="adm2-tag">…</span> : voicesUnread !== null ? <span className="adm2-tag adm2-tag-watch">Utilisation non lue</span> : users(provider).length > 0
          ? <span className="adm2-tag adm2-tag-ok">Utilisé par {users(provider).join(" et ")}</span>
          : <span className="adm2-tag">Utilisé par aucun personnage ouvert dans le jeu</span>}
      </div>
      <Provider key={provider} provider={provider} settings={settings} form={form} view={view} confirm={confirm} />
      <Fold title="Connexion et repli" count={GENERAL_FIELDS.length} changed={form.count(...GENERAL_FIELDS.map(({ path }) => path))} open={view === "tout"}>
        <SettingCard title="Connexion et repli" help="Pour tous les services. Ces délais sont fixés au début de chaque appel."><FieldLines form={form} settings={settings} fields={GENERAL_FIELDS} /></SettingCard>
      </Fold>
    </div>
  );
}

/** What the next call does, from what is saved. */
function State({ saved, profiles, ready, unread }: { saved: StreamingAvatarSettings; profiles: VoiceProfiles; ready: boolean; unread: boolean }) {
  const describe = (character: SettingCharacter) => {
    const name = displayNameForCharacter(character);
    const profile = profiles[character];
    if (!profile) return `${name} : fiche non lue`;
    const routes = routesOf(saved, character, profile);
    if (routes.length === 0) return `${name} en voix seule`;
    const link = saved.characterLinks[character];
    const ids = link && link.provider !== "none" ? videoIdsStatus(saved, character, link) : null;
    return `${name} ${routes.map(({ service, devices }) => `en ${AVATAR_LABELS[service]}${devices ? ` sur ${devices}` : ""}`).join(" et ")}${ids && !ids.ok ? ` (${ids.hint})` : ""}`;
  };
  const next = [...VOICE_CHARACTERS, ...PREPARED_CHARACTERS.filter((key) => !closedInGame(key))].map(describe);
  const closed = PREPARED_CHARACTERS.filter(closedInGame);
  const off = ready && !unread && getOutputSettings().mode !== "streaming_avatar";
  return (
    <section className="adm2-card adm2-avatars-state" aria-label="Au prochain appel">
      <p>
          Ava écrit le texte, le service vidéo lui donne un visage. {off
            ? <><strong>La vidéo est coupée pour tous.</strong> Une fois rallumée : {next.join(", ")}.</>
            : <>Au prochain appel, si l’appareil a la vidéo : <strong>{ready ? next.join(", ") : "…"}</strong>.</>}{" "}
        <HelpTip subject="Où régler la vidéo">
          Ici : le service général, ses réglages et les délais, propres à chaque environnement. Les identifiants de chaque personnage se saisissent une seule fois dans Personnages, pour toutes les sandbox et la production. Les identifiants généraux de cette page sont eux aussi partagés avec la production.
        </HelpTip>
      </p>
      {closed.length ? <p className="adm2-help">Pas encore ouvert dans le jeu. Prévu : {ready ? closed.map(describe).join(", ") : "…"}.</p> : null}
      <p className="adm2-actions">
        <Link className="adm2-button" to={adminTabPath("devices")}>Vidéo par appareil</Link>
        <Link className="adm2-button" to={adminTabPath("character-runtime")}>Service de chaque personnage</Link>
        <Link className="adm2-button" to={adminTabPath("character-ids")}>Identifiants des personnages</Link>
      </p>
    </section>
  );
}

function Services({ avatars: { settings, status, statusRead, reloadStatus }, form, users, onChosen }: {
  avatars: Avatars; form: SettingForm; users: (service: StreamingAvatarProviderId) => string[]; onChosen: (service: StreamingAvatarProviderId | null) => void;
}) {
  const secret = (provider: StreamingAvatarProviderId) => {
    if (!statusRead) return <span className="adm2-tag">…</span>;
    const known = status?.[provider];
    if (known === undefined) return <span className="adm2-tag adm2-tag-watch">Statut inconnu</span>;
    return <span className={`adm2-tag adm2-tag-${known ? "ok" : "bad"}`}>{known ? "Secret configuré" : "Secret absent"}</span>;
  };
  return (
    <section className="adm2-card" aria-label="Service vidéo utilisé">
      <div className="adm2-card-head">
        <h2>Service vidéo utilisé</h2>
        <HelpTip subject="Service vidéo utilisé">Le service général. Un personnage qui a son propre service dans Personnages garde le sien, puis un appareil qui a le sien dans Appareils. « Secret configuré » : la clé du service est présente sur le serveur ; elle n’est pas essayée.</HelpTip>
        {form.changed(["activeProvider"]) ? <span className="adm2-tag adm2-tag-watch">Pas encore enregistré</span> : null}
      </div>
      <SettingField form={form} id="avatars-streaming-avatar-general-service-actif" path={["activeProvider"]} options={OPTIONS} bare>
        {({ value, onChange, ...field }) => (
          <div className="adm2-avatars-services" role="radiogroup" aria-label={field["aria-label"]}>
            {PROVIDERS.map((provider) => (
              <label key={provider} className={`adm2-block${value === provider ? " adm2-block-on" : ""}`}>
                <span className="adm2-item-name">
                  <input type="radio" name="avatars-service" value={provider} checked={value === provider} onChange={() => { onChange(provider); onChosen(null); }} />
                  <b>{AVATAR_LABELS[provider]}</b>
                </span>
                <small>{PROVIDER_FIELDS[provider].about}</small>
                <span className="adm2-item-name">
                  {secret(provider)}
                  {users(provider).map((name) => <span key={name} className="adm2-tag">{name}</span>)}
                </span>
              </label>
            ))}
          </div>
        )}
      </SettingField>
      {statusRead && !status ? <p className="adm2-line"><span className="adm2-help">Présence des secrets non lue.</span><button type="button" className="adm2-button" onClick={reloadStatus}>Réessayer</button></p> : null}
      {statusRead && status?.[settings.activeProvider] === false ? <p className="adm2-notice" role="status">Sans secret, {AVATAR_LABELS[settings.activeProvider]} ne peut pas ouvrir de vidéo : le joueur entend la voix seule.</p> : null}
    </section>
  );
}

function Provider({ provider, settings, form, view, confirm }: {
  provider: StreamingAvatarProviderId; settings: StreamingAvatarSettings; form: SettingForm; view: string; confirm: ReturnType<typeof useConfirm>["confirm"];
}) {
  const { essential, fine, voice, test = [], expert = [] } = PROVIDER_FIELDS[provider];
  const name = AVATAR_LABELS[provider];
  const common = { form, settings };
  const missing = missingIds(provider, settings);
  const cues = provider === "anam" && settings.anam.emotionCueMode === "evolving";
  const changed = (fields: readonly AvatarField[]) => form.count(...fields.map(({ path }) => path));
  const engineFields = voice ? Object.values(voice.engines).flatMap(({ fields }) => fields) : [];
  const fineCount = visibleCount(fieldsOf(fine), settings) + (voice ? 1 + engineFields.length : 0) + (cues ? 1 : 0);
  return (
    <>
      <SettingCard title={`Essentiel : ${name}`} help={`Un personnage qui a ses propres identifiants dans Personnages garde les siens ; ceux-ci servent aux autres et à l’essai.`}>
        {missing.length > 0 ? <p className="adm2-item-name"><span className="adm2-tag adm2-tag-watch">Manque</span> {missing.join(", ")}</p> : null}
        <FieldLines {...common} fields={essential} />
      </SettingCard>
      <div>
        {provider === "tavus" ? (
          <Fold title="Par personnage" note="lecture seule" open={view !== "essentiel"}><TavusCharacters settings={settings} /></Fold>
        ) : null}
        <Fold title="Réglages fins" count={fineCount} open={view !== "essentiel"}
          changed={changed(fieldsOf(fine)) + (voice ? form.count([provider, voice.block]) : 0) + (provider === "anam" ? form.count(["anam", "emotionCues"]) : 0)}>
          <div className="adm2-stack">
            <div className="adm2-cards">
              <FieldGroups {...common} groups={fine} />
              {voice ? <VoiceEngineCard {...common} voice={voice} provider={name} /> : null}
            </div>
            {cues ? <AnamEmotions {...common} confirm={confirm} /> : null}
          </div>
        </Fold>
        {test.length > 0 ? (
          <Fold title="Réglages de test (temporaires)" count={test.length} changed={changed(test)} open={view === "tout"}>
            <SettingCard title="Réglages de test"><FieldLines {...common} fields={test} /></SettingCard>
          </Fold>
        ) : null}
        {expert.length > 0 ? (
          <Fold title="Avancé" count={visibleCount(fieldsOf(expert), settings)} changed={changed(fieldsOf(expert))} open={view === "tout"}>
            <div className="adm2-cards">
              <FieldGroups {...common} groups={expert} />
              {provider === "tavus" ? <TavusCheck value={settings.tavus} /> : null}
              {provider === "anam" ? <AnamCheck value={settings.anam} /> : null}
            </div>
          </Fold>
        ) : null}
      </div>
    </>
  );
}
