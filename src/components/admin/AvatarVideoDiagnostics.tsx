import { eventText, lineSummary, lineVideoRows, sessionVideoRows, videoProviderLabel, type VideoSessionReading } from "@/services/avatarVideoReading";

function Rows({ rows }: { rows: Array<[string, string]> }) {
  return (
    <dl className="grid grid-cols-[minmax(7rem,10rem)_1fr] gap-x-3 gap-y-1">
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="break-words text-foreground/90">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** « Flux vidéo » of a session: closed by default, summary then lines and timeline. */
export function AvatarVideoSession({ reading }: { reading: VideoSessionReading | null }) {
  if (!reading) return null;
  return (
    <details className="mb-3 rounded border p-3 text-xs" data-testid="session-video">
      <summary className="cursor-pointer">
        Flux vidéo ({videoProviderLabel(reading.provider)}) : {reading.lines.length} réplique{reading.lines.length > 1 ? "s" : ""}, {reading.events.length} événement{reading.events.length > 1 ? "s" : ""}
      </summary>
      <div className="mt-2 space-y-3">
        <p className="text-muted-foreground">Mesuré dans le navigateur du joueur pendant l'appel. « Non disponible » : le service ne donne pas cette valeur.</p>
        <Rows rows={sessionVideoRows(reading)} />
        {reading.lines.length > 0 && (
          <div>
            <p className="font-semibold text-muted-foreground">Répliques</p>
            {reading.lines.map((line, index) => <p key={index} className="my-1 break-words font-mono">{lineSummary(line)}</p>)}
          </div>
        )}
        <div>
          <p className="font-semibold text-muted-foreground">Chronologie</p>
          {reading.events.length === 0 && <p className="text-muted-foreground">Aucun incident signalé.</p>}
          {reading.events.map((event, index) => <p key={index} className="my-1 break-words font-mono">{eventText(event)}</p>)}
        </div>
      </div>
    </details>
  );
}

/** Same figures for the lines of one turn; nothing when the turn had no video line. */
export function AvatarVideoTurn({ reading, turn }: { reading: VideoSessionReading | null; turn: number }) {
  const lines = reading?.lines.filter((line) => line.turnIndex === turn) ?? [];
  const events = reading?.events.filter((event) => event.turnIndex === turn) ?? [];
  if (!lines.length && !events.length) return null;
  return (
    <details className="mt-2 rounded border border-border/50 bg-background/40 text-xs" data-testid="turn-video">
      <summary className="cursor-pointer select-none px-3 py-1.5 text-muted-foreground">
        Flux vidéo{events.length ? ` · ${events.length} événement${events.length > 1 ? "s" : ""}` : ""}
      </summary>
      <div className="space-y-2 px-3 pb-3 pt-1">
        {lines.map((line, index) => <Rows key={index} rows={lineVideoRows(line)} />)}
        {events.map((event, index) => <p key={index} className="break-words font-mono">{eventText(event)}</p>)}
      </div>
    </details>
  );
}
