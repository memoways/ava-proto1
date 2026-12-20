import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { ChevronDown, Languages, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { InfoHint } from "@/components/admin/layout/InfoHint";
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
import { servicesSummary } from "@/services/localeServicesSummary";
import type { LocaleServiceSettings } from "@/services/locale";

/** Short status of a language for the folded lines: « sandbox », « publique », « fermée ». */
const STATUS_SHORT: Record<LocaleStatus, string> = { closed: "fermée", sandbox: "sandbox", public: "publique" };

/**
 * Admin › Diffusion › Langues (multilingual plan, lots M1 to M10c; made readable by
 * admin languages lot 1). Four questions, in order: which languages are open,
 * can one become public, which texts remain to translate, how the game listens
 * and speaks. A public language whose gate would fail today is signalled, never changed.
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
    if (!line.readable) return "Anglais : illisible";
    const left = line.total - line.validated;
    return left === 0 ? `Anglais : ${line.total} textes, tout validé` : `Anglais : ${line.validated} / ${line.total} validés · ${left} à valider`;
  };
  const gateSummary = english
    ? english.unknown ? "Anglais : illisible" : english.complete ? "Anglais : peut devenir publique, tout est validé" : english.ok ? "Anglais : peut devenir publique" : "Anglais : pas encore, écrans à valider"
    : undefined;
  const [services, setServices] = useState<{ locale: Locale; entry: LocaleServiceSettings } | null>(null);
  const servicesLine = services ? servicesSummary(LOCALE_ADMIN_NAMES[services.locale], services.locale, services.entry) : undefined;
  const gateGaps = useMemo(() => (gateReports && !loading ? publicGateGaps(saved, gateReports) : []), [gateReports, loading, saved]);

  const publication = useMemo(() => {
    const checks: Partial<Record<Locale, PublicationCheck>> = {};
    for (const locale of LOCALES) {
      if (isTranslatableLocale(locale)) checks[locale] = publicationCheck(translationRows ?? [], locale);
    }
    return checks;
  }, [translationRows]);

  /** « Anglais : sandbox · 337 textes à valider » for every language but French. */
  const statusLine = LOCALES.filter((locale) => locale !== DEFAULT_LOCALE).map((locale) => {
    const check = publication[locale];
    const left = check && !check.ok ? check.notValidated.length : 0;
    // A closed language has nothing to validate yet worth a line.
    const texts = translationRows === null || saved[locale] === "closed" ? "" : left > 0 ? ` · ${left} textes à valider` : " · textes validés";
    return `${LOCALE_ADMIN_NAMES[locale]} : ${STATUS_SHORT[saved[locale]]}${texts}`;
  });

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
          <CardTitle className="flex items-center gap-2">
            <Languages className="h-5 w-5" /> Langues{" "}
            <InfoHint text="« Fermée » : personne ne la joue. « Sandbox » : l'équipe et les testeurs invités seulement, jamais le public. « Publique » : tout le monde ; possible seulement quand tous les textes des écrans sont validés et à jour. Le français reste toujours public. Le choix de la langue n'apparaît à l'accueil que si au moins deux langues sont ouvertes ; un lien ?lang=en vers une langue fermée joue en français. Les traductions valent pour tous les environnements ; l'ouverture d'une langue est propre à chacun." />
          </CardTitle>
          <CardDescription>
            Choisissez quelles langues on peut jouer dans l'environnement <strong>{environment?.label ?? getActiveEnvironment()}</strong>.
          </CardDescription>
          {loading ? null : (
            <p className="text-sm" data-testid="locales-status-line">{statusLine.join("  ·  ")}</p>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          {loading ? <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Chargement…</p> : null}
          {gateGaps.map((gap) => <PublicGateGapAlert key={gap.locale} gap={gap} />)}
          <div className="grid gap-3 sm:grid-cols-2">
            {LOCALES.map((locale) => (
              <div key={locale} className="space-y-1.5 rounded-lg border p-3">
                <Label htmlFor={`locale-status-${locale}`}>
                  {LOCALE_ADMIN_NAMES[locale]}
                  {LOCALE_NATIVE_NAMES[locale] !== LOCALE_ADMIN_NAMES[locale] ? <span className="text-muted-foreground"> ({LOCALE_NATIVE_NAMES[locale]})</span> : null}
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
                    {publication[locale]!.stale.length > 0 ? `, ${publication[locale]!.stale.length} périmé(s)` : ""} (« Traduire les textes des écrans »).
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
      {/* One folding section per question; content stays mounted (unsaved edits kept). */}
      <LocalesSection id="publication" title="Une langue peut-elle devenir publique ?" summary={gateSummary} defaultOpen>
        <PublicationGatePanel reports={gateReports} loading={gateLoading} onReload={reloadGate} onFinished={afterBulkAction} />
      </LocalesSection>
      <h3 className="px-1 pt-2 text-sm font-semibold text-muted-foreground">Quels textes restent à traduire ?</h3>
      <LocalesSection id="ui" title="Traduire les textes des écrans" summary={scopeSummary("ui")}>
        <TranslationsPanel key={`ui-${refreshKey}`} onRowsChange={setTranslationRows} />
      </LocalesSection>
      <LocalesSection id="character" title="Traduire les répliques scriptées des personnages" summary={scopeSummary("character")}>
        <CharacterLinesPanel key={`character-${refreshKey}`} />
      </LocalesSection>
      <LocalesSection id="questionnaire" title="Traduire les questions du questionnaire" summary={scopeSummary("questionnaire")}>
        <QuestionnaireLinesPanel key={`questionnaire-${refreshKey}`} />
      </LocalesSection>
      <LocalesSection id="video" title="Traduire les textes des vidéos" summary={scopeSummary("video")}>
        <VideoTextsPanel key={`video-${refreshKey}`} />
      </LocalesSection>
      <LocalesSection id="services" title="Comment le jeu écoute-t-il et parle-t-il ?" summary={servicesLine} defaultOpen>
        <LocaleServicesPanel onSummaryChange={setServices} />
      </LocalesSection>
      <LocalesSection id="expert-lipsync" title="Expert : synchro des lèvres de l'avatar Anam" summary="mesures, lecture seule">
        <LocaleAvatarSyncPanel />
      </LocalesSection>
    </div>
  );
}

/** A chapter of Diffusion › Langues, folded by default (native details: children stay mounted). */
function LocalesSection({ id, title, summary, defaultOpen = false, children }: {
  id: string;
  title: string;
  summary?: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  return (
    <details className="group rounded-lg border bg-card" open={defaultOpen} data-testid={`locales-section-${id}`}>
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
