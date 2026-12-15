/**
 * Conversation › Orchestration: simultaneous seats and video stations (Soleure, lot 1).
 * Plan: docs/plan_soleure_places_stations.md. Per environment, off by default.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { Copy, Loader2, Plus, RefreshCw, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useAdminEnvironment } from "@/contexts/AdminEnvironmentContext";
import { ENVIRONMENTS } from "@/services/environmentContext";
import {
  concurrencyLimitsDefaults,
  generateStationCode,
  hashStationCode,
  loadConcurrencyLimits,
  loadSeatOccupancy,
  normalizeConcurrencyLimits,
  saveConcurrencyLimits,
  stationLink,
  type ConcurrencyLimits,
  type SeatOccupancy,
} from "@/services/conversationSeats";
import { useUnsavedChanges } from "@/components/admin/unsaved/context";
import { SaveButton } from "@/components/admin/unsaved/SaveButton";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";

const REASON_LABELS: Record<string, string> = {
  station: "vidéo sur station",
  not_station: "vidéo demandée hors station, passée en voix",
  video_full: "station sans place vidéo, passée en voix",
  voice: "voix",
  voice_everywhere: "voix partout, passée en voix",
  video_daily_cap: "plafond vidéo du jour, passée en voix",
  budget_reached: "enveloppe atteinte, passée en voix",
  voice_full: "refusés : complet",
};

const NUMBER_FIELDS: Array<{ key: "videoMax" | "voiceMax" | "leaseSeconds" | "stationStartsPer10Min"; label: string; help: string }> = [
  { key: "videoMax", label: "Places vidéo", help: "Conversations vidéo en même temps (stations)." },
  { key: "voiceMax", label: "Places voix", help: "Conversations voix en même temps (tous les autres)." },
  { key: "leaseSeconds", label: "Libération après (s)", help: "Onglet fermé ou réseau coupé : la place se libère après ce délai sans nouvelle." },
  { key: "stationStartsPer10Min", label: "Démarrages vidéo par station / 10 min", help: "Les autres navigateurs gardent 3." },
];

export default function ConcurrencyLimitsPanel() {
  const { environmentId } = useAdminEnvironment();
  const environmentLabel = ENVIRONMENTS.find((env) => env.id === environmentId)?.label ?? environmentId;
  const [value, setValue] = useState<ConcurrencyLimits>(concurrencyLimitsDefaults);
  const [saved, setSaved] = useState<ConcurrencyLimits>(concurrencyLimitsDefaults);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [links, setLinks] = useState<Record<string, string>>({});
  const [occupancy, setOccupancy] = useState<SeatOccupancy | null>(null);
  const [occupancyError, setOccupancyError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setLinks({});
    loadConcurrencyLimits()
      .then((loaded) => { if (alive) { setValue(loaded); setSaved(loaded); } })
      .catch((error) => toastSaveError(error))
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [environmentId]);

  const refreshOccupancy = useCallback(() => {
    loadSeatOccupancy(environmentId)
      .then((result) => { setOccupancy(result); setOccupancyError(null); })
      .catch((error: unknown) => setOccupancyError(error instanceof Error ? error.message : String(error)));
  }, [environmentId]);

  useEffect(() => {
    refreshOccupancy();
    const id = window.setInterval(refreshOccupancy, 10_000);
    return () => window.clearInterval(id);
  }, [refreshOccupancy]);

  const dirty = useMemo(() => JSON.stringify(normalizeConcurrencyLimits(value)) !== JSON.stringify(saved), [value, saved]);

  const save = async () => {
    setSaving(true);
    try {
      const confirmed = await saveConcurrencyLimits(value);
      setValue(confirmed);
      setSaved(confirmed);
      toast.success(`Places simultanées enregistrées (${environmentLabel})`);
      refreshOccupancy();
    } catch (error) {
      return toastSaveError(error);
    } finally {
      setSaving(false);
    }
  };
  useUnsavedChanges({ dirty: dirty && !loading, label: "Places simultanées et stations", saving, save });

  const newCode = async (stationId: string) => {
    const code = generateStationCode();
    const codeHash = await hashStationCode(code);
    setLinks((current) => ({ ...current, [stationId]: stationLink(window.location.origin, code) }));
    return codeHash;
  };

  const addStation = async () => {
    const used = new Set(value.stations.map((station) => station.id));
    let n = value.stations.length + 1;
    while (used.has(`s${n}`)) n += 1;
    const id = `s${n}`;
    const codeHash = await newCode(id);
    setValue((current) => ({ ...current, stations: [...current.stations, { id, label: `Station ${n}`, codeHash }] }));
  };

  const renewStation = async (id: string) => {
    const codeHash = await newCode(id);
    setValue((current) => ({ ...current, stations: current.stations.map((station) => station.id === id ? { ...station, codeHash } : station) }));
  };

  const copy = (text: string) => {
    void navigator.clipboard?.writeText(text).then(() => toast.success("Lien copié"), () => toast.error("Copie impossible"));
  };

  const stationLabel = (id: string | null) => value.stations.find((station) => station.id === id)?.label ?? id ?? "";
  const live = occupancy?.seats.filter((seat) => !seat.stale) ?? [];
  const liveVideo = live.filter((seat) => seat.kind === "video").length;
  const liveVoice = live.length - liveVideo;

  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Users className="h-5 w-5" aria-hidden /> Places simultanées et stations vidéo</CardTitle>
        <CardDescription>
          Environnement : <strong>{environmentLabel}</strong>. Désactivé, rien ne change. Activé, la vidéo est réservée aux
          stations déclarées ; au-delà des places vidéo, l'appel part en voix ; au-delà des places voix, le joueur lit
          « La ligne de [personnage] est occupée ». Une conversation en cours n'est jamais coupée.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-label="Chargement" /> : (
          <>
            <div className="flex items-center gap-3">
              <Switch id="seats-enabled" checked={value.enabled}
                onCheckedChange={(enabled) => setValue((current) => ({ ...current, enabled }))} />
              <Label htmlFor="seats-enabled">Limiter les conversations simultanées</Label>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {NUMBER_FIELDS.map((field) => (
                <div key={field.key} className="space-y-1">
                  <Label htmlFor={`seats-${field.key}`}>{field.label}</Label>
                  <Input id={`seats-${field.key}`} type="number" inputMode="numeric" value={value[field.key]}
                    onChange={(event) => setValue((current) => ({ ...current, [field.key]: Number(event.target.value) }))}
                    onBlur={() => setValue((current) => normalizeConcurrencyLimits(current))} />
                  <p className="text-xs text-muted-foreground">{field.help}</p>
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-medium">Stations ({value.stations.length})</h4>
                <Button size="sm" variant="outline" onClick={() => void addStation()}>
                  <Plus className="mr-1.5 h-3.5 w-3.5" aria-hidden /> Ajouter une station
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Ouvrir le lien une fois sur la tablette : elle garde son code. Le lien n'est montré qu'à sa création ;
                enregistrer pour l'activer. « Nouveau lien » invalide l'ancien. Sur la tablette, <code>?station=off</code> retire le code.
              </p>
              {value.stations.length === 0 && <p className="text-sm text-muted-foreground">Aucune station : personne n'aura la vidéo quand les limites sont actives.</p>}
              {value.stations.map((station) => (
                <div key={station.id} className="space-y-1 rounded-md border p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Input className="max-w-xs" aria-label={`Nom de ${station.id}`} value={station.label}
                      onChange={(event) => setValue((current) => ({ ...current, stations: current.stations.map((entry) =>
                        entry.id === station.id ? { ...entry, label: event.target.value } : entry) }))} />
                    <code className="text-xs text-muted-foreground">{station.id}</code>
                    <Button size="sm" variant="ghost" onClick={() => void renewStation(station.id)}>Nouveau lien</Button>
                    <Button size="sm" variant="ghost" aria-label={`Retirer ${station.label}`}
                      onClick={() => setValue((current) => ({ ...current, stations: current.stations.filter((entry) => entry.id !== station.id) }))}>
                      <Trash2 className="h-3.5 w-3.5" aria-hidden />
                    </Button>
                  </div>
                  {links[station.id] && (
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <code className="break-all">{links[station.id]}</code>
                      <Button size="sm" variant="outline" onClick={() => copy(links[station.id])}>
                        <Copy className="mr-1 h-3 w-3" aria-hidden /> Copier
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="flex justify-end">
              <SaveButton size="default" dirty={dirty} saving={saving} onClick={() => void save()} />
            </div>
          </>
        )}

        <div className="space-y-2 border-t pt-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-medium">Occupation en direct</h4>
            <Button size="sm" variant="ghost" onClick={refreshOccupancy} aria-label="Actualiser l'occupation">
              <RefreshCw className="h-3.5 w-3.5" aria-hidden />
            </Button>
          </div>
          {occupancyError ? (
            <p className="text-sm text-muted-foreground">Occupation indisponible ({occupancyError}). La fonction SQL est peut-être encore à appliquer.</p>
          ) : occupancy && (
            <>
              <p className="text-sm">
                Vidéo <strong>{liveVideo} / {occupancy.limits.videoMax}</strong> · Voix <strong>{liveVoice} / {occupancy.limits.voiceMax}</strong>
                {!occupancy.limits.enabled && <span className="text-muted-foreground"> (limites désactivées : rien n'est compté)</span>}
              </p>
              {live.length > 0 && (
                <ul className="text-xs text-muted-foreground">
                  {live.map((seat) => (
                    <li key={seat.sessionId}>
                      {seat.kind === "video" ? `Vidéo · ${stationLabel(seat.stationId)}` : "Voix"} · depuis {new Date(seat.acquiredAt).toLocaleTimeString("fr-CH")} · session {seat.sessionId.slice(0, 8)}
                    </li>
                  ))}
                </ul>
              )}
              <p className="text-xs text-muted-foreground">
                Aujourd'hui : {Object.keys(occupancy.today).length === 0 ? "aucune demande comptée" : Object.entries(occupancy.today)
                  .map(([reason, count]) => `${REASON_LABELS[reason] ?? reason} ${count}`).join(" · ")}
              </p>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
