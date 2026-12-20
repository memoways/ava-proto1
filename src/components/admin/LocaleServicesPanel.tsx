import { useEffect, useMemo, useState } from "react";
import { AudioLines, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { EffectiveVoiceLine, useVoiceProfiles } from "@/components/admin/EffectiveVoiceSummary";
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
 * Admin Diffusion › Langues, part 2 (multilingual plan, lots M2 and M7): STT
 * and TTS of each language, voice per character × engine × language, engine per
 * device × language, pronunciations, avatar service and voices. Empty fields inherit (device, then the global
 * settings); French with nothing set plays exactly as before.
 */
export default function LocaleServicesPanel() {
  const [value, setValue] = useState<LocaleServicesSettings>(() => getLocaleServices());
  const [saved, setSaved] = useState<LocaleServicesSettings>(() => getLocaleServices());
  const [locale, setLocale] = useState<Locale>(LOCALES.find((code) => code !== DEFAULT_LOCALE) ?? DEFAULT_LOCALE);
  const [dictionaryText, setDictionaryText] = useState("");
  const [pronunciationText, setPronunciationText] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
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

  const dirty = useMemo(() => JSON.stringify(value) !== JSON.stringify(saved), [saved, value]);

  const save = async () => {
    setSaving(true);
    try {
      const confirmed = await saveLocaleServicesToDB(value);
      setValue(confirmed);
      setSaved(confirmed);
      toast.success("Services par langue enregistrés");
    } catch (error) {
      return toastSaveError(error);
    } finally {
      setSaving(false);
    }
  };

  useUnsavedChanges({ dirty: dirty && !loading, label: "Services par langue", saving, save });

  const edit = (change: (current: LocaleServiceSettings) => LocaleServiceSettings) =>
    setValue((current) => ({ ...current, [locale]: change(structuredClone(current[locale])) }));

  const sttProvider = entry.stt.provider;
  const defaultCodeHint = locale === DEFAULT_LOCALE ? "réglage du fournisseur" : locale;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><AudioLines className="h-5 w-5" /> Services par langue</CardTitle>
        <CardDescription>
          Écoute (STT) et voix (TTS) de chaque langue. Un champ vide hérite : appareil × langue, puis langue, puis
          appareil (Diffusion › Appareils), puis réglage global. Sans réglage, le français joue exactement comme avant ;
          une autre langue envoie son propre code au STT et au moteur de voix, avec la voix française du personnage
          (une voix multilingue lit alors la langue reçue). Les personnages parlent encore français : leurs textes
          arrivent au lot M4.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {loading ? <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Chargement…</p> : null}
        <div className="max-w-xs space-y-1.5">
          <Label htmlFor="locale-services-language">Langue réglée</Label>
          <Select value={locale} onValueChange={(code) => setLocale(code as Locale)}>
            <SelectTrigger id="locale-services-language" aria-label="Langue réglée"><SelectValue /></SelectTrigger>
            <SelectContent>
              {LOCALES.map((code) => <SelectItem key={code} value={code}>{LOCALE_ADMIN_NAMES[code]} ({code})</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        <fieldset className="space-y-3 rounded-lg border p-3">
          <legend className="px-1 text-sm font-semibold">Écoute (STT)</legend>
          <div className="grid gap-3 md:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="locale-stt-provider">Fournisseur</Label>
              <Select
                value={sttProvider ?? INHERIT}
                onValueChange={(provider) => edit((current) => ({ ...current, stt: { ...current.stt, provider: provider === INHERIT ? null : provider as STTProviderId } }))}
              >
                <SelectTrigger id="locale-stt-provider" aria-label="Fournisseur STT de la langue"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={INHERIT}>Celui de STT Config</SelectItem>
                  {STT_PROVIDER_LIST.map((provider) => (
                    <SelectItem key={provider.id} value={provider.id} disabled={!STT_LOCALE_SUPPORT[provider.id].includes(locale)}>
                      {provider.label}{STT_LOCALE_SUPPORT[provider.id].includes(locale) ? "" : " (ne sert pas cette langue)"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="locale-stt-model">Modèle</Label>
              <Input
                id="locale-stt-model"
                value={entry.stt.model}
                disabled={!sttProvider}
                placeholder={sttProvider ? "celui de STT Config" : "choisir un fournisseur"}
                onChange={(event) => edit((current) => ({ ...current, stt: { ...current.stt, model: event.target.value } }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="locale-stt-code">Code de langue</Label>
              <Input
                id="locale-stt-code"
                value={entry.stt.languageCode}
                placeholder={`${locale} seul`}
                onChange={(event) => edit((current) => ({ ...current, stt: { ...current.stt, languageCode: event.target.value } }))}
              />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Code vide : l'écoute ne comprend que la langue choisie au départ (« {locale} »). Une variante régionale (« en-GB ») est acceptée ; un autre code est ignoré.
            « multi » fait deviner la langue du joueur, au prix de mots perdus, surtout en français (« Ouais », « D'accord »). Le personnage répond toujours dans la langue choisie.
            Un fournisseur qui ne sert pas la langue (Gamilab hors français) passe à Deepgram.
          </p>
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
        </fieldset>

        <fieldset className="space-y-3 rounded-lg border p-3">
          <legend className="px-1 text-sm font-semibold">Voix (TTS)</legend>
          <div className="grid gap-3 md:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="locale-tts-code">Code de langue envoyé au moteur</Label>
              <Input
                id="locale-tts-code"
                value={entry.tts.languageCode}
                placeholder={defaultCodeHint}
                onChange={(event) => edit((current) => ({ ...current, tts: { ...current.tts, languageCode: event.target.value } }))}
              />
            </div>
            <div className="space-y-1.5 md:col-span-2">
              <Label htmlFor="locale-tts-pronunciations">Prononciations (une par ligne : écrit = prononcé)</Label>
              <Textarea
                id="locale-tts-pronunciations"
                rows={3}
                placeholder="Léo = Lé-o"
                value={pronunciationText}
                onChange={(event) => {
                  setPronunciationText(event.target.value);
                  edit((current) => ({ ...current, tts: { ...current.tts, pronunciations: parsePronunciations(event.target.value) } }));
                }}
              />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            ElevenLabs, Cartesia et Inworld reçoivent le code ; Gradium le reçoit en « rewrite rules » ; Fish n'a pas de
            paramètre de langue. Cartesia n'envoie l'émotion qu'en anglais. La graphie « Ahva » et la lecture « I A »
            restent propres au français.
          </p>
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
                      placeholder="voix française"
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
        </fieldset>

        <fieldset className="space-y-3 rounded-lg border p-3" data-testid="locale-avatar-fieldset">
          <legend className="px-1 text-sm font-semibold">Avatar vidéo</legend>
          <div className="max-w-xs space-y-1.5">
            <Label htmlFor="locale-avatar-provider">Service vidéo de la langue</Label>
            <Select
              value={entry.avatar.provider ?? INHERIT}
              onValueChange={(provider) => edit((current) => ({
                ...current,
                avatar: { ...current.avatar, provider: provider === INHERIT ? null : provider as StreamingAvatarProviderId },
              }))}
            >
              <SelectTrigger id="locale-avatar-provider" aria-label="Service vidéo de la langue"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={INHERIT}>Celui de l'appareil ou le réglage global</SelectItem>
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
                  placeholder="voix du personnage"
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
          <p className="text-xs text-muted-foreground">
            Le service de la langue remplace celui de l'appareil pour un appel sans lien personnage ; un lien personnage
            garde son service (il désigne un visage). {locale === DEFAULT_LOCALE
              ? "En français, le code envoyé reste celui du réglage de chaque fournisseur."
              : `Code envoyé : « ${locale} » (HeyGen, Anam, Tavus).`} Repli vocal sans voix de la langue : HeyGen et Anam
            gardent la voix du personnage, qui lit le texte avec ce code (une voix multilingue parle la langue, une voix
            monolingue garde son accent) ; la voix PAL de Tavus et la persona Nuance parlent avec leur propre voix. Tavus
            en voix Ava et LemonSlice jouent la voix Ava de la langue (ci-dessus). Le repli est signalé dans la ligne
            « Joué » et la console, jamais silencieux.
          </p>
        </fieldset>

        <fieldset className="space-y-3 rounded-lg border p-3">
          <legend className="px-1 text-sm font-semibold">Par appareil dans cette langue</legend>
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
        </fieldset>

        <div className="flex justify-end">
          <SaveButton size="default" dirty={dirty} saving={saving} disabled={loading} onClick={() => void save()} />
        </div>
      </CardContent>
    </Card>
  );
}
