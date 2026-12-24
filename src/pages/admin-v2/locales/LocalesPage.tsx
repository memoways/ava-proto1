import { useState } from "react";
import { LOCALE_CHARACTERS } from "@/components/admin/characters/preparedCharacters";
import { useLocalePublication } from "@/components/admin/locales/useLocalePublication";
import { useLocaleServices } from "@/components/admin/locales/useLocaleServices";
import { ChangesInBar } from "@/components/adminV2/ChangesInBar";
import { Segments } from "@/components/adminV2/Segments";
import { changedFieldsSaver, charactersSaver, useCharactersForm, useFieldNames, useSettingForm } from "@/components/adminV2/settingForm";
import { LOCALE_SERVICES_KEY, LOCALE_SETTINGS_KEY, isTranslatableLocale, TRANSLATABLE_LOCALES, type Locale, type LocaleServicesSettings, type LocaleSettings, type TranslatableLocale } from "@/services/locale";
import { ListenView } from "./ListenView";
import { PublishView } from "./PublishView";
import { TranslateView } from "./TranslateView";

const VIEWS = [
  { value: "publier", label: "Publier" },
  { value: "traduire", label: "Traduire" },
  { value: "ecouter", label: "Écouter et parler" },
] as const;
type View = (typeof VIEWS)[number]["value"];

/**
 * « Langues » of the new admin. One state for the three views: the translations loaded decide whether a
 * language may become public. A view stays mounted once opened, so nothing typed is lost between them.
 */
export default function LocalesPage() {
  const [view, setView] = useState<View>("publier");
  const [opened, setOpened] = useState<ReadonlySet<View>>(new Set(["publier"]));
  const [locale, setLocale] = useState<Locale>(TRANSLATABLE_LOCALES[0]);
  const names = useFieldNames();
  const serviceNames = useFieldNames();
  const [saveStatus] = useState(() => changedFieldsSaver<LocaleSettings>(LOCALE_SETTINGS_KEY, names));
  const [saveServices] = useState(() => charactersSaver(changedFieldsSaver<LocaleServicesSettings>(LOCALE_SERVICES_KEY, serviceNames), LOCALE_CHARACTERS));
  const publication = useLocalePublication({ saveChanged: saveStatus });
  const services = useLocaleServices({ saveChanged: saveServices });
  const form = useSettingForm({ ...publication, names });
  const serviceForm = useCharactersForm({ ...services, names: serviceNames }, LOCALE_CHARACTERS);

  const show = (next: View, chosen?: Locale) => {
    if (chosen) setLocale(chosen);
    // Texts validated in « Traduire » count at once in the publication report.
    if (next === "publier" && view !== "publier") publication.reloadGate();
    setOpened((current) => new Set([...current, next]));
    setView(next);
  };
  const translated: TranslatableLocale = isTranslatableLocale(locale) ? locale : TRANSLATABLE_LOCALES[0];

  return (
    <div className="adm2-stack" data-testid="locales-page">
      <ChangesInBar form={form} disabled={publication.loading} />
      <ChangesInBar form={serviceForm} disabled={services.loading} />
      <div><Segments label="Partie de la page" options={VIEWS} value={view} onChange={(next) => show(next)} /></div>
      <div hidden={view !== "publier"}>
        <PublishView publication={publication} services={services.value} form={form} locale={translated} setLocale={setLocale} show={show} />
      </div>
      {opened.has("traduire") ? <div hidden={view !== "traduire"}><TranslateView publication={publication} locale={translated} setLocale={setLocale} /></div> : null}
      {opened.has("ecouter") ? <div hidden={view !== "ecouter"}><ListenView services={services} form={serviceForm} locale={locale} setLocale={setLocale} /></div> : null}
    </div>
  );
}
