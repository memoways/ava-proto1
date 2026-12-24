import { environmentVideo, formatTime, LEVEL_LABELS, OUTCOME_LABELS } from "@/components/admin/compare/useEnvironmentComparison";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { adminSessionPath, adminTabPath, findAdminTab } from "@/services/adminNavigation";
import { displayNameForCharacter } from "@/services/characterRegistry";
import type { EnvironmentComparisonRead } from "@/services/environmentComparisonReader";
import { ENVIRONMENTS } from "@/services/environmentContext";
import {
  describeCallList,
  VIDEO_STARTS_LIMIT,
  VIDEO_STARTS_TEAM_LIMIT,
  VIDEO_STARTS_WINDOW_MINUTES,
  type VideoOutcome,
  type WarningLevel,
} from "@/services/environmentVideoHealth";

type BadgeStyle = { label: string; variant: "destructive" | "outline" | "secondary" };

const LEVEL: Record<WarningLevel, BadgeStyle> = {
  blocking: { label: LEVEL_LABELS.blocking, variant: "destructive" },
  check: { label: LEVEL_LABELS.check, variant: "outline" },
  info: { label: LEVEL_LABELS.info, variant: "secondary" },
};

const STATUS: Record<VideoOutcome["status"], BadgeStyle> = {
  shown: { label: OUTCOME_LABELS.shown, variant: "secondary" },
  voice: { label: OUTCOME_LABELS.voice, variant: "outline" },
  failed: { label: OUTCOME_LABELS.failed, variant: "destructive" },
};

/** « La vidéo sort-elle ? »: settings that cut it, then what the latest calls really did. */
export function EnvironmentVideoCard({ warnings, calls }: {
  warnings: EnvironmentComparisonRead["videoWarnings"];
  calls: EnvironmentComparisonRead["recentCalls"];
}) {
  return (
    <Card data-testid="environment-video">
      <CardHeader>
        <CardTitle className="text-base">La vidéo sort-elle ?</CardTitle>
        <CardDescription>
          Pour chaque environnement : les réglages qui coupent la vidéo sur ordinateur, puis ce qui s'est
          passé au dernier appel de chaque partie récente. Deux règles valent partout, quels que soient les réglages :
        </CardDescription>
        <ul className="list-disc space-y-1 pl-5 pt-2 text-sm">
          <li>
            <strong>Chaque appel d'une partie a sa vidéo, une seule salle à la fois.</strong> Changer de
            personnage pendant un appel continue en voix.
          </li>
          <li>
            <strong>{VIDEO_STARTS_LIMIT} démarrages vidéo par {VIDEO_STARTS_WINDOW_MINUTES} minutes pour un joueur, {VIDEO_STARTS_TEAM_LIMIT} pour un membre de l'équipe.</strong>{" "}
            Au-delà, l'appel part en voix (les stations déclarées ont leur propre limite).
          </li>
        </ul>
      </CardHeader>
      <CardContent className="space-y-3">
        {ENVIRONMENTS.map((environment) => {
          const { found, recent, problems, outcomes, without } = environmentVideo(environment.id, warnings, calls);
          return (
            <details key={environment.id} className="rounded border p-3" data-environment-video={environment.id}>
              <summary className="cursor-pointer">
                <span className="mr-2 font-medium">{environment.label}</span>
                <Badge variant={problems > 0 ? "destructive" : "secondary"}>
                  {problems > 0 ? `⚠ ${problems} réglage${problems > 1 ? "s" : ""} à voir` : "✓ réglages vidéo corrects"}
                </Badge>{" "}
                <Badge variant="outline">
                  {recent.length === 0 ? "aucune partie lue" : `${without} partie${without > 1 ? "s" : ""} sur ${recent.length} finie${without > 1 ? "s" : ""} sans vidéo`}
                </Badge>
              </summary>
              <div className="space-y-3 pt-3 text-sm">
                {found.length > 0 && (
                  <ul className="space-y-2">
                    {found.map((warning) => (
                      <li key={warning.message}>
                        <Badge variant={LEVEL[warning.level].variant} className="mr-2">{LEVEL[warning.level].label}</Badge>
                        {warning.message}{" "}
                        <a className="underline" href={adminTabPath(warning.where)}>{findAdminTab(warning.where)?.tab.label}</a>
                      </li>
                    ))}
                  </ul>
                )}
                {outcomes.length > 0 && (
                  <ul className="space-y-2" aria-label={`Dernières parties ${environment.label}`}>
                    {outcomes.map(({ call, outcome }) => (
                      <li key={call.id} className="border-t pt-2">
                        <a className="mr-2 underline" href={adminSessionPath(call.id)}>
                          {formatTime(call.started_at)}
                          {call.active_character ? ` · ${displayNameForCharacter(call.active_character)}` : ""}
                        </a>
                        <Badge variant={STATUS[outcome.status].variant} className="mr-2">{STATUS[outcome.status].label}</Badge>
                        {outcome.text}
                        {describeCallList(call) && <div>{describeCallList(call)}</div>}
                        {outcome.todo && <div className="text-muted-foreground">→ {outcome.todo}</div>}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </details>
          );
        })}
      </CardContent>
    </Card>
  );
}
