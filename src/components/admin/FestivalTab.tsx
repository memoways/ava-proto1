/**
 * Diffusion › Festival: live seats, consumption per day, envelope, daily video cap and the
 * « voix partout » switch (Soleure, lot 2). Plan: docs/plan_soleure_budget_mesure.md.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Download, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAdminEnvironment } from "@/contexts/AdminEnvironmentContext";
import { ENVIRONMENTS } from "@/services/environmentContext";
import { loadSeatOccupancy, type SeatOccupancy } from "@/services/conversationSeats";
import {
  alertLevel,
  festivalCsv,
  festivalDefaults,
  festivalSettingsProblem,
  loadFestivalReport,
  saveFestivalSettings,
  type AlertLevel,
  type FestivalReport,
  type FestivalSettings,
  type FestivalUsage,
  type VideoBlock,
} from "@/services/festivalBudget";
import { useUnsavedChanges } from "@/components/admin/unsaved/context";
import { SaveButton } from "@/components/admin/unsaved/SaveButton";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";

const REFRESH_MS = 30_000;

const BLOCK_TEXT: Record<VideoBlock, string> = {
  voice_everywhere: "Voix partout est actif : les nouveaux appels partent en voix.",
  video_daily_cap: "Plafond vidéo du jour atteint : les nouveaux appels partent en voix jusqu'à minuit.",
  budget_reached: "Enveloppe atteinte : les nouveaux appels partent en voix.",
};

type NumberKey = "envelopeUsd" | "videoMinutesPerDay" | "fixedUsd" | "videoIncludedMinutes" | "videoUsdPerMinute"
  | "voiceIncludedCredits" | "voiceUsdPer1000Credits" | "transcriptionUsdPerMinute";

const LIMIT_FIELDS: Array<{ key: NumberKey; label: string; help: string }> = [
  { key: "envelopeUsd", label: "Enveloppe ($)", help: "Alertes à 50, 80 et 100 %. Vide : aucune." },
  { key: "videoMinutesPerDay", label: "Minutes vidéo par jour", help: "Au plafond, la vidéo passe en voix. Vide : aucun." },
];

const COST_FIELDS: Array<{ key: NumberKey; label: string; help: string }> = [
  { key: "fixedUsd", label: "Abonnements comptés ($)", help: "Forfaits vidéo et voix du mois du festival." },
  { key: "videoIncludedMinutes", label: "Minutes vidéo incluses", help: "Tavus Builder 175, Anam Growth 2 000." },
  { key: "videoUsdPerMinute", label: "Minute vidéo en plus ($)", help: "Tavus Builder 0,35, Anam Growth 0,12." },
  { key: "voiceIncludedCredits", label: "Crédits voix inclus", help: "ElevenLabs Creator 121 000, Pro 600 000." },
  { key: "voiceUsdPer1000Credits", label: "1 000 crédits voix en plus ($)", help: "Estimation 0,18 : prix non publié." },
  { key: "transcriptionUsdPerMinute", label: "Minute de transcription ($)", help: "Deepgram multilingue avec noms propres : 0,0105 (promotion : 0,0071)." },
];

const COLUMNS: Array<{ label: string; read: (row: FestivalUsage) => string }> = [
  { label: "Conv. vidéo", read: (row) => amount(row.videoConversations) },
  { label: "Conv. voix", read: (row) => amount(row.voiceConversations) },
  { label: "Refus", read: (row) => amount(row.refusals) },
  { label: "Vidéo → voix", read: (row) => amount(row.movedToVoice) },
  { label: "Min. vidéo", read: (row) => amount(row.videoMinutes, 1) },
  { label: "Crédits voix", read: (row) => amount(row.voiceCredits) },
  { label: "Modèle", read: (row) => usd(row.llmUsd) },
  { label: "Min. transcription", read: (row) => amount(row.transcriptionMinutes, 1) },
];

function amount(value: number, digits = 0): string {
  return value.toLocaleString("fr-CH", { maximumFractionDigits: digits });
}
function usd(value: number): string {
  return `${value.toLocaleString("fr-CH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}\u00a0$`;
}
function dayLabel(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("fr-CH", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
}

export default function FestivalTab() {
  const { environmentId } = useAdminEnvironment();
  const environmentLabel = ENVIRONMENTS.find((env) => env.id === environmentId)?.label ?? environmentId;
  const [report, setReport] = useState<FestivalReport | null>(null);
  const [seats, setSeats] = useState<SeatOccupancy | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<FestivalSettings>(festivalDefaults);
  const [saving, setSaving] = useState(false);
  const environmentRef = useRef(environmentId);
  environmentRef.current = environmentId;
  const editedRef = useRef(false);

  const refresh = useCallback(async () => {
    try {
      const [next, occupancy] = await Promise.all([loadFestivalReport(environmentId), loadSeatOccupancy(environmentId)]);
      if (environmentRef.current !== environmentId) return;
      setReport(next);
      setSeats(occupancy);
      setError(null);
      if (!editedRef.current) setDraft(next.settings);
    } catch (cause) {
      if (environmentRef.current === environmentId) setError(cause instanceof Error ? cause.message : String(cause));
    }
  }, [environmentId]);

  useEffect(() => {
    editedRef.current = false;
    setReport(null);
    setSeats(null);
    setDraft(festivalDefaults);
    void refresh();
    const id = window.setInterval(() => void refresh(), REFRESH_MS);
    return () => window.clearInterval(id);
  }, [refresh]);

  const dirty = report !== null && JSON.stringify(sorted(draft)) !== JSON.stringify(sorted(report.settings));
  editedRef.current = dirty;
  const problem = festivalSettingsProblem(draft);

  const save = async () => {
    if (problem) return toastSaveError(new Error(problem));
    setSaving(true);
    try {
      const next = await saveFestivalSettings(environmentId, draft);
      setReport(next);
      setDraft(next.settings);
      toast.success(`Budget enregistré (${environmentLabel})`);
    } catch (cause) {
      return toastSaveError(cause);
    } finally {
      setSaving(false);
    }
  };
  useUnsavedChanges({ dirty, label: "Budget du festival", saving, save });

  /** Applied at once, on the saved settings: other fields being edited stay unsaved. */
  const switchVoiceEverywhere = async (voiceEverywhere: boolean) => {
    if (!report) return;
    setSaving(true);
    try {
      const next = await saveFestivalSettings(environmentId, { ...report.settings, voiceEverywhere });
      setReport(next);
      setDraft((current) => ({ ...current, voiceEverywhere }));
      toast.success(voiceEverywhere ? `Voix partout : actif (${environmentLabel})` : `Vidéo de nouveau permise (${environmentLabel})`);
    } catch (cause) {
      toastSaveError(cause);
    } finally {
      setSaving(false);
    }
  };

  const download = () => {
    if (!report) return;
    const url = URL.createObjectURL(new Blob(["﻿", festivalCsv(report)], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `ava-festival-${environmentId}-${report.from}-${report.to}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const setNumber = (key: NumberKey, text: string) => {
    const empty = key === "envelopeUsd" || key === "videoMinutesPerDay" ? null : festivalDefaults[key];
    const value = Number(text);
    setDraft((current) => ({ ...current, [key]: text === "" || !Number.isFinite(value) ? empty : Math.max(0, value) }));
  };
  const numberField = ({ key, label, help }: { key: NumberKey; label: string; help: string }) => (
    <div key={key} className="space-y-1">
      <Label htmlFor={`festival-${key}`}>{label}</Label>
      <Input id={`festival-${key}`} type="number" min={0} step="any" value={draft[key] ?? ""}
        onChange={(event) => setNumber(key, event.target.value)} />
      <p className="text-xs text-muted-foreground">{help}</p>
    </div>
  );

  if (!report) {
    return error
      ? <p role="alert" className="text-sm text-destructive">Vue Festival indisponible ({error}). Le SQL du lot est peut-être encore à appliquer.</p>
      : <Loader2 className="h-4 w-4 animate-spin" aria-label="Chargement" />;
  }

  const live = seats?.seats.filter((seat) => !seat.stale) ?? [];
  const liveVideo = live.filter((seat) => seat.kind === "video").length;
  const { settings, totals, cost } = report;
  const budgetLevel = alertLevel(cost.totalUsd, settings.envelopeUsd);
  const videoLevel = alertLevel(report.videoMinutesToday, settings.videoMinutesPerDay);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Festival</h2>
          <p className="text-sm text-muted-foreground">
            Environnement : <strong>{environmentLabel}</strong> · du {dayLabel(report.from)} au {dayLabel(report.to)}
            {!settings.startsOn && " (7 derniers jours, aucune période réglée)"}
          </p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => void refresh()}><RefreshCw className="mr-1.5 h-3.5 w-3.5" aria-hidden /> Actualiser</Button>
          <Button size="sm" variant="outline" onClick={download}><Download className="mr-1.5 h-3.5 w-3.5" aria-hidden /> Exporter (CSV)</Button>
        </div>
      </div>

      {error && <p role="alert" className="text-sm text-destructive">Actualisation impossible ({error}). Les chiffres affichés peuvent dater.</p>}
      {report.videoBlock && <Notice level={100}>{BLOCK_TEXT[report.videoBlock]}</Notice>}
      {budgetLevel > 0 && <Notice level={budgetLevel}>Budget : {budgetLevel} % de l'enveloppe atteints ({usd(cost.totalUsd)} sur {usd(settings.envelopeUsd ?? 0)}).</Notice>}
      {videoLevel > 0 && videoLevel < 100 && <Notice level={videoLevel}>Vidéo : {videoLevel} % du plafond du jour atteints.</Notice>}

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Places en direct</CardTitle></CardHeader>
          <CardContent className="space-y-1 text-sm">
            {seats?.limits.enabled ? (
              <>
                <p>Vidéo <strong>{liveVideo} / {seats.limits.videoMax}</strong></p>
                <p>Voix <strong>{live.length - liveVideo} / {seats.limits.voiceMax}</strong></p>
              </>
            ) : <p className="text-muted-foreground">Limites de places éteintes : ni places ni refus comptés (Conversation › Orchestration).</p>}
          </CardContent>
        </Card>
        <Gauge title="Coût estimé" value={cost.totalUsd} limit={settings.envelopeUsd || null} format={usd} none="Aucune enveloppe saisie" />
        <Gauge title="Minutes vidéo aujourd'hui" value={report.videoMinutesToday} limit={settings.videoMinutesPerDay}
          format={(value) => `${amount(value, 1)} min`} none="Aucun plafond par jour" />
      </div>

      <Card>
        <CardContent className="flex items-center gap-3 pt-6">
          <Switch id="festival-voice" checked={settings.voiceEverywhere} disabled={saving}
            onCheckedChange={(checked) => void switchVoiceEverywhere(checked)} />
          <div>
            <Label htmlFor="festival-voice">Voix partout (coupe-circuit)</Label>
            <p className="text-xs text-muted-foreground">
              Appliqué tout de suite aux nouveaux appels, stations comprises. Les conversations en cours ne sont pas coupées.
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Par jour et en cumul</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader><TableRow><TableHead>Jour</TableHead>{COLUMNS.map(({ label }) => <TableHead key={label} className="px-2 text-right">{label}</TableHead>)}</TableRow></TableHeader>
              <TableBody>
                {report.days.map((day) => (
                  <TableRow key={day.day}>
                    <TableCell className="whitespace-nowrap">{dayLabel(day.day)}</TableCell>
                    {COLUMNS.map(({ label, read }) => <TableCell key={label} className="whitespace-nowrap px-2 text-right tabular-nums">{read(day)}</TableCell>)}
                  </TableRow>
                ))}
              </TableBody>
              <TableFooter>
                <TableRow><TableCell>Cumul</TableCell>{COLUMNS.map(({ label, read }) => <TableCell key={label} className="whitespace-nowrap px-2 text-right tabular-nums">{read(totals)}</TableCell>)}</TableRow>
              </TableFooter>
            </Table>
          </div>
          <p className="text-sm">
            Coût estimé : abonnements {usd(cost.fixedUsd)} + vidéo en plus {usd(cost.videoUsd)} + voix en plus {usd(cost.voiceUsd)} +
            modèle {usd(cost.llmUsd)} + transcription {usd(cost.transcriptionUsd)} = <strong>{usd(cost.totalUsd)}</strong>
          </p>
          <ul className="list-disc pl-4 text-xs text-muted-foreground">
            <li>Estimation depuis les journaux d'Ava, pas une facture. Souvenirs (Voyage) et hébergement non comptés.</li>
            <li>Transcription : flux Deepgram mesurés seulement, depuis la mise en ligne de cette vue.</li>
            {totals.videoEstimated > 0 && <li>{amount(totals.videoEstimated)} conversations vidéo comptées à leur durée, faute de mesure du flux.</li>}
            {totals.otherVoiceCharacters > 0 && <li>{amount(totals.otherVoiceCharacters)} caractères dits par un autre service qu'ElevenLabs, hors coût.</li>}
            {totals.llmUnpriced > 0 && <li>{amount(totals.llmUnpriced)} appels au modèle sans coût connu, hors coût.</li>}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Période, enveloppe et tarifs</CardTitle>
          <CardDescription>Propres à cet environnement. Une conversation en cours n'est jamais coupée : le plafond peut être un peu dépassé.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {([["startsOn", "Premier jour"], ["endsOn", "Dernier jour"]] as const).map(([key, label]) => (
              <div key={key} className="space-y-1">
                <Label htmlFor={`festival-${key}`}>{label}</Label>
                <Input id={`festival-${key}`} type="date" value={draft[key] ?? ""}
                  onChange={(event) => setDraft((current) => ({ ...current, [key]: event.target.value || null }))} />
              </div>
            ))}
            {LIMIT_FIELDS.map(numberField)}
          </div>
          <div className="flex items-center gap-3">
            <Switch id="festival-stop" checked={draft.stopVideoAtBudget}
              onCheckedChange={(stopVideoAtBudget) => setDraft((current) => ({ ...current, stopVideoAtBudget }))} />
            <Label htmlFor="festival-stop">À 100 % de l'enveloppe, passer la vidéo en voix</Label>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{COST_FIELDS.map(numberField)}</div>
          {problem && <p role="alert" className="text-sm text-destructive">{problem}</p>}
          <div className="flex justify-end"><SaveButton size="default" dirty={dirty} saving={saving} onClick={() => void save()} /></div>
        </CardContent>
      </Card>
    </div>
  );
}

function sorted(settings: FestivalSettings) {
  return (Object.keys(festivalDefaults) as Array<keyof FestivalSettings>).map((key) => settings[key]);
}

function Notice({ level, children }: { level: AlertLevel; children: React.ReactNode }) {
  const tone = level === 100 ? "border-destructive/50 bg-destructive/10" : level === 80 ? "border-amber-500/50 bg-amber-500/10" : "bg-muted";
  return <div role="alert" className={`rounded-md border p-3 text-sm font-medium ${tone}`}>{children}</div>;
}

function Gauge({ title, value, limit, format, none }: {
  title: string; value: number; limit: number | null; format: (value: number) => string; none: string;
}) {
  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="text-sm">{title}</CardTitle></CardHeader>
      <CardContent className="space-y-2 text-sm">
        <p><strong>{format(value)}</strong>{limit !== null && ` / ${format(limit)}`}</p>
        {limit !== null ? <Progress value={limit > 0 ? Math.min(100, (value / limit) * 100) : 100} aria-label={title} /> : <p className="text-xs text-muted-foreground">{none}</p>}
      </CardContent>
    </Card>
  );
}
