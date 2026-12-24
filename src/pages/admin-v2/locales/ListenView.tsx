import { useEffect, useState, type ReactNode } from "react";
import { useVoiceProfiles } from "@/components/admin/EffectiveVoiceSummary";
import { SYNC_ROW_LIMIT, signedMs, syncLocaleName, useAvatarSync } from "@/components/admin/locales/useAvatarSync";
import { formatPronunciations, parsePronunciations, type useLocaleServices } from "@/components/admin/locales/useLocaleServices";
import { CharacterName, plannedVoice } from "@/components/adminV2/CharacterName";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { Fold } from "@/components/adminV2/Levels";
import { Segments } from "@/components/adminV2/Segments";
import { SettingField } from "@/components/adminV2/SettingField";
import type { SettingId } from "@/components/adminV2/facts";
import { showValue, type SettingForm } from "@/components/adminV2/settingForm";
import { displayNameForCharacter } from "@/services/characterRegistry";
import { SETTING_CHARACTERS } from "@/services/characterSettings";
import { DEVICE_CLASSES, DEVICE_CLASS_LABELS, type DeviceClass } from "@/services/deviceClass";
import { TTS_PROVIDER_LABELS } from "@/services/deviceServices";
import { AVATAR_LABELS } from "@/services/effectiveVoice";
import { describeCurrentEffectiveVoice } from "@/services/effectiveVoiceCurrent";
import {
  AVATAR_SYNC_TOLERANCE_MS, DEFAULT_LOCALE, LOCALE_ADMIN_NAMES, LOCALE_AVATAR_VOICE_PROVIDERS, LOCALE_TTS_ENGINES, LOCALES,
  type Locale, type Pronunciation,
} from "@/services/locale";
import { listeningEffect, modifiedServiceCounts } from "@/services/localeServicesSummary";
import { STT_LOCALE_SUPPORT } from "@/services/stt/localeRequest";
import { STT_PROVIDER_LIST } from "@/services/stt/registry";
import { ofName } from "../characters/RuntimeText";
import { SELECTABLE_STREAMING_AVATAR_PROVIDERS } from "../../../../supabase/functions/_shared/streamingAvatarRequest";

const ENGINES = LOCALE_TTS_ENGINES.map((value) => ({ value, label: TTS_PROVIDER_LABELS[value] }));
const LANGUAGES = LOCALES.map((value) => ({ value, label: LOCALE_ADMIN_NAMES[value] }));

interface Props {
  services: ReturnType<typeof useLocaleServices>;
  form: SettingForm;
  locale: Locale;
  setLocale: (locale: Locale) => void;
}

