import { useCallback, useEffect, useMemo, useState } from "react";
import {
  sortForDisplay,
  unreadableEnvironments,
  type FieldClassification,
  type FieldSource,
} from "@/services/environmentComparison";
import { ENVIRONMENTS } from "@/services/environmentContext";
import type { ReferenceCell, ReferenceReport } from "@/services/environmentReference";
import { readEnvironmentComparison, type EnvironmentComparisonRead } from "@/services/environmentComparisonReader";
import { describeVideoOutcome, type VideoOutcome, type WarningLevel } from "@/services/environmentVideoHealth";

/** Read-only comparison of the five environments, shared by the two admins. `everyone` (new admin): Ava and Léo too. */
export function useEnvironmentComparison({ everyone = false }: { everyone?: boolean } = {}) {
  const [read, setRead] = useState<EnvironmentComparisonRead | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    readEnvironmentComparison()
      .then(setRead)
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : String(cause)))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);

  const sorted = useMemo(() => (read ? sortForDisplay(read.comparison.fields.filter(({ field }) => everyone || !field.prepared)) : []), [read, everyone]);
  const counts = useMemo(() => {
    const result: Record<FieldClassification, number> = { different: 0, identical: 0, exception: 0 };
    for (const comparison of sorted) result[comparison.classification] += 1;
    return result;
  }, [sorted]);
  const unreadable = read ? unreadableEnvironments(read.comparison.coverage) : [];
  const environments = read?.comparison.coverage ?? [];

  return { read, error, loading, load, sorted, counts, unreadable, environments };
}

export const CLASSIFICATION_LABELS: Record<FieldClassification, string> = {
  different: "Différent",
  identical: "Identique partout",
  exception: "Exception voulue",
};

export const LEVEL_LABELS: Record<WarningLevel, string> = { blocking: "Bloque", check: "À vérifier", info: "Choix" };
export const OUTCOME_LABELS: Record<VideoOutcome["status"], string> = { shown: "Vidéo", voice: "Voix", failed: "Échec" };

/** Setting keys of the technical tables, as the admin screens call them. */
export const GROUP_LABELS: Record<string, string> = {
  ava_extract_settings: "Extraits vidéo",
  ava_gameplay_settings: "Déroulé de l'expérience",
  ava_streaming_avatar_settings: "Avatars vidéo",
  ava_video_trigger_settings: "Cinématiques",
};

export const environmentLabel = (id: string) => ENVIRONMENTS.find((environment) => environment.id === id)?.label ?? id;

export function formatDate(value: string | null): string {
  if (!value) return "—";
  return new Date(value).toLocaleString("fr-CH", { dateStyle: "medium", timeStyle: "short" });
}

export const formatTime = (value: string | null) =>
  value ? new Date(value).toLocaleString("fr-CH", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—";

export const sourceText = (source: FieldSource) => (source.kind === "setting"
  ? `${source.key} › ${source.path.join(".")}`
  : `orchestration publiée › ${source.path.join(".")}`);

/** What an environment's cell says when it is off the reference. */
export const offReferenceText = (cell: ReferenceCell) =>
  (cell.status === "missing" ? "manque" : cell.status === "extra" ? "absent de la référence" : "différent");

/** Groups of the field by field table; identical fields only when asked for. */
export function shownReferenceGroups(report: ReferenceReport, showAll: boolean) {
  return report.groups
    .map((group) => ({
      ...group,
      rows: showAll ? group.rows : group.rows.filter((row) => row.cells.some((cell) => cell.status !== "same")),
    }))
    .filter((group) => group.rows.length > 0);
}

/** What cuts the video of one environment, and what its latest calls really did. */
export function environmentVideo(
  environmentId: string,
  warnings: EnvironmentComparisonRead["videoWarnings"],
  calls: EnvironmentComparisonRead["recentCalls"],
) {
  const found = warnings.find((entry) => entry.environmentId === environmentId)?.warnings ?? [];
  const recent = calls.find((entry) => entry.environmentId === environmentId)?.calls ?? [];
  const problems = found.filter((warning) => warning.level !== "info").length;
  const outcomes = recent.map((call) => ({ call, outcome: describeVideoOutcome(call) }));
  const without = outcomes.filter(({ outcome }) => outcome.status !== "shown").length;
  return { found, recent, problems, outcomes, without };
}
