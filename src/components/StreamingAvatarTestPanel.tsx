import { AlertTriangle, CheckCircle2, Loader2, PlayCircle, Square, Video } from "lucide-react";
import { ms, useAvatarTest } from "@/components/admin/avatars/useAvatarTest";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { StreamingAvatarSettings } from "@/services/streamingAvatar";

export default function StreamingAvatarTestPanel({
  settings,
  dirty = false,
}: {
  settings: StreamingAvatarSettings;
  dirty?: boolean;
}) {
  const { running, logs, summary, videoRef, run, stop } = useAvatarTest(settings);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Video className="h-4 w-4" />
          Test privé de l'avatar
        </CardTitle>
        <CardDescription>
          Ouvre une session isolée avec le fournisseur sélectionné, joue une phrase de test et la
          referme. Le switch global de sortie n'est pas modifié.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-2">
          <Button onClick={run} disabled={running || dirty}>
            {running ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <PlayCircle className="mr-2 h-4 w-4" />}
            Tester l'avatar
          </Button>
          <Button variant="outline" onClick={stop} disabled={!running}>
            <Square className="mr-2 h-4 w-4" />
            Interrompre
          </Button>
        </div>

        {dirty && (
          <p className="rounded-md border border-amber-500/40 bg-amber-500/10 p-2 text-xs text-amber-600">
            Modifications non enregistrées : le test utilise toujours la configuration enregistrée.
            Enregistre d'abord pour tester le fournisseur choisi.
          </p>
        )}

        <video
          ref={videoRef}
          autoPlay
          playsInline
          className="aspect-video w-full max-w-md rounded-md border bg-muted object-cover"
        />

        {summary && (
          <div className="rounded-md border p-3 text-sm">
            <div className="mb-2 flex items-center gap-2">
              {summary.finalMode === "video" ? (
                <Badge className="gap-1"><CheckCircle2 className="h-3 w-3" />Mode final : vidéo</Badge>
              ) : (
                <Badge variant="destructive" className="gap-1">
                  <AlertTriangle className="h-3 w-3" />Mode final : repli TTS
                </Badge>
              )}
              <span className="text-xs text-muted-foreground">Fournisseur : {summary.provider}</span>
            </div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
              <SummaryRow label="Connexion" value={ms(summary.connectionMs)} />
              <SummaryRow label="Début de parole fournisseur" value={ms(summary.firstPlaybackMs)} />
              <SummaryRow label="Durée de lecture" value={ms(summary.playbackTotalMs)} />
              <SummaryRow label="Durée totale du test" value={ms(summary.totalMs)} />
              <SummaryRow label="Session Ava" value={summary.sessionId?.slice(0, 8) ?? "—"} />
              <SummaryRow label="Session fournisseur" value={summary.externalSessionId?.slice(0, 12) ?? "—"} />
            </dl>
            {summary.error && (
              <p className="mt-2 rounded bg-destructive/10 p-2 text-xs text-destructive">
                {summary.error}
              </p>
            )}
          </div>
        )}

        {logs.length > 0 && (
          <ol className="max-h-64 space-y-1 overflow-y-auto rounded-md border bg-muted/30 p-3 font-mono text-xs">
            {logs.map((entry, index) => (
              <li
                key={`${entry.at}-${index}`}
                className={
                  entry.tone === "error"
                    ? "text-destructive"
                    : entry.tone === "ok"
                      ? "text-emerald-600"
                      : "text-muted-foreground"
                }
              >
                {new Date(entry.at).toLocaleTimeString()} — {entry.label}
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </>
  );
}