export function ListenView({ services: { value, loading }, form, locale, setLocale }: Props) {
  const entry = value[locale];
  const counts = modifiedServiceCounts(entry, SETTING_CHARACTERS);
  const listening = listeningEffect(locale, entry.stt.languageCode);
  const name = LOCALE_ADMIN_NAMES[locale];
  const unsaved = (...blocks: string[][]) => form.count(...blocks.map((block) => [locale, ...block]));
  const field = (id: SettingId, path: string[], props: Partial<Parameters<typeof SettingField>[0]> = {}) => <SettingField key={`${locale}-${path.join("-")}`} form={form} id={id} within={name} path={[locale, ...path]} {...props} />;
  const set = (count: number) => (count > 0 ? ` · ${count} ${count > 1 ? "réglés" : "réglé"}` : "");
  return (
    <div className="adm2-stack" data-testid="locale-services">
      <div className="adm2-with-tip">
        <Segments label="Langue réglée" options={LANGUAGES} value={locale} onChange={setLocale} />
      </div>
      <p className={`adm2-notice${listening.kind === "detection" || listening.kind === "ignored" ? "" : " adm2-notice-plain"}`} data-testid="locale-listening-effect">
        <strong>{listening.text}</strong> En général, rien à changer : chaque langue écoute et parle sa propre langue.
      </p>
      <p className="adm2-help adm2-with-tip">
        Un champ vide prend le réglage de l’appareil, sinon le réglage général.
        <HelpTip subject="Écoute et voix par langue">À toucher seulement pour essayer un autre service ou corriger un mot mal compris ou mal prononcé. Le réglage de l’appareil est dans la page Appareils, le réglage général dans Voix & écoute. Les réglages valent pour la langue choisie, dans cet environnement.</HelpTip>
      </p>
      {loading ? <p className="adm2-help" role="status">Chargement…</p> : (
        <div>
          <Fold title="Écoute" note="ce que le jeu comprend quand le joueur parle" changed={unsaved(["stt", "languageCode"])} open>
            <section className="adm2-card" aria-label="Écoute">{field("langues-ecoute-langue", ["stt", "languageCode"], { placeholder: "Vide : la langue de la partie" })}</section>
          </Fold>
          <Fold title="Réglages fins de l’écoute" note={`service, modèle et noms propres${set(counts.listening)}`} changed={unsaved(["stt", "provider"], ["stt", "model"], ["stt", "dictionary"])}>
            <section className="adm2-card" aria-label="Réglages fins de l’écoute">
              {field("langues-ecoute-service", ["stt", "provider"], {
                more: "Un service qui ne comprend pas la langue laisse la place à Deepgram.",
                options: [{ value: null, label: "Le réglage général" }, ...STT_PROVIDER_LIST.map((provider) => {
                  const known = STT_LOCALE_SUPPORT[provider.id].includes(locale);
                  return { value: provider.id, label: `${provider.label}${known ? "" : " (ne comprend pas cette langue)"}`, disabled: !known };
                })],
              })}
              {field("langues-ecoute-modele", ["stt", "model"], { placeholder: "Vide : le réglage général", blocked: entry.stt.provider ? undefined : "Choisissez d’abord un service." })}
              {field("langues-ecoute-noms", ["stt", "dictionary"], { rows: 3 })}
            </section>
          </Fold>
          <Fold title="Voix du personnage" note={`voix en ${name.toLowerCase()}, prononciations${set(counts.voice)}`} changed={unsaved(["tts"], ["characters"])}>
            <div className="adm2-stack">
              <section className="adm2-card" aria-label="Langue et prononciations">
                {field("langues-voix-langue", ["tts", "languageCode"], { placeholder: "Vide : la langue de la partie" })}
                {field("langues-voix-prononciations", ["tts", "pronunciations"], {
                  stacked: true, show: (list) => formatPronunciations((list as Pronunciation[]) ?? []) || "vide",
                  children: ({ value: list, onChange, ...props }) => <Pronunciations {...props} list={list as Pronunciation[]} onChange={onChange} />,
                })}
              </section>
              <VoiceTable title="Moteur et voix de chaque personnage" note={locale === DEFAULT_LOCALE ? "Voix vide : la voix du personnage." : "Voix vide : la voix française du personnage, qui lit la langue si elle est multilingue."}
                heads={["Moteur", ...ENGINES.map(({ label }) => `Voix ${label}`)]}
                rows={SETTING_CHARACTERS.map((character) => ({
                  character,
                  cells: [
                    { path: ["characters", character, "engine"], node: field("langues-voix-moteur", ["characters", character, "engine"], { bare: true, of: `${displayNameForCharacter(character)}, ${name}`, options: [{ value: null, label: "Celui de l’appareil ou du personnage" }, ...ENGINES] }) },
                    ...ENGINES.map(({ value: engine, label }) => ({ path: ["characters", character, "voices", engine], node: <VoiceField form={form} id="langues-voix-identifiant" path={[locale, "characters", character, "voices", engine]} of={`${label} ${ofName(displayNameForCharacter(character))}, ${name}`} /> })),
                  ],
                }))} changed={(path) => form.changed([locale, ...path])} />
            </div>
          </Fold>
          <Fold title="Avatar" note={`le visage vidéo dans cette langue${set(counts.avatar)}`} changed={unsaved(["avatar"])}>
            <div className="adm2-stack">
              <section className="adm2-card" aria-label="Service vidéo de la langue">
                {field("langues-avatar-service", ["avatar", "provider"], {
                  options: [{ value: null, label: "Celui de l’appareil ou le réglage général" }, ...SELECTABLE_STREAMING_AVATAR_PROVIDERS.map((provider) => ({ value: provider, label: AVATAR_LABELS[provider] }))],
                  more: locale === DEFAULT_LOCALE ? "En français, chaque service garde sa propre langue." : `HeyGen, Anam et Tavus reçoivent la langue « ${locale} ». Sans voix de la langue, HeyGen et Anam font lire le texte par la voix du personnage ; Tavus et Nuance parlent avec leur propre voix.`,
                })}
              </section>
              <VoiceTable title="Voix du visage vidéo" note="Voix vide : la voix du personnage." heads={LOCALE_AVATAR_VOICE_PROVIDERS.map((provider) => `Voix ${AVATAR_LABELS[provider]}`)}
                rows={SETTING_CHARACTERS.map((character) => ({
                  character,
                  cells: LOCALE_AVATAR_VOICE_PROVIDERS.map((provider) => ({
                    path: ["avatar", "voices", character, provider],
                    node: <VoiceField form={form} id="langues-avatar-voix" path={[locale, "avatar", "voices", character, provider]} of={`${AVATAR_LABELS[provider]} ${ofName(displayNameForCharacter(character))}, ${name}`} />,
                  })),
                }))} changed={(path) => form.changed([locale, ...path])} />
            </div>
          </Fold>
          <Fold title="Par appareil" note={`moteur de voix, et ce qui est joué${set(counts.devices)}`} changed={unsaved(["devices"])}>
            <div className="adm2-stack">
              <VoiceTable title="Moteur de voix de chaque appareil" heads={DEVICE_CLASSES.map((device) => DEVICE_CLASS_LABELS[device])}
                rows={SETTING_CHARACTERS.map((character) => ({
                  character,
                  cells: DEVICE_CLASSES.map((device) => ({
                    path: ["devices", device, character],
                    node: field("langues-appareil-moteur", ["devices", device, character], { bare: true, of: `${displayNameForCharacter(character)}, ${DEVICE_CLASS_LABELS[device]}, ${name}`, options: [{ value: null, label: "Moteur de la langue" }, ...ENGINES] }),
                  })),
                }))} changed={(path) => form.changed([locale, ...path])} />
              <PlayedInLocale value={value} locale={locale} />
            </div>
          </Fold>
          <Fold title="Synchro des lèvres de l’avatar Anam" note="mesures, lecture seule"><LipSync /></Fold>
        </div>
      )}
    </div>
  );
}

