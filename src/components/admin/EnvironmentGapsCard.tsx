import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { environmentGaps, type FieldComparison } from "@/services/environmentComparison";
import { ENVIRONMENTS } from "@/services/environmentContext";
import { REFERENCE_ENVIRONMENT, type ReferenceReport } from "@/services/environmentReference";

/** Setting keys of the technical tables, as the admin screens call them. */
const GROUP_LABELS: Record<string, string> = {
  ava_extract_settings: "Extraits vidéo",
  ava_gameplay_settings: "Déroulé de l'expérience",
  ava_streaming_avatar_settings: "Avatars vidéo",
  ava_video_trigger_settings: "Cinématiques",
};

/** Each environment against sandbox-ulrich, in plain words: what the player sees or hears differently. */
export function EnvironmentGapsCard({ fields, report }: { fields: readonly FieldComparison[]; report: ReferenceReport }) {
  return (
    <Card data-testid="environment-gaps">
      <CardHeader>
        <CardTitle className="text-base">Qui ne suit pas la sandbox d'Ulrich ?</CardTitle>
        <CardDescription>
          Pour aligner un environnement : ouvrir l'onglet du réglage dans cet environnement et y mettre la valeur d'Ulrich.
          Les exceptions voulues (état émotionnel, questions complémentaires) ne sont pas comptées.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {ENVIRONMENTS.filter((environment) => environment.id !== REFERENCE_ENVIRONMENT).map((environment) => {
          const { visible, technical } = environmentGaps(fields, report, environment.id, REFERENCE_ENVIRONMENT);
          const others = technical.reduce((sum, group) => sum + group.count, 0);
          return (
            <details key={environment.id} className="rounded border p-3" data-environment-gaps={environment.id}>
              <summary className="cursor-pointer">
                <span className="mr-2 font-medium">{environment.label}</span>
                {visible.length === 0 && others === 0 ? <Badge variant="secondary">✓ suit la référence</Badge> : (
                  <>
                    <Badge variant={visible.length > 0 ? "destructive" : "secondary"}>
                      {visible.length} différence{visible.length > 1 ? "s" : ""} pour le joueur
                    </Badge>{" "}
                    <Badge variant="outline">{others} autre{others > 1 ? "s" : ""} champ{others > 1 ? "s" : ""}</Badge>
                  </>
                )}
              </summary>
              <div className="space-y-3 pt-3 text-sm">
                <ul className="space-y-2">
                  {visible.map((gap) => (
                    <li key={gap.id}>
                      <div className="font-medium">{gap.label}</div>
                      <div>Ulrich : <strong>{gap.wanted}</strong> · {environment.label} : <strong>{gap.actual}</strong></div>
                      <div className="text-muted-foreground">Effet : {gap.effect}</div>
                    </li>
                  ))}
                </ul>
                {technical.length > 0 && (
                  <p className="text-muted-foreground">
                    Autres champs différents, détaillés dans les tableaux techniques :{" "}
                    {technical.map((group) => `${GROUP_LABELS[group.title] ?? group.title} (${group.count})`).join(", ")}.
                  </p>
                )}
              </div>
            </details>
          );
        })}
      </CardContent>
    </Card>
  );
}
