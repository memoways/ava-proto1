import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { audioSummary } from "@/components/admin/characters/runtime/characterProfile";
import type { Confirm } from "@/components/admin/unsaved/draftOptions";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { FactRow, SettingField } from "@/components/adminV2/SettingField";
import { SHEET_COMPRESSION_LABELS } from "@/agents/sheetCompression";
import { adminTabPath } from "@/services/adminNavigation";
import { ActiveField, CharacterFace, GreetingField, PlayedVoice, StatusTags, VoiceNotice, VoiceServiceField, type CharacterProps } from "./RuntimeFields";
import { RuntimeReceived } from "./RuntimeReceived";
import { RuntimeState } from "./RuntimeState";
import { RuntimeTemper } from "./RuntimeTemper";
import { checkDetail, checkName, CONTENT_CHECKS, ofName, ROUGHNESS, SHEET_LEVELS } from "./RuntimeText";
import { RuntimeVideo } from "./RuntimeVideo";

type SheetProps = CharacterProps & { confirm: Confirm; focus: boolean };

/** Every setting of one character. */
export function RuntimeSheet({ focus, confirm, ...props }: SheetProps) {
  const { name, entry: { profile }, runtime } = props;
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (focus) heading.current?.focus(); }, [focus]);
  const uploading = runtime.uploadingPortrait === profile.id;
  return (
    <div className="adm2-stack adm2-runtime">
      <section className="adm2-card" aria-label={`Profil ${ofName(name)}`}>
        <div className="adm2-who">
          <CharacterFace name={name} url={profile.portrait_url} />
          <div>
            <h2 ref={heading} tabIndex={-1}>{name}</h2>
            <StatusTags {...props} />
          </div>
          <span className="adm2-actions adm2-push">
            <button type="button" className="adm2-button" disabled={runtime.saving || uploading} onClick={() => void runtime.saveProfile(profile)}>
              {uploading ? "Téléversement…" : runtime.saving ? "Enregistrement…" : "Enregistrer le profil"}
            </button>
            <HelpTip subject="Enregistrer le profil">Possible même sans changement : reprend aussi la voix de la page Identifiants et refait les contrôles.</HelpTip>
          </span>
        </div>
        <ActiveField {...props} />
      </section>
      <div className="adm2-cards">
        <div className="adm2-stack">
          <Checks {...props} />
          <Voice {...props} />
          <SentSheet {...props} />
        </div>
        <div className="adm2-stack">
          <Welcome {...props} />
          <RuntimeTemper {...props} />
          <RuntimeVideo {...props} />
        </div>
      </div>
      <RuntimeState {...props} confirm={confirm} />
      <RuntimeReceived {...props} />
    </div>
  );
}

function Checks({ name, entry: { profile, view }, form, unread }: CharacterProps) {
  const key = profile.character_key;
  const unknown = (label: string) => (CONTENT_CHECKS.includes(label) ? unread.content : unread.settings && ["Avatar vidéo", "Voix du fournisseur"].includes(label));
  const done = view.checks.filter(({ label, ok }) => ok && !unknown(label)).length;
  return (
    <section className="adm2-card" aria-label="Prêt à être appelé">
      <div className="adm2-card-head"><h2>Prêt à être appelé</h2><span className="adm2-help adm2-push">{done} sur {view.checks.length}</span></div>
      <ul className="adm2-ready">
        {view.checks.map(({ label, ok, hint }) => (
          <li key={label} className={ok && !unknown(label) ? "adm2-ready-ok" : undefined}>
            <span aria-hidden>{unknown(label) ? "?" : ok ? "✓" : "○"}</span>
            <strong>{checkName(label)}<span className="adm2-only-read">{unknown(label) ? " : non lu" : ok ? " : prêt" : " : manque"}</span></strong>
            <span className="adm2-help">{unknown(label) ? "Non lu" : checkDetail({ label, ok, hint }, view.auto, profile.tts_provider)}</span>
          </li>
        ))}
      </ul>
      <SettingField form={form} id="personnages-tests-valides" path={[key, "qualitative_tests_validated"]} of={name} />
      <SettingField form={form} id="personnages-isolation-validee" path={[key, "knowledge_isolation_validated"]} of={name} />
    </section>
  );
}

function Welcome(props: CharacterProps) {
  const { name, entry: { profile, view }, form, runtime } = props;
  const uploading = runtime.uploadingPortrait === profile.id;
  return (
    <section className="adm2-card" aria-label="Accueil et portrait">
      <div className="adm2-card-head"><h2>Accueil et portrait</h2></div>
      <GreetingField {...props} />
      {view.greetings.length > 1 ? (
        <div>
          <p className="adm2-with-tip">
            <strong>Accueils validés pour cet environnement</strong>
            <HelpTip subject="Accueils validés">Un seul choix par appel, sans répétition immédiate. Modifier la phrase d’accueil remplace cette liste par votre texte.</HelpTip>
          </p>
          <ul className="adm2-notes">{view.greetings.map((line) => <li key={line}>{line}</li>)}</ul>
        </div>
      ) : null}
      <SettingField form={form} id="personnages-portrait" path={[profile.character_key, "portrait_url"]} of={name} show={(url) => (url ? "image choisie" : "aucune image")}>
        {({ value: _url, onChange: _onChange, ...field }) => (
          <span className="adm2-actions">
            <CharacterFace name={name} url={profile.portrait_url} />
            <span className="adm2-button adm2-file">
              {uploading ? "Téléversement…" : "Choisir une image"}
              <input {...field} type="file" accept="image/*" className="adm2-file-input" disabled={field.disabled || uploading} onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) void runtime.uploadPortrait(profile, file);
              }} />
            </span>
          </span>
        )}
      </SettingField>
    </section>
  );
}

function Voice(props: CharacterProps) {
  const { name, entry: { profile, view }, form } = props;
  return (
    <section className="adm2-card" aria-label="Voix">
      <div className="adm2-card-head"><h2>Voix</h2><span className="adm2-help adm2-push">{audioSummary(profile, view.catalogued ?? profile.tts_voice_id)}</span></div>
      <VoiceServiceField {...props} />
      <FactRow id="personnages-voix-id">
        {() => <span>{props.unread.settings ? "Non lue" : view.catalogued ?? (profile.tts_provider ? "Aucune voix pour ce service" : "Choisir un service")}</span>}
      </FactRow>
      <VoiceNotice {...props} />
      <p className="adm2-help">Commune à tous les environnements. <Link className="adm2-link" to={adminTabPath("character-ids")}>Changer dans Identifiants</Link></p>
      <SettingField form={form} id="personnages-rugosite" path={[profile.character_key, "rugosite"]} of={name} options={ROUGHNESS} />
      <p><strong>Ce qui sera joué</strong></p>
      <PlayedVoice {...props} />
    </section>
  );
}

function SentSheet({ name, entry: { profile, view }, form }: CharacterProps) {
  return (
    <section className="adm2-card" aria-label="Fiche envoyée">
      <div className="adm2-card-head">
        <h2>Fiche envoyée</h2>
        <HelpTip subject="Fiche envoyée">Enregistré pour cet environnement seulement, sans nouvelle version du Game Master. « Ce que reçoit {name} » montre ce niveau.</HelpTip>
      </div>
      <SettingField form={form} id="personnages-fiche-envoyee" path={[profile.character_key, "sheet"]} of={name} options={SHEET_LEVELS} />
      <p className="adm2-help">{SHEET_COMPRESSION_LABELS[view.level].description}</p>
    </section>
  );
}