function VoiceTable({ title, note, heads, rows, changed }: {
  title: string; note?: string; heads: string[]; changed: (path: string[]) => boolean;
  rows: Array<{ character: string; cells: Array<{ path: string[]; node: ReactNode }> }>;
}) {
  return (
    <section className="adm2-card" aria-label={title}>
      <div className="adm2-card-head"><h2>{title}</h2></div>
      <div className="adm2-table-scroll">
        <table className="adm2-table">
          <thead><tr><th scope="col">Personnage</th>{heads.map((head) => <th key={head} scope="col">{head}</th>)}</tr></thead>
          <tbody>{rows.map((row) => (
            <tr key={row.character}><th scope="row"><CharacterName id={row.character} /></th>{row.cells.map((cell) => <td key={cell.path.join("-")} className={changed(cell.path) ? "adm2-cell-changed" : undefined}>{cell.node}</td>)}</tr>
          ))}</tbody>
        </table>
      </div>
      {note ? <p className="adm2-help">{note}</p> : null}
    </section>
  );
}

/** An emptied voice is removed: the voice of the character is played again. */
function VoiceField({ form, id, path, of }: { form: SettingForm; id: SettingId; path: string[]; of: string }) {
  return (
    <SettingField form={form} id={id} path={path} of={of} bare show={showValue}>
      {({ value, onChange, ...props }) => (
        <input {...props} className="adm2-input" type="text" placeholder="Vide" value={String(value ?? "")} onChange={(event) => onChange(event.target.value.trim() || undefined)} />
      )}
    </SettingField>
  );
}

/** « écrit = prononcé », one per line, kept as typed. */
function Pronunciations({ list, onChange, ...props }: { list: Pronunciation[]; onChange: (list: Pronunciation[]) => void; id?: string; disabled?: boolean; "aria-describedby"?: string }) {
  const [text, setText] = useState(() => formatPronunciations(list));
  useEffect(() => {
    setText((current) => (JSON.stringify(parsePronunciations(current)) === JSON.stringify(list) ? current : formatPronunciations(list)));
  }, [list]);
  return <textarea {...props} className="adm2-input" rows={3} placeholder="écrit = prononcé" value={text} onChange={(event) => { setText(event.target.value); onChange(parsePronunciations(event.target.value)); }} />;
}

