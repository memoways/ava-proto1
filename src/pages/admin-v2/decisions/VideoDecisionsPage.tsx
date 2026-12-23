import { useId, useMemo } from "react";
import * as Tabs from "@radix-ui/react-tabs";
import CinematicFeedbackPanel from "@/components/CinematicFeedbackPanel";
import { ReportMessages, SessionList } from "@/components/VideoDecisionsTab";
import { useVideoDecisions, type DecisionFlow } from "@/components/useVideoDecisions";
import { Bars } from "@/components/adminV2/Bars";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { Segments } from "@/components/adminV2/Segments";
import { SettingCard } from "@/components/adminV2/SettingRow";
import { themeFlows, type LabelDimension, type MechanismFilter } from "@/services/videoDecisionLog";
import { percent } from "@/services/videoDecisionSankey";
import { FlowDrawing } from "./FlowDrawing";

const VIEWS = [["sessions", "Par session"], ["themes", "Par thèmes"], ["criteria", "Synthèse"], ["feedback", "Retours cinématiques"]] as const;
const words = (count: number, word: string) => `${count} ${word}${count > 1 ? "s" : ""}`;

/** « Décisions vidéo » of the new admin: same reading and filters as VideoDecisionsTab, laid out as in the V4 model. */
export default function VideoDecisionsPage() {
  const id = useId();
  const {
    days, setDays, mechanism, setMechanism, sessionId, setSessionId, flow, setFlow, setDimension, unrated, setUnrated,
    report, loading, failed, reload, reloadKey, sessions, dimensions, activeDimension, dimensionWord, drawnFlow, criteria, outcomes,
  } = useVideoDecisions("themes");

  const names = useMemo(() => {
    const counts = new Map<string, number>();
    const all = themeFlows(report?.sessions ?? [], { dimension: activeDimension, vocabulary: report?.vocabulary ?? null });
    for (const { source, count } of all.toVideos) counts.set(source, (counts.get(source) ?? 0) + count);
    return [...counts].filter(([name]) => !/^\(sans |\(hors liste\)$/.test(name))
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "fr")).map(([name]) => name);
  }, [report, activeDimension]);

  const dimensionOptions: Array<{ value: LabelDimension; label: string }> = [
    { value: "themes", label: "Thèmes" },
    ...(dimensions.emotion ? [{ value: "emotions" as const, label: "Émotion" }] : []),
    ...(dimensions.stake ? [{ value: "stakes" as const, label: "Enjeu" }] : []),
  ];
  const flowOptions: Array<{ value: DecisionFlow; label: string }> = [
    { value: "themes", label: `Évolution des ${dimensionWord}` },
    { value: "videos", label: `${dimensionWord[0].toUpperCase()}${dimensionWord.slice(1)} → vidéos` },
  ];

  return (
    <div className="adm2-decisions" data-testid="video-decisions-page">
      <div className="adm2-filters">
        <Segments label="Période" value={String(days) as "7" | "30"} onChange={(value) => setDays(value === "7" ? 7 : 30)}
          options={[{ value: "7", label: "7 jours" }, { value: "30", label: "30 jours" }]} />
        <label htmlFor={`${id}-mechanism`}><span>Mécanisme</span>
          <select id={`${id}-mechanism`} className="adm2-input" value={mechanism} onChange={(event) => setMechanism(event.target.value as MechanismFilter)}>
            <option value="all">Toutes</option>
            <option value="cinematic">Cinématiques</option>
            <option value="extract">Extraits</option>
          </select>
        </label>
        <label htmlFor={`${id}-session`}><span>Session</span>
          <select id={`${id}-session`} className="adm2-input adm2-input-wide" value={sessionId} onChange={(event) => setSessionId(event.target.value)}>
            <option value="all">Toutes les sessions</option>
            {(report?.sessions ?? []).map((session) => <option key={session.sessionId} value={session.sessionId}>{session.title}</option>)}
          </select>
        </label>
        <label className="adm2-check" title="Cinématiques jouées sans note">
          <input type="checkbox" checked={unrated} onChange={(event) => setUnrated(event.target.checked)} />
          Non notées
        </label>
        <p className="adm2-help">
          Rien ne change en jeu.{" "}
          <HelpTip subject="Rôle de la page">
            Pourquoi une vidéo a été jouée ou écartée, et ce qu’en pensent les testeurs. Les notes et commentaires ne vont ni aux personnages ni au Game Master.
          </HelpTip>
        </p>
      </div>
      <ReportMessages report={report} loading={loading} failed={failed} />

      <Tabs.Root defaultValue="sessions">
        <Tabs.List className="adm2-views" aria-label="Vue">
          {VIEWS.map(([value, label]) => <Tabs.Trigger key={value} value={value}>{label}</Tabs.Trigger>)}
        </Tabs.List>
        <Tabs.Content value="sessions">
          {report && <SessionList sessions={sessions} vocabulary={report.vocabulary ?? null} onFeedbackSaved={reload} />}
        </Tabs.Content>
        <Tabs.Content value="themes">
          <section className="adm2-card">
            <div className="adm2-bar">
              {dimensionOptions.length > 1 && <Segments<LabelDimension> label="Suivre" options={dimensionOptions} value={activeDimension} onChange={setDimension} />}
              <Segments<DecisionFlow> label="Dessin" options={flowOptions} value={flow} onChange={setFlow} />
            </div>
            {report && <FlowDrawing flow={drawnFlow} evolution={flow === "themes"} word={dimensionWord} names={names} />}
          </section>
        </Tabs.Content>
        <Tabs.Content value="criteria">
          {!report ? null : criteria.turns === 0 ? <p className="adm2-card adm2-empty">Aucune décision à résumer.</p> : (
            <>
              <p className="adm2-headline">{words(criteria.played, "jouée")} · {words(criteria.skipped, "écartée")} sur {criteria.turns}</p>
              <div className="adm2-track adm2-track-total" role="img" aria-label={`${percent(criteria.played, criteria.turns)} % jouées`}>
                <i style={{ width: `${(criteria.played / criteria.turns) * 100}%`, background: "var(--adm2-ok)" }} />
              </div>
              <div className="adm2-split">
                <SettingCard title="Par motif">
                  <Bars total={criteria.turns} items={outcomes.map((entry) => (entry.key === "played" ? { ...entry, color: "var(--adm2-ok)" } : entry))} />
                </SettingCard>
                <div className="adm2-stack">
                  <SettingCard title="Confiance" help="Ce que le choix automatique dit de sa propre sûreté, de 0 à 1.">
                    <Bars total={criteria.turns} color="var(--adm2-s7)"
                      items={criteria.confidence.filter((bucket) => bucket.count > 0).map((bucket) => ({ ...bucket, key: bucket.label }))} />
                  </SettingCard>
                  {criteria.linkDetails.length > 0 && (
                    <SettingCard title="Liens" help="Le lien cité entre la réplique et la vidéo, ou ce qui manquait.">
                      <Bars total={criteria.turns} color="var(--adm2-s3)" items={criteria.linkDetails.map((entry) => ({ ...entry, key: entry.detail }))} />
                    </SettingCard>
                  )}
                </div>
              </div>
            </>
          )}
        </Tabs.Content>
        <Tabs.Content value="feedback">
          <CinematicFeedbackPanel days={days} reloadKey={reloadKey} decisionTurns={report?.turns ?? []} />
        </Tabs.Content>
      </Tabs.Root>
    </div>
  );
}
