import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { ChevronDown, Languages, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ENVIRONMENTS, getActiveEnvironment } from "@/services/environmentContext";
import {
  DEFAULT_LOCALE,
  LOCALES,
  LOCALE_ADMIN_NAMES,
  LOCALE_NATIVE_NAMES,
  LOCALE_STATUSES,
  LOCALE_STATUS_LABELS,
  getLocaleSettings,
  isTranslatableLocale,
  loadLocaleSettingsFromDB,
  loadTranslationRowsForAdmin,
  publicGateGaps,
  publicationCheck,
  publicationGateReports,
  saveLocaleSettingsToDB,
  type Locale,
  type LocaleSettings,
  type LocaleStatus,
  type PublicationCheck,
  type GateScope,
  type PublicationGateInputs,
  type TranslationRow,
} from "@/services/locale";
import { loadPublicationGateInputs } from "@/services/publicationGateSources";
import PublicationGatePanel, { PublicGateGapAlert } from "@/components/admin/PublicationGatePanel";
import { useUnsavedChanges } from "@/components/admin/unsaved/context";
import { SaveButton } from "@/components/admin/unsaved/SaveButton";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";
import LocaleServicesPanel from "@/components/admin/LocaleServicesPanel";
import LocaleAvatarSyncPanel from "@/components/admin/LocaleAvatarSyncPanel";
import TranslationsPanel from "@/components/admin/TranslationsPanel";
import CharacterLinesPanel from "@/components/admin/CharacterLinesPanel";
import QuestionnaireLinesPanel from "@/components/admin/QuestionnaireLinesPanel";
import VideoTextsPanel from "@/components/admin/VideoTextsPanel";

/**
 * Admin Expérience › Langues: part 1 (multilingual plan, lot M1), status of each
 * language in the active environment; part 2 (lot M2), services per language;
 * part 3 (lot M3a), interface translations; lot M10b, the gate kept over time
 * (a public language whose gate would fail today is signalled, never changed).
 */
