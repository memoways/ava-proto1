import { useCallback, useEffect, useState } from "react";
import { RefreshCw, Video } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { InfoHint } from "@/components/admin/layout/InfoHint";
import { useAdminEnvironment } from "@/contexts/AdminEnvironmentContext";
import {
  AVATAR_SYNC_TOLERANCE_MS,
  LOCALE_ADMIN_NAMES,
  UNKNOWN_LOCALE,
  summarizeAvatarSyncByLocale,
  type AvatarSyncLocaleSummary,
  type AvatarSyncRow,
} from "@/services/locale";

const ROW_LIMIT = 1_000;

function signed(ms: number | null): string {
  return ms == null ? "—" : `${ms > 0 ? "+" : ""}${ms} ms`;
}

function localeName(locale: AvatarSyncLocaleSummary["locale"]): string {
  return locale === UNKNOWN_LOCALE ? "Sans langue (parties anciennes)" : `${LOCALE_ADMIN_NAMES[locale]} (${locale})`;
}

/**
 * Admin Diffusion › Langues: Anam lip sync per session language (lot M7), from the last
 * `avatar_av_sync` rows of the environment. Read only; the human recipe judges what is seen.
 */
export default function LocaleAvatarSyncPanel() {
  const { environmentId } = useAdminEnvironment();
  const [summary, setSummary] = useState<AvatarSyncLocaleSummary[]>([]);
  const [rowCount, setRowCount] = useState(0);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");

  const load = useCallback(async () => {
    setState("loading");
    const { data, error } = await supabase.from("voice_turn_events" as never)
      .select("metadata_json")
      .eq("environment_id", environmentId)
      .eq("event_name", "avatar_av_sync")
      .order("created_at", { ascending: false })
      .limit(ROW_LIMIT);
    if (error) { setState("error"); return; }
    const rows = ((data ?? []) as unknown as Array<{ metadata_json?: AvatarSyncRow | null }>)
      .map((row) => row.metadata_json)
      .filter((row): row is AvatarSyncRow => Boolean(row));
    setRowCount(rows.length);
    setSummary(summarizeAvatarSyncByLocale(rows));
    setState("ready");
  }, [environmentId]);

  useEffect(() => { void load(); }, [load]);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Video className="h-5 w-5" /> Synchro des lèvres par langue (Anam){" "}
          <InfoHint text={`Écart médian : + image en avance, − voix en avance. « Dans ±${AVATAR_SYNC_TOLERANCE_MS} ms » sert à comparer les langues, ce n'est pas un seuil de perception : l'essai sur ordinateur et iPad tranche.`} />
        </CardTitle>
        <CardDescription>
          Écart entre la voix et les lèvres sur les {ROW_LIMIT} dernières répliques de cet environnement, par langue de la partie.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span data-testid="locale-avatar-sync-status">
            {state === "loading" ? "Chargement…" : state === "error" ? "Mesures indisponibles (droits admin ou mesures absentes)." : `${rowCount} réplique(s) lue(s).`}
          </span>
          <Button size="sm" variant="outline" onClick={() => void load()} disabled={state === "loading"}>
            <RefreshCw className="mr-1 h-3 w-3" /> Relire
          </Button>
        </div>
        {state === "ready" && !summary.length ? <p className="text-sm text-muted-foreground">Aucune réplique Anam mesurée.</p> : null}
        {summary.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs" data-testid="locale-avatar-sync-table">
              <thead className="text-muted-foreground">
                <tr>
                  <th className="py-1 pr-3">Langue</th>
                  <th className="py-1 pr-3">Sessions</th>
                  <th className="py-1 pr-3">Répliques mesurées</th>
                  <th className="py-1 pr-3">Écart médian</th>
                  <th className="py-1 pr-3">Étendue médiane</th>
                  <th className="py-1 pr-3">Dans ±{AVATAR_SYNC_TOLERANCE_MS} ms</th>
                  <th className="py-1 pr-3">Corrections</th>
                  <th className="py-1">Appareils</th>
                </tr>
              </thead>
              <tbody>
                {summary.map((row) => (
                  <tr key={row.locale} className="border-t">
                    <td className="py-1 pr-3 font-medium">{localeName(row.locale)}</td>
                    <td className="py-1 pr-3">{row.sessions}</td>
                    <td className="py-1 pr-3">{row.measuredLines} / {row.lines}</td>
                    <td className="py-1 pr-3 font-mono">{signed(row.offsetMedianMs)}</td>
                    <td className="py-1 pr-3 font-mono">{row.spreadMedianMs == null ? "—" : `${row.spreadMedianMs} ms`}</td>
                    <td className="py-1 pr-3">{row.withinTolerance == null ? "—" : `${Math.round(row.withinTolerance * 100)} %`}</td>
                    <td className="py-1 pr-3">{row.corrections}</td>
                    <td className="py-1">{Object.entries(row.devices).map(([device, count]) => `${device} ${count}`).join(", ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
