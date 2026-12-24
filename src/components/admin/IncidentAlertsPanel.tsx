/** Qualité › Alertes: Telegram messages when a service is down. Plan: docs/plan_alertes_festival.md. */
import { Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { SaveButton } from "@/components/admin/unsaved/SaveButton";
import { incidentEnd, incidentTitle, moment } from "@/components/admin/alerts/incidentText";
import { useIncidentAlerts } from "@/components/admin/alerts/useIncidentAlerts";
import { INCIDENT_BOUNDS, clampIncidentNumber, type IncidentNumberKey } from "@/services/incidentAlerts";

const FIELDS: Array<{ key: IncidentNumberKey; label: string; help: string }> = [
  { key: "serviceErrors", label: "Erreurs d'un service", help: "Modèle, voix ou transcription." },
  { key: "serviceMinutes", label: "En combien de minutes", help: "Pour ces erreurs." },
  { key: "mutedReplies", label: "Réponses ratées de suite", help: "Dans un même appel : le personnage est muet." },
  { key: "videoCalls", label: "Appels qui perdent la vidéo", help: "Ils continuent en voix." },
  { key: "videoMinutes", label: "En combien de minutes", help: "Pour ces coupures vidéo." },
];

export default function IncidentAlertsPanel() {
  const { environmentLabel, report, draft, setDraft, error, saving, testing, dirty, save, test } = useIncidentAlerts();

  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle className="text-base">Alertes Telegram</CardTitle>
        <CardDescription>
          Un message quand une panne commence, un autre au premier appel qui remarche. Environnement : <strong>{environmentLabel}</strong>.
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
            {report.settings.enabled && !report.watching && (
              <p role="alert" className="text-sm font-medium text-destructive">
                La surveillance n'est pas installée : aucune alerte ne partira.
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
