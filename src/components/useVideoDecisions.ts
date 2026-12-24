import { useEffect, useMemo, useState } from "react";
import {
  criteriaSummary,
  filterSessions,
  loadVideoDecisions,
  themeFlows,
  unratedOnly,
  type LabelDimension,
  type MechanismFilter,
  type VideoDecisionReport,
} from "@/services/videoDecisionLog";
import { videoFlowColumns } from "@/services/videoDecisionSankey";

/** « videos »: labels to videos. « themes »: labels of one played video to the next. */
export type DecisionFlow = "videos" | "themes";

export const DIMENSION_TITLES: Record<LabelDimension, string> = { themes: "Thèmes", emotions: "Émotions", stakes: "Enjeux" };

/** What the page « Décisions vidéo » reads and filters: one logic for the current admin and the new one. */
export function useVideoDecisions(initialFlow: DecisionFlow = "videos") {
  const [days, setDays] = useState<7 | 30>(30);
  const [mechanism, setMechanism] = useState<MechanismFilter>("all");
  const [sessionId, setSessionId] = useState("all");
  const [flow, setFlow] = useState<DecisionFlow>(initialFlow);
  const [dimension, setDimension] = useState<LabelDimension>("themes");
  const [report, setReport] = useState<VideoDecisionReport | null>(null);
  /** Period the report is about: another one than `days` while the new period is read, or when it could not be. */
  const [reportDays, setReportDays] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState<string | null>(null);
  const [unrated, setUnrated] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const reload = () => setReloadKey((key) => key + 1);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setFailed(null);
    loadVideoDecisions({ sinceDays: days })
      .then((next) => { if (!cancelled) { setReport(next); setReportDays(days); } })
      .catch((error: unknown) => { if (!cancelled) setFailed(error instanceof Error ? error.message : "lecture impossible"); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [days, reloadKey]);

  const sessions = useMemo(() => {
    const filtered = report ? filterSessions(report.sessions, { mechanism, sessionId: sessionId === "all" ? null : sessionId }) : [];
    return unrated ? unratedOnly(filtered) : filtered;
  }, [report, mechanism, sessionId, unrated]);
  const turns = sessions.flatMap((session) => session.turns);
  const dimensions = report?.labelDimensions ?? { emotion: false, stake: false };
  const activeDimension: LabelDimension = dimension === "emotions" && !dimensions.emotion
    ? "themes"
    : dimension === "stakes" && !dimensions.stake
      ? "themes"
      : dimension;
  const dimensionWord = activeDimension === "emotions" ? "émotions" : activeDimension === "stakes" ? "enjeux" : "thèmes";
  const vocabulary = report?.vocabulary ?? null;
  const drawnFlow = useMemo(() => {
    const flows = themeFlows(sessions, { dimension: activeDimension, vocabulary });
    return flow === "themes" ? flows.evolution : videoFlowColumns(flows.toVideos, DIMENSION_TITLES[activeDimension], "Vidéos");
  }, [sessions, activeDimension, vocabulary, flow]);
  const criteria = criteriaSummary(turns);
  /** Played or the reason why not, the most frequent first. */
  const outcomes = [
    { key: "played", label: "jouée", count: criteria.played },
    ...criteria.byReason.map((entry) => ({ key: entry.reason, label: entry.label, count: entry.count })),
  ].filter((entry) => entry.count > 0).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "fr"));

  return {
    days, setDays, mechanism, setMechanism, sessionId, setSessionId, flow, setFlow, setDimension, unrated, setUnrated,
    report, reportDays, loading, failed, reload, reloadKey, sessions, dimensions, activeDimension, dimensionWord, drawnFlow, criteria, outcomes,
  };
}