export default function LocalesTab() {
  const [value, setValue] = useState<LocaleSettings>(() => getLocaleSettings());
  const [saved, setSaved] = useState<LocaleSettings>(() => getLocaleSettings());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const environmentId = getActiveEnvironment();
  const environment = ENVIRONMENTS.find((candidate) => candidate.id === environmentId);
  // Lot M3b: « Publique » needs every catalogue text validated and up to date.
  const [translationRows, setTranslationRows] = useState<TranslationRow[] | null>(null);
  // Lot M10b: what the gate would say today, every scope, for a language already public too.
  const [gateInputs, setGateInputs] = useState<PublicationGateInputs | null>(null);
  const [gateLoading, setGateLoading] = useState(true);

  const reloadGate = useCallback(() => {
    setGateLoading(true);
    void loadPublicationGateInputs()
      .then(setGateInputs)
      .finally(() => setGateLoading(false));
  }, []);

  useEffect(() => {
    let active = true;
    void loadLocaleSettingsFromDB()
      .then((loaded) => { if (active) { setValue(loaded); setSaved(loaded); } })
      .catch((error) => { if (active) toastSaveError(error); })
      .finally(() => { if (active) setLoading(false); });
    void loadTranslationRowsForAdmin()
      .then((rows) => { if (active) setTranslationRows(rows); })
      .catch(() => { if (active) setTranslationRows([]); });
    return () => { active = false; };
  }, [environmentId]);

  useEffect(() => { reloadGate(); }, [environmentId, reloadGate]);

  const gateReports = useMemo(() => {
    if (!gateInputs) return null;
    // The screen rows edited in the Traductions panel below count at once.
    const ui = translationRows && gateInputs.ui ? { ...gateInputs.ui, rows: translationRows } : gateInputs.ui;
    return publicationGateReports({ ...gateInputs, ui });
  }, [gateInputs, translationRows]);
  // After a bulk action every panel remounts and rereads the database.
  const [refreshKey, setRefreshKey] = useState(0);
  const afterBulkAction = useCallback(() => {
    setTranslationRows(null);
    setRefreshKey((key) => key + 1);
    reloadGate();
  }, [reloadGate]);
  const english = gateReports?.en ?? null;
  const scopeSummary = (scope: GateScope): string | undefined => {
    const line = english?.scopes.find((item) => item.scope === scope);
    if (!line) return undefined;
    return line.readable ? `anglais : ${line.validated}/${line.total} validés` : "anglais : illisible";
  };
  const gateSummary = english
    ? english.unknown ? "anglais : illisible" : english.complete ? "anglais : tout validé" : english.ok ? "anglais : écrans validés" : "anglais : écrans incomplets"
    : undefined;
  const gateGaps = useMemo(() => (gateReports && !loading ? publicGateGaps(saved, gateReports) : []), [gateReports, loading, saved]);

  const publication = useMemo(() => {
    const checks: Partial<Record<Locale, PublicationCheck>> = {};
    for (const locale of LOCALES) {
      if (isTranslatableLocale(locale)) checks[locale] = publicationCheck(translationRows ?? [], locale);
    }
    return checks;
  }, [translationRows]);

  /** Languages set to « Publique » by this edit that may not be. */
  const refusedPublic = (settings: LocaleSettings): PublicationCheck[] => LOCALES
    .filter((locale) => settings[locale] === "public" && saved[locale] !== "public" && publication[locale] && !publication[locale]!.ok)
    .map((locale) => publication[locale]!);

  const dirty = useMemo(() => JSON.stringify(value) !== JSON.stringify(saved), [saved, value]);

  const save = async () => {
    const refused = refusedPublic(value);
    if (refused.length > 0) {
      toast.error(refused[0].reason);
      return false;
    }
    setSaving(true);
    try {
      const confirmed = await saveLocaleSettingsToDB(value);
      setValue(confirmed);
      setSaved(confirmed);
      toast.success("Statut des langues enregistré");
    } catch (error) {
      return toastSaveError(error);
    } finally {
      setSaving(false);
    }
  };

  useUnsavedChanges({ dirty: dirty && !loading, label: "Langues", saving, save });

  const setStatus = (locale: Locale, status: LocaleStatus) => setValue((current) => ({ ...current, [locale]: status }));

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Languages className="h-5 w-5" /> Langues</CardTitle>
          <CardDescription>
            Langues jouables dans l'environnement <strong>{environment?.label ?? getActiveEnvironment()}</strong>.
            « Fermée » : personne ne la joue. « Sandbox » : l'équipe et les testeurs invités seulement, jamais le public.
            « Publique » : tout le monde. Le français reste toujours public. Le sélecteur de langue n'apparaît à l'accueil
            que si au moins deux langues sont ouvertes ; un lien <code>?lang=en</code> sur une langue fermée joue le
            français. La langue est enregistrée sur la session ; l'écoute et la voix suivent la langue (services
            ci-dessous) ; les écrans joueur s'affichent dans la langue de la session avec les textes du volet « Traductions » (français en secours) ;
            « Publique » n'est possible que si tous les textes sont validés et à jour (traductions communes à tous les environnements, l'ouverture reste propre à chacun) ; personnages au lot M4.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {loading ? <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Chargement…</p> : null}
          {gateGaps.map((gap) => <PublicGateGapAlert key={gap.locale} gap={gap} />)}
          <div className="grid gap-3 sm:grid-cols-2">
            {LOCALES.map((locale) => (
              <div key={locale} className="space-y-1.5 rounded-lg border p-3">
                <Label htmlFor={`locale-status-${locale}`}>
                  {LOCALE_ADMIN_NAMES[locale]} <span className="text-muted-foreground">({LOCALE_NATIVE_NAMES[locale]}, {locale})</span>
                </Label>
                <Select
                  value={value[locale]}
                  disabled={locale === DEFAULT_LOCALE || loading}
                  onValueChange={(status) => setStatus(locale, status as LocaleStatus)}
                >
                  <SelectTrigger id={`locale-status-${locale}`} aria-label={`Statut : ${LOCALE_ADMIN_NAMES[locale]}`}><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {LOCALE_STATUSES.map((status) => (
                      <SelectItem
                        key={status}
                        value={status}
                        disabled={status === "public" && saved[locale] !== "public" && (translationRows === null || publication[locale]?.ok === false)}
                      >
                        {LOCALE_STATUS_LABELS[status]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {publication[locale] && !publication[locale]!.ok ? (
                  <p className="text-xs text-muted-foreground" data-testid={`locale-publication-${locale}`}>
                    « Publique » refusée : {publication[locale]!.notValidated.length} texte(s) non validé(s)
                    {publication[locale]!.stale.length > 0 ? `, ${publication[locale]!.stale.length} périmé(s)` : ""} (volet Traductions).
                  </p>
                ) : null}
              </div>
            ))}
          </div>
          <div className="flex justify-end">
            <SaveButton size="default" dirty={dirty} saving={saving} disabled={loading} onClick={() => void save()} />
          </div>
        </CardContent>
      </Card>
      {/* Lot M10c: one folding section per chapter; content stays mounted (unsaved edits kept). */}
      <LocalesSection title="Porte de publication et validation" summary={gateSummary} defaultOpen>
        <PublicationGatePanel reports={gateReports} loading={gateLoading} onReload={reloadGate} onFinished={afterBulkAction} />
      </LocalesSection>
      <LocalesSection title="Traductions des écrans" summary={scopeSummary("ui")}>
        <TranslationsPanel key={`ui-${refreshKey}`} onRowsChange={setTranslationRows} />
      </LocalesSection>
      <LocalesSection title="Répliques scriptées des personnages" summary={scopeSummary("character")}>
        <CharacterLinesPanel key={`character-${refreshKey}`} />
      </LocalesSection>
      <LocalesSection title="Questions du questionnaire" summary={scopeSummary("questionnaire")}>
        <QuestionnaireLinesPanel key={`questionnaire-${refreshKey}`} />
      </LocalesSection>
      <LocalesSection title="Textes des vidéos" summary={scopeSummary("video")}>
        <VideoTextsPanel key={`video-${refreshKey}`} />
      </LocalesSection>
      <LocalesSection title="Services par langue (écoute, voix, avatar)">
        <LocaleServicesPanel />
      </LocalesSection>
      <LocalesSection title="Synchro labiale par langue (Anam)">
        <LocaleAvatarSyncPanel />
      </LocalesSection>
    </div>
  );
}

/** A chapter of Expérience › Langues, folded by default (native details: children stay mounted). */
function LocalesSection({ title, summary, defaultOpen = false, children }: {
  title: string;
  summary?: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  return (
    <details className="group rounded-lg border bg-card" open={defaultOpen} data-testid={`locales-section-${title}`}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3">
        <span className="font-medium">{title}</span>
        <span className="flex items-center gap-2 text-xs text-muted-foreground">
          {summary}
          <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
        </span>
      </summary>
      <div className="border-t p-2">{children}</div>
    </details>
  );
}
