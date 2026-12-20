import { useEffect, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { EffectiveVoiceLine, useVoiceProfiles } from "@/components/admin/EffectiveVoiceSummary";
import { AdminSection } from "@/components/admin/layout/AdminSection";
import { InfoHint } from "@/components/admin/layout/InfoHint";
import { useUnsavedChanges } from "@/components/admin/unsaved/context";
import { SaveButton } from "@/components/admin/unsaved/SaveButton";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";
import { DEVICE_CLASSES, DEVICE_CLASS_LABELS } from "@/services/deviceClass";
import { TTS_PROVIDER_LABELS } from "@/services/deviceServices";
import { STT_PROVIDER_LIST } from "@/services/stt/registry";
import { STT_LOCALE_SUPPORT } from "@/services/stt/localeRequest";
import type { STTProviderId } from "@/services/stt/types";
import type { TTSProviderId } from "@/services/tts/types";
import { SELECTABLE_STREAMING_AVATAR_PROVIDERS } from "../../../supabase/functions/_shared/streamingAvatarRequest";
import type { StreamingAvatarProviderId } from "@/services/streamingAvatar/types";
import {
  DEFAULT_LOCALE,
  LOCALE_AVATAR_CHARACTERS,
  LOCALE_AVATAR_VOICE_PROVIDERS,
  LOCALES,
  LOCALE_ADMIN_NAMES,
  LOCALE_TTS_ENGINES,
  LOCALE_VOICE_CHARACTERS,
  getLocaleServices,
  loadLocaleServicesFromDB,
  saveLocaleServicesToDB,
  type Locale,
  type LocaleServiceSettings,
  type LocaleServicesSettings,
  type LocaleVoiceCharacter,
  type Pronunciation,
} from "@/services/locale";
import { listeningEffect, modifiedServiceCounts } from "@/services/localeServicesSummary";

const INHERIT = "__inherit";
const CHARACTER_LABELS: Record<LocaleVoiceCharacter, string> = { max: "Max", emma: "Emma" };
const AVATAR_PROVIDER_LABELS: Record<StreamingAvatarProviderId, string> = {
  heygen: "HeyGen",
  tavus: "Tavus",
  anam: "Anam",
  lemonslice: "LemonSlice",
  nuance: "Nuance",
};

/** One term per line. */
function parseLines(value: string): string[] {
  return value.split("\n").map((line) => line.trim()).filter(Boolean);
}

/** `écrit = prononcé`, one per line. */
function parsePronunciations(value: string): Pronunciation[] {
  return parseLines(value).flatMap((line) => {
    const [written, ...rest] = line.split("=");
    const spoken = rest.join("=").trim();
    return written.trim() && spoken ? [{ written: written.trim(), spoken }] : [];
  });
}

function formatPronunciations(list: readonly Pronunciation[]): string {
  return list.map(({ written, spoken }) => `${written} = ${spoken}`).join("\n");
}

/**
 * Admin › Diffusion › Langues, « Écoute et voix » (multilingual lots M2 and M7,
 * made readable by admin languages lot 1): what the game understands when the
 * player speaks, then, folded, the rest. An empty field takes the setting of the
 * device, then the general one; French with nothing set plays as before.
 */
export default function LocaleServicesPanel({ onSummaryChange }: {
  /** Folded line of the section that holds this panel: the language shown and its changed settings. */
  onSummaryChange?: (value: { locale: Locale; entry: LocaleServiceSettings }) => void;
} = {}) {
  const [value, setValue] = useState<LocaleServicesSettings>(() => getLocaleServices());
  const [saved, setSaved] = useState<LocaleServicesSettings>(() => getLocaleServices());
  const [locale, setLocale] = useState<Locale>(LOCALES.find((code) => code !== DEFAULT_LOCALE) ?? DEFAULT_LOCALE);
  const [dictionaryText, setDictionaryText] = useState("");
  const [pronunciationText, setPronunciationText] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [open, setOpen] = useState<Record<"listening" | "voice" | "avatar" | "devices", boolean>>({
    listening: false, voice: false, avatar: false, devices: false,
  });
  const { profiles } = useVoiceProfiles();

  useEffect(() => {
    let active = true;
    void loadLocaleServicesFromDB()
      .then((loaded) => { if (active) { setValue(loaded); setSaved(loaded); } })
      .catch((error) => { if (active) toastSaveError(error); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const entry = value[locale];
  // Free text areas are edited as typed, then parsed into the setting.
  useEffect(() => {
    setDictionaryText(entry.stt.dictionary.join("\n"));
    setPronunciationText(formatPronunciations(entry.tts.pronunciations));
    // Only when the language or the loaded value changes, not on each keystroke.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locale, saved]);

  useEffect(() => { onSummaryChange?.({ locale, entry }); }, [entry, locale, onSummaryChange]);

  const dirty = useMemo(() => JSON.stringify(value) !== JSON.stringify(saved), [saved, value]);

  const save = async () => {
    setSaving(true);
    try {
      const confirmed = await saveLocaleServicesToDB(value);
      setValue(confirmed);
      setSaved(confirmed);
      toast.success("Écoute et voix enregistrées");
    } catch (error) {
      return toastSaveError(error);
    } finally {
      setSaving(false);
    }
  };

  useUnsavedChanges({ dirty: dirty && !loading, label: "Écoute et voix", saving, save });

  const edit = (change: (current: LocaleServiceSettings) => LocaleServiceSettings) =>
    setValue((current) => ({ ...current, [locale]: change(structuredClone(current[locale])) }));

  const sttProvider = entry.stt.provider;
  const counts = modifiedServiceCounts(entry);
  const listening = listeningEffect(locale, entry.stt.languageCode);
  const name = LOCALE_ADMIN_NAMES[locale];
  const fold = (key: keyof typeof open) => ({ collapsible: true, open: open[key], onOpenChange: (next: boolean) => setOpen((current) => ({ ...current, [key]: next })) });

  return (
    <div className="space-y-4" data-testid="locale-services-panel">
      <p className="text-sm text-muted-foreground">
        En général, rien à changer : chaque langue écoute et parle sa propre langue.{" "}
        <InfoHint text="À toucher seulement pour essayer un autre service ou corriger un mot mal compris ou mal prononcé. Un champ vide prend le réglage de l'appareil (Diffusion › Appareils), sinon le réglage général (Technique avancée). Les réglages valent pour la langue choisie ci-dessous, dans cet environnement." />
      </p>
      {loading ? <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Chargement…</p> : null}
      <div className="max-w-xs space-y-1.5">
        <Label htmlFor="locale-services-language">Langue réglée</Label>
        <Select value={locale} onValueChange={(code) => setLocale(code as Locale)}>
          <SelectTrigger id="locale-services-language" aria-label="Langue réglée"><SelectValue /></SelectTrigger>
          <SelectContent>
            {LOCALES.map((code) => <SelectItem key={code} value={code}>{LOCALE_ADMIN_NAMES[code]}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <AdminSection title="Écoute" description="Ce que le jeu comprend quand le joueur parle." testId="locale-services-listening">
        <div className="max-w-md space-y-1.5">
          <Label htmlFor="locale-stt-code" className="flex items-center gap-1.5">
            Langue écoutée{" "}
            <InfoHint text="Laisser vide : le jeu comprend la langue de la partie, la mieux comprise. Une variante de la même langue est acceptée (en-GB pour l'anglais britannique). « multi » fait deviner la langue du joueur. Tout autre code est ignoré. Le personnage répond toujours dans la langue de la partie." />
          </Label>
          <Input
            id="locale-stt-code"
            value={entry.stt.languageCode}
            onChange={(event) => edit((current) => ({ ...current, stt: { ...current.stt, languageCode: event.target.value } }))}
          />
          <p className={listening.kind === "detection" ? "text-sm text-amber-700 dark:text-amber-400" : "text-sm text-muted-foreground"} data-testid="locale-listening-effect">
            {listening.text}
          </p>
        </div>
      </AdminSection>

      <AdminSection title="Réglages fins de l'écoute" description="Service, modèle et noms propres." modified={counts.listening} testId="locale-services-listening-fine" {...fold("listening")}>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="locale-stt-provider">Service de reconnaissance</Label>
            <Select
              value={sttProvider ?? INHERIT}
              onValueChange={(provider) => edit((current) => ({ ...current, stt: { ...current.stt, provider: provider === INHERIT ? null : provider as STTProviderId } }))}
            >
              <SelectTrigger id="locale-stt-provider" aria-label="Service de reconnaissance de la langue"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={INHERIT}>Le réglage général</SelectItem>
                {STT_PROVIDER_LIST.map((provider) => (
                  <SelectItem key={provider.id} value={provider.id} disabled={!STT_LOCALE_SUPPORT[provider.id].includes(locale)}>
                    {provider.label}{STT_LOCALE_SUPPORT[provider.id].includes(locale) ? "" : " (ne comprend pas cette langue)"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="locale-stt-model">Modèle{sttProvider ? "" : " (choisir d'abord un service)"}</Label>
            <Input
              id="locale-stt-model"
              value={entry.stt.model}
              disabled={!sttProvider}
              onChange={(event) => edit((current) => ({ ...current, stt: { ...current.stt, model: event.target.value } }))}
            />
          </div>
        </div>
        <p className="text-xs text-muted-foreground">Vide : le réglage général. Un service qui ne comprend pas la langue (Gamilab hors français) laisse la place à Deepgram.</p>
        <div className="space-y-1.5">
          <Label htmlFor="locale-stt-dictionary">Noms propres ajoutés au dictionnaire (un par ligne)</Label>
          <Textarea
            id="locale-stt-dictionary"
            rows={3}
            value={dictionaryText}
            onChange={(event) => {
              setDictionaryText(event.target.value);
              edit((current) => ({ ...current, stt: { ...current.stt, dictionary: parseLines(event.target.value) } }));
            }}
          />
        </div>
      </AdminSection>

      <AdminSection title="Voix du personnage" description={`Voix de Max et d'Emma en ${name.toLowerCase()}, prononciations.`} modified={counts.voice} testId="locale-services-voice" {...fold("voice")}>
        <div className="grid gap-3 md:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="locale-tts-code" className="flex items-center gap-1.5">
              Langue envoyée à la voix{" "}
              <InfoHint text="Vide : la langue de la partie. ElevenLabs, Cartesia, Inworld et Gradium reçoivent la langue ; Fish Audio n'en a pas besoin. Cartesia ne joue l'émotion qu'en anglais. L'écriture « Ahva » et la lecture « I A » ne servent qu'en français." />
            </Label>
            <Input
              id="locale-tts-code"
              value={entry.tts.languageCode}
              onChange={(event) => edit((current) => ({ ...current, tts: { ...current.tts, languageCode: event.target.value } }))}
            />
          </div>
          <div className="space-y-1.5 md:col-span-2">
            <Label htmlFor="locale-tts-pronunciations">Prononciations (une par ligne : écrit = prononcé)</Label>
            <Textarea
              id="locale-tts-pronunciations"
              rows={3}
              value={pronunciationText}
              onChange={(event) => {
                setPronunciationText(event.target.value);
                edit((current) => ({ ...current, tts: { ...current.tts, pronunciations: parsePronunciations(event.target.value) } }));
              }}
            />
          </div>
        </div>
        <p className="text-xs text-muted-foreground">Voix vide : la voix française du personnage, qui lit la langue si elle est multilingue.</p>
        {LOCALE_VOICE_CHARACTERS.map((character) => (
          <div key={character} className="space-y-2 rounded-md border p-3">
            <div className="grid gap-3 md:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor={`locale-engine-${character}`}>{CHARACTER_LABELS[character]} : moteur</Label>
                <Select
                  value={entry.characters[character].engine ?? INHERIT}
                  onValueChange={(engine) => edit((current) => {
                    current.characters[character].engine = engine === INHERIT ? null : engine as TTSProviderId;
                    return current;
                  })}
                >
                  <SelectTrigger id={`locale-engine-${character}`} aria-label={`Moteur de ${CHARACTER_LABELS[character]} dans la langue`}><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={INHERIT}>Celui de l'appareil ou du personnage</SelectItem>
                    {LOCALE_TTS_ENGINES.map((engine) => <SelectItem key={engine} value={engine}>{TTS_PROVIDER_LABELS[engine]}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid gap-2 md:grid-cols-5">
              {LOCALE_TTS_ENGINES.map((engine) => (
                <div key={engine} className="space-y-1">
                  <Label className="text-xs" htmlFor={`locale-voice-${character}-${engine}`}>Voix {TTS_PROVIDER_LABELS[engine]}</Label>
                  <Input
                    id={`locale-voice-${character}-${engine}`}
                    className="h-8 text-xs"
                    value={entry.characters[character].voices[engine] ?? ""}
                    onChange={(event) => edit((current) => {
                      const id = event.target.value.trim();
                      if (id) current.characters[character].voices[engine] = id;
                      else delete current.characters[character].voices[engine];
                      return current;
                    })}
                  />
                </div>
              ))}
            </div>
          </div>
        ))}
      </AdminSection>

      <AdminSection title="Avatar" description="Le visage vidéo dans cette langue." modified={counts.avatar} testId="locale-services-avatar" {...fold("avatar")}>
        <div className="space-y-3" data-testid="locale-avatar-fieldset">
          <div className="max-w-xs space-y-1.5">
            <Label htmlFor="locale-avatar-provider" className="flex items-center gap-1.5">
              Service vidéo de la langue{" "}
              <InfoHint text={`Remplace celui de l'appareil pour un appel ouvert sans lien de personnage ; un lien de personnage garde son service. ${locale === DEFAULT_LOCALE ? "En français, chaque service garde sa propre langue." : `HeyGen, Anam et Tavus reçoivent la langue « ${locale} ».`} Sans voix de la langue, HeyGen et Anam font lire le texte par la voix du personnage ; Tavus et Nuance parlent avec leur propre voix. Ce repli est indiqué dans la ligne « Joué ».`} />
            </Label>
            <Select
              value={entry.avatar.provider ?? INHERIT}
              onValueChange={(provider) => edit((current) => ({
                ...current,
                avatar: { ...current.avatar, provider: provider === INHERIT ? null : provider as StreamingAvatarProviderId },
              }))}
            >
              <SelectTrigger id="locale-avatar-provider" aria-label="Service vidéo de la langue"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={INHERIT}>Celui de l'appareil ou le réglage général</SelectItem>
                {SELECTABLE_STREAMING_AVATAR_PROVIDERS.map((provider) => <SelectItem key={provider} value={provider}>{AVATAR_PROVIDER_LABELS[provider]}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2 md:grid-cols-4">
            {LOCALE_AVATAR_CHARACTERS.flatMap((character) => LOCALE_AVATAR_VOICE_PROVIDERS.map((provider) => (
              <div key={`${character}-${provider}`} className="space-y-1">
                <Label className="text-xs" htmlFor={`locale-avatar-voice-${character}-${provider}`}>{CHARACTER_LABELS[character]} : voix {AVATAR_PROVIDER_LABELS[provider]}</Label>
                <Input
                  id={`locale-avatar-voice-${character}-${provider}`}
                  className="h-8 text-xs"
                  value={entry.avatar.voices[character][provider] ?? ""}
                  onChange={(event) => edit((current) => {
                    const id = event.target.value.trim();
                    if (id) current.avatar.voices[character][provider] = id;
                    else delete current.avatar.voices[character][provider];
                    return current;
                  })}
                />
              </div>
            )))}
          </div>
          <p className="text-xs text-muted-foreground">Voix vide : la voix du personnage.</p>
        </div>
      </AdminSection>

      <AdminSection title="Par appareil" description="Moteur de voix sur smartphone, tablette ou ordinateur, et ce qui est joué." modified={counts.devices} testId="locale-services-devices" {...fold("devices")}>
        {DEVICE_CLASSES.map((device) => (
          <div key={device} className="space-y-2">
            <div className="grid gap-3 md:grid-cols-3">
              <p className="text-sm font-medium md:pt-2">{DEVICE_CLASS_LABELS[device]}</p>
              {LOCALE_VOICE_CHARACTERS.map((character) => (
                <Select
                  key={character}
                  value={entry.devices[device][character] ?? INHERIT}
                  onValueChange={(engine) => edit((current) => {
                    current.devices[device][character] = engine === INHERIT ? null : engine as TTSProviderId;
                    return current;
                  })}
                >
                  <SelectTrigger aria-label={`Moteur de ${CHARACTER_LABELS[character]} sur ${DEVICE_CLASS_LABELS[device]}`}><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={INHERIT}>{CHARACTER_LABELS[character]} : moteur de la langue</SelectItem>
                    {LOCALE_TTS_ENGINES.map((engine) => <SelectItem key={engine} value={engine}>{CHARACTER_LABELS[character]} : {TTS_PROVIDER_LABELS[engine]}</SelectItem>)}
                  </SelectContent>
                </Select>
              ))}
            </div>
            <div className="space-y-1 rounded-md bg-muted/40 p-2">
              {LOCALE_VOICE_CHARACTERS.map((character) => (
                <EffectiveVoiceLine
                  key={character}
                  device={device}
                  character={character}
                  profile={profiles[character]}
                  overrides={{ locale, localeServices: value }}
                />
              ))}
            </div>
          </div>
        ))}
      </AdminSection>

      <div className="flex justify-end">
        <SaveButton size="default" dirty={dirty} saving={saving} disabled={loading} onClick={() => void save()} />
      </div>
    </div>
  );
}