function PlayedInLocale({ value, locale }: { value: Props["services"]["value"]; locale: Locale }) {
  const [device, setDevice] = useState<DeviceClass>("smartphone");
  const { profiles, ready } = useVoiceProfiles({ fresh: true, everyone: true });
  return (
    <section className="adm2-card" aria-label="Ce qui est joué">
      <div className="adm2-card-head">
        <h2>Ce qui est joué</h2>
        <span className="adm2-push"><Segments<DeviceClass> label="Appareil" options={DEVICE_CLASSES.map((id) => ({ value: id, label: DEVICE_CLASS_LABELS[id] }))} value={device} onChange={setDevice} /></span>
      </div>
      <ul className="adm2-lines">
        {SETTING_CHARACTERS.map((character) => {
          const profile = profiles[character];
          if (!profile) return <li key={character}><strong><CharacterName id={character} /></strong> : {ready ? "voix non lue, ce qui est joué n’est pas connu." : "…"}</li>;
          const heard = describeCurrentEffectiveVoice(device, character, profile, { locale, localeServices: value });
          return <li key={character} title={heard.voiceId ?? undefined}><strong><CharacterName id={character} /></strong> : {plannedVoice(character, [heard], heard.summary)}</li>;
        })}
      </ul>
    </section>
  );
}

function LipSync() {
  const { summary, rowCount, state, load } = useAvatarSync();
  return (
    <section className="adm2-card" aria-label="Synchro des lèvres par langue">
      <div className="adm2-card-head">
        <h2>Synchro des lèvres par langue (Anam)</h2>
        <HelpTip subject="Synchro des lèvres">Écart médian : + image en avance, − voix en avance. « Dans ±{AVATAR_SYNC_TOLERANCE_MS} ms » sert à comparer les langues, ce n’est pas un seuil de perception : l’essai sur ordinateur et iPad décide.</HelpTip>
        <button type="button" className="adm2-button" disabled={state === "loading"} onClick={() => void load()}>Relire</button>
      </div>
      <p className="adm2-help">Écart entre la voix et les lèvres sur les {SYNC_ROW_LIMIT} dernières répliques de cet environnement, par langue de la partie.</p>
      <p className="adm2-help" role="status">{state === "loading" ? "Chargement…" : state === "error" ? "Mesures indisponibles (droits admin ou mesures absentes)." : `${rowCount} ${rowCount > 1 ? "répliques lues" : "réplique lue"}.`}</p>
      {state === "ready" && summary.length === 0 ? <p className="adm2-empty">Aucune réplique Anam mesurée.</p> : null}
      {summary.length > 0 ? (
        <div className="adm2-table-scroll">
          <table className="adm2-table">
            <thead><tr><th scope="col">Langue</th>{["Sessions", "Répliques mesurées", "Écart médian", "Étendue médiane", `Dans ±${AVATAR_SYNC_TOLERANCE_MS} ms`, "Corrections"].map((head) => <th key={head} scope="col" className="adm2-number">{head}</th>)}<th scope="col">Appareils</th></tr></thead>
            <tbody>{summary.map((row) => (
              <tr key={row.locale}>
                <th scope="row">{syncLocaleName(row.locale)}</th>
                <td className="adm2-number">{row.sessions}</td>
                <td className="adm2-number">{row.measuredLines} / {row.lines}</td>
                <td className="adm2-number">{signedMs(row.offsetMedianMs)}</td>
                <td className="adm2-number">{row.spreadMedianMs == null ? "—" : `${row.spreadMedianMs} ms`}</td>
                <td className="adm2-number">{row.withinTolerance == null ? "—" : `${Math.round(row.withinTolerance * 100)} %`}</td>
                <td className="adm2-number">{row.corrections}</td>
                <td>{Object.entries(row.devices).map(([device, count]) => `${device} ${count}`).join(", ")}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}
