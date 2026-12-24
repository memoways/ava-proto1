import { useState, type ReactNode } from "react";
import { ChevronDown, Languages, Loader2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { InfoHint } from "@/components/admin/layout/InfoHint";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getActiveEnvironment } from "@/services/environmentContext";
import {
  DEFAULT_LOCALE,
  LOCALES,
  LOCALE_ADMIN_NAMES,
  LOCALE_NATIVE_NAMES,
  LOCALE_STATUSES,
  LOCALE_STATUS_LABELS,
  type Locale,
  type LocaleStatus,
} from "@/services/locale";
import { useLocalePublication } from "@/components/admin/locales/useLocalePublication";
import PublicationGatePanel, { PublicGateGapAlert } from "@/components/admin/PublicationGatePanel";
import { SaveButton } from "@/components/admin/unsaved/SaveButton";
import LocaleServicesPanel from "@/components/admin/LocaleServicesPanel";
import LocaleAvatarSyncPanel from "@/components/admin/LocaleAvatarSyncPanel";
import TranslationsPanel from "@/components/admin/TranslationsPanel";
import CharacterLinesPanel from "@/components/admin/CharacterLinesPanel";
import QuestionnaireLinesPanel from "@/components/admin/QuestionnaireLinesPanel";
import VideoTextsPanel from "@/components/admin/VideoTextsPanel";
import { servicesSummary } from "@/services/localeServicesSummary";
import type { LocaleServiceSettings } from "@/services/locale";

/**
 * Admin › Diffusion › Langues (multilingual plan, lots M1 to M10c; made readable by
 * admin languages lot 1). Four questions, in order: which languages are open,
 * can one become public, which texts remain to translate, how the game listens
 * and speaks. A public language whose gate would fail today is signalled, never changed.
 */
export default function LocalesTab() {
  const {
    environment, value, saved, setStatus, loading, saving, dirty, save,
    translationRows, setTranslationRows, publication, statusLine, gateReports, gateLoading, reloadGate, gateGaps, gateSummary, scopeSummary,
    refreshKey, afterBulkAction,
  } = useLocalePublication();
  const [services, setServices] = useState<{ locale: Locale; entry: LocaleServiceSettings } | null>(null);
  const servicesLine = services ? servicesSummary(LOCALE_ADMIN_NAMES[services.locale], services.locale, services.entry) : undefined;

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
