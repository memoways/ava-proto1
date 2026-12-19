/** Qualité › Alertes: Telegram messages when a service is down. Plan: docs/plan_alertes_festival.md. */
import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useAdminEnvironment } from "@/contexts/AdminEnvironmentContext";
import { ENVIRONMENTS } from "@/services/environmentContext";
import { useUnsavedChanges } from "@/components/admin/unsaved/context";
import { SaveButton } from "@/components/admin/unsaved/SaveButton";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";
import {
  INCIDENT_BOUNDS, clampIncidentNumber, incidentDefaults, loadIncidentReport, saveIncidentSettings, sendTestAlert, timerIsRunning,
  type Incident, type IncidentNumberKey, type IncidentReport, type IncidentSettings,
} from "@/services/incidentAlerts";

const REFRESH_MS = 30_000;

const FIELDS: Array<{ key: IncidentNumberKey; label: string; help: string }> = [
  { key: "serviceErrors", label: "Erreurs d'un service", help: "Modèle, voix ou transcription." },
  { key: "serviceMinutes", label: "En combien de minutes", help: "Pour ces erreurs." },
  { key: "mutedReplies", label: "Réponses ratées de suite", help: "Dans un même appel : le personnage est muet." },
  { key: "videoCalls", label: "Appels qui perdent la vidéo", help: "Ils continuent en voix." },
  { key: "videoMinutes", label: "En combien de minutes", help: "Pour ces coupures vidéo." },
];

const SUBJECTS: Record<string, string> = {
  llm: "Modèle en panne", rate_limit: "Limite de requêtes atteinte", tts: "Voix en panne", stt: "Transcription en panne",
};

function incidentTitle(incident: Incident): string {
  return incident.kind === "muted" ? "Personnage muet" : incident.kind === "video" ? "Vidéo coupée" : SUBJECTS[incident.subject] ?? incident.subject;
}
function incidentEnd(incident: Incident): string {
  if (!incident.closedAt) return "en cours";
  if (incident.outcome === "recovered") return "terminé";
  return incident.outcome === "expired" ? "fin inconnue, aucun appel ensuite" : "alertes éteintes";
}
const moment = (iso: string) => new Date(iso).toLocaleString("fr-CH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default function IncidentAlertsPanel() {
  const { environmentId } = useAdminEnvironment();
  const environmentLabel = ENVIRONMENTS.find((env) => env.id === environmentId)?.label ?? environmentId;
  const [report, setReport] = useState<IncidentReport | null>(null);
  const [draft, setDraft] = useState<IncidentSettings>(incidentDefaults);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const environmentRef = useRef(environmentId);
  environmentRef.current = environmentId;
  const editedRef = useRef(false);

  const refresh = useCallback(async () => {
    try {
      const next = await loadIncidentReport(environmentId);
      if (environmentRef.current !== environmentId) return;
      setReport(next);
      setError(null);
      if (!editedRef.current) setDraft(next.settings);
    } catch (cause) {
      if (environmentRef.current === environmentId) setError(cause instanceof Error ? cause.message : String(cause));
    }
  }, [environmentId]);

  useEffect(() => {
    editedRef.current = false;
    setReport(null);
    setDraft(incidentDefaults);
    void refresh();
    const id = window.setInterval(() => void refresh(), REFRESH_MS);
    return () => window.clearInterval(id);
  }, [refresh]);

  const keys = Object.keys(incidentDefaults) as Array<keyof IncidentSettings>;
  const dirty = report !== null && keys.some((key) => draft[key] !== report.settings[key]);
  editedRef.current = dirty;

  const save = async () => {
    setSaving(true);
    try {
      const wanted = { ...draft };
      for (const { key } of FIELDS) wanted[key] = clampIncidentNumber(key, draft[key]);
      const next = await saveIncidentSettings(environmentId, wanted);
      setReport(next);
      setDraft(next.settings);
      toast.success(`Alertes Telegram enregistrées (${environmentLabel})`);
    } catch (cause) {
      return toastSaveError(cause);
    } finally {
      setSaving(false);
    }
  };
  useUnsavedChanges({ dirty, label: "Alertes Telegram", saving, save });

  const test = async () => {
    setTesting(true);
    try {
      await sendTestAlert();
      toast.success("Message d'essai envoyé. Regardez Telegram.");
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setTesting(false);
    }
  };

  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle className="text-base">Alertes Telegram</CardTitle>
        <CardDescription>
          Un message quand une panne commence, un autre quand tout remarche. Environnement : <strong>{environmentLabel}</strong>.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {error && (
          <p role="alert" className="text-sm text-destructive">
            Alertes indisponibles ({error}). La partie serveur n'est peut-être pas encore en ligne.
          </p>
        )}
        {!report && !error && <Loader2 className="h-4 w-4 animate-spin" aria-label="Chargement" />}
        {report && (
          <>
            {report.settings.enabled && !timerIsRunning(report.lastTickAt) && (
              <p role="alert" className="text-sm font-medium text-destructive">
                La surveillance ne tourne pas : aucune alerte ne partira.{report.lastTickAt && ` Dernier passage : ${moment(report.lastTickAt)}.`}
              </p>
            )}
            {report.lastError && <p role="alert" className="text-sm text-destructive">Dernière erreur de la surveillance : {report.lastError}</p>}
            <div className="flex items-center gap-3">
              <Switch id="incident-enabled" checked={draft.enabled}
                onCheckedChange={(enabled) => setDraft((current) => ({ ...current, enabled }))} />
              <Label htmlFor="incident-enabled">Envoyer les alertes de cet environnement</Label>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {FIELDS.map(({ key, label, help }) => (
                <div key={key} className="space-y-1">
                  <Label htmlFor={`incident-${key}`}>{label}</Label>
                  <Input id={`incident-${key}`} type="number" min={INCIDENT_BOUNDS[key][0]} max={INCIDENT_BOUNDS[key][1]} step={1} value={draft[key]}
                    onChange={(event) => {
                      // Bounds apply when leaving the field, so that « 10 » can be typed.
                      const value = event.target.valueAsNumber;
                      setDraft((current) => ({ ...current, [key]: Number.isFinite(value) ? value : 0 }));
                    }}
                    onBlur={() => setDraft((current) => ({ ...current, [key]: clampIncidentNumber(key, current[key]) }))} />
                  <p className="text-xs text-muted-foreground">{help}</p>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="outline" disabled={testing} onClick={() => void test()}>
                {testing ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden /> : <Send className="mr-1.5 h-4 w-4" aria-hidden />}
                Envoyer un message d'essai
              </Button>
              <SaveButton size="default" dirty={dirty} saving={saving} onClick={() => void save()} />
            </div>
            <div className="space-y-2">
              <h3 className="text-sm font-medium">Dernières pannes</h3>
              {report.incidents.length === 0
                ? <p className="text-sm text-muted-foreground">Aucune panne relevée.</p>
                : (
                  <ul className="space-y-1 text-sm">
                    {report.incidents.map((incident) => (
                      <li key={incident.id}>
                        <strong>{incidentTitle(incident)}</strong> · {moment(incident.firstSeenAt)} · {incident.calls} appel{incident.calls > 1 ? "s" : ""} · {incidentEnd(incident)}
                        {!incident.sent && " · message non envoyé"}
                      </li>
                    ))}
                  </ul>
                )}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
