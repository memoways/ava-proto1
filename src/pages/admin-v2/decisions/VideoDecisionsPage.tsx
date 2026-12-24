import { useCallback, useEffect, useId, useMemo, useState, type ReactNode } from "react";
import * as Tabs from "@radix-ui/react-tabs";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { AfterCallDraftsContext, useAfterCallDrafts } from "@/components/admin/decisions/afterCallDrafts";
import { useUnsavedChanges } from "@/components/admin/unsaved/context";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";
import CinematicFeedbackPanel from "@/components/CinematicFeedbackPanel";
import { ReportMessages, SessionList } from "@/components/VideoDecisionsTab";
import { useVideoDecisions, type DecisionFlow } from "@/components/useVideoDecisions";
import { Bars } from "@/components/adminV2/Bars";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { Segments } from "@/components/adminV2/Segments";
import { SettingCard } from "@/components/adminV2/SettingRow";
import { useConfirm } from "@/components/adminV2/useConfirm";
import { useRead } from "@/components/adminV2/useRead";
import { buildAdminComment, buildAdminMissed, supabaseAdminFeedbackWriter } from "@/services/cinematicFeedbackBoard";
import { sendToProduction } from "@/services/cinematicPlansService";
import { loadVideoDecisions, themeFlows, type LabelDimension, type MechanismFilter } from "@/services/videoDecisionLog";
import { percent } from "@/services/videoDecisionSankey";
import { tracePath } from "../latency/latencyWords";
import { FlowDrawing } from "./FlowDrawing";

const VIEWS = [["sessions", "Par session"], ["themes", "Par thèmes"], ["criteria", "Synthèse"], ["feedback", "Retours cinématiques"]] as const;
const words = (count: number, word: string) => `${count} ${word}${count > 1 ? "s" : ""}`;

/** Kept apart from the 30 days: a session linked from « Parties » may be older. */
const ALL_DAYS = 3650;

function Shared({ children }: { children: ReactNode }) {
  return (
    <p className="adm2-help adm2-dec-shared">
      <span className="adm2-tag adm2-tag-shared">Partagé avec la production</span> <span className="adm2-tag adm2-tag-watch">Effet immédiat</span> {children}
    </p>
  );
}

/** Texts typed after a call: kept by the page, and recorded from its bar as well as from their own button. */
function useAfterCallTexts(onSaved: () => void) {
  const store = useAfterCallDrafts();
  const [saving, setSaving] = useState(false);
  const typed = [...store.drafts.values()].filter(({ text }) => text.trim());
  const save = async () => {
    setSaving(true);
    let done = 0;
    try {
      for (const { target, played, text } of typed) {
        const row = played ? buildAdminComment(target, text) : buildAdminMissed(target, text);
        if (row) await supabaseAdminFeedbackWriter(row);
        store.set({ target, played, text: "" });
        done += 1;
      }
      toast.success(`${words(done, "commentaire")} après coup : enregistré${done > 1 ? "s" : ""}`);
    } catch (error) {
      if (done === 0) return toastSaveError(error);
      toast.error(`${done} sur ${typed.length} enregistrés. Le reste est gardé sur la page : ${error instanceof Error ? error.message : "erreur"}`);
      return false;
    } finally {
      setSaving(false);
      if (done > 0) onSaved();
    }
  };
  useUnsavedChanges({ dirty: typed.length > 0, label: typed.length > 1 ? `${typed.length} commentaires après coup` : "Commentaire après coup", saving, save });
  return store;
}

/** « Décisions vidéo » of the new admin: same reading and filters as VideoDecisionsTab, laid out as in the V4 model. */
export default function VideoDecisionsPage() {
  const id = useId();
  const {
    days, setDays, mechanism, setMechanism, sessionId, setSessionId, flow, setFlow, setDimension, unrated, setUnrated,
    report, reportDays, loading, failed, reload, reloadKey, sessions, dimensions, activeDimension, dimensionWord, drawnFlow, criteria, outcomes,
  } = useVideoDecisions("themes");
  const { confirm, dialog } = useConfirm();
  const [view, setView] = useState<string>("sessions");
  const [feedbackSeen, setFeedbackSeen] = useState(false);
  const texts = useAfterCallTexts(reload);
  const [sheets, setSheets] = useState(0);
  useUnsavedChanges({ dirty: sheets > 0, label: sheets > 1 ? `${sheets} fiches de retour` : "Fiche de retour", blocked: "À valider ou à écarter sur sa carte, dans « Retours cinématiques »." });

  // Nothing is « zero » before the journal of this period is read.
  const read = report && !report.error && reportDays === days ? report : null;
  const [params, setParams] = useSearchParams();
  const requested = params.get("session");
  const found = Boolean(requested && read?.sessions.some((session) => session.sessionId === requested));
  const absent = Boolean(requested && read && !found);
  useEffect(() => { if (requested) setView("sessions"); }, [requested]);
  useEffect(() => { if (requested && found) setSessionId(requested); }, [requested, found, setSessionId]);
  // A session this period does not hold would leave every view empty, under « Toutes les sessions ».
  useEffect(() => {
    if (read && sessionId !== "all" && !read.sessions.some((session) => session.sessionId === sessionId)) setSessionId("all");
  }, [read, sessionId, setSessionId]);
  const ratingsUnread = Boolean(read?.feedbackError);
  useEffect(() => { if (ratingsUnread) setUnrated(false); }, [ratingsUnread, setUnrated]);
  const showAll = () => {
    setSessionId("all");
    setParams((current) => { const next = new URLSearchParams(current); next.delete("session"); return next; }, { replace: true });
  };
  const send: typeof sendToProduction = async (input) => {
    const yes = await confirm({
      title: "Envoyer ce retour à la production ?",
      text: `Un plan est ${input.plan_id ? "complété" : "créé"} dans la base Notion « Plans cinématiques », commune à toute l’équipe.`,
      action: "Envoyer",
    });
    if (!yes) throw new Error("envoi annulé");
    return sendToProduction(input);
  };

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
    <AfterCallDraftsContext.Provider value={texts}>
    <div className="adm2-decisions" data-testid="video-decisions-page">
      {dialog}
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
          <input type="checkbox" checked={unrated} disabled={ratingsUnread} onChange={(event) => setUnrated(event.target.checked)} />
          Non notées
        </label>
        <button type="button" className="adm2-button" onClick={reload} disabled={loading}>{failed || report?.error ? "Réessayer" : "Actualiser"}</button>
        <p className="adm2-help">
          Rien ne change en jeu.{" "}
          <HelpTip subject="Rôle de la page">
            Pourquoi une vidéo a été jouée ou écartée, et ce qu’en pensent les testeurs. Les notes et commentaires ne vont ni aux personnages ni au Game Master.
          </HelpTip>
        </p>
      </div>
      <div className="adm2-dec-messages">
        <ReportMessages report={read || report?.error ? report : null} loading={loading} failed={failed} />
        <RatingsUnread error={read?.feedbackError} />
        {failed && read && <p className="adm2-help">Les chiffres affichés datent de la lecture précédente.</p>}
      </div>

      <Tabs.Root value={view} onValueChange={(next) => { setView(next); if (next === "feedback") setFeedbackSeen(true); }}>
        <Tabs.List className="adm2-views" aria-label="Vue">
          {VIEWS.map(([value, label]) => <Tabs.Trigger key={value} value={value}>{label}</Tabs.Trigger>)}
        </Tabs.List>
        <Tabs.Content value="sessions">
          <Shared>Ouvrez un tour pour donner une note, écrire un commentaire ou dire qu’une vidéo manquait. La dernière note donnée compte.</Shared>
          {absent && requested && <OlderSession key={`older-${requested}`} sessionId={requested} days={days} reloadKey={reloadKey} onSaved={reload} />}
          {found && sessionId === requested && (
            <p className="adm2-notice adm2-notice-plain" role="status">
              Une seule session est montrée, celle de l’adresse. <button type="button" className="adm2-button" onClick={showAll}>Voir toutes les sessions</button>
            </p>
          )}
          {read && <SessionList key={`list-${requested ?? "all"}`} sessions={sessions} vocabulary={read.vocabulary ?? null} onFeedbackSaved={reload} openSession={requested} />}
        </Tabs.Content>
        <Tabs.Content value="themes">
          <section className="adm2-card">
            <div className="adm2-bar">
              {dimensionOptions.length > 1 && <Segments<LabelDimension> label="Suivre" options={dimensionOptions} value={activeDimension} onChange={setDimension} />}
              <Segments<DecisionFlow> label="Dessin" options={flowOptions} value={flow} onChange={setFlow} />
            </div>
            {read && <FlowDrawing flow={drawnFlow} evolution={flow === "themes"} word={dimensionWord} names={names} />}
          </section>
        </Tabs.Content>
        <Tabs.Content value="criteria">
          {!read ? null : criteria.turns === 0 ? <p className="adm2-card adm2-empty">Aucune décision à résumer.</p> : (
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
        {/* Stays mounted once seen: a sheet being written survives a look at another view. */}
        <Tabs.Content value="feedback" forceMount={feedbackSeen || undefined} hidden={view !== "feedback"}>
          <Shared>La suite à donner, « Traité » et les fiches validées. Ici, seule la période compte : le mécanisme, la session et « Non notées » ne filtrent pas cette vue.</Shared>
          <CinematicFeedbackPanel days={days} reloadKey={reloadKey} decisionTurns={read?.turns ?? []}
            decisionsUnread={read ? null : loading ? "Lecture du journal…" : "Le journal des décisions n’a pas pu être lu."} send={send} confirm={confirm} onDrafts={setSheets} />
        </Tabs.Content>
      </Tabs.Root>
    </div>
    </AfterCallDraftsContext.Provider>
  );
}

function RatingsUnread({ error }: { error?: string | null }) {
  return error ? <p role="alert" className="adm2-notice adm2-notice-bad">Notes et commentaires non lus ({error}). Une vidéo sans note en a peut-être une : « Non notées » ne peut pas trier.</p> : null;
}

/** The session of the address, when the period does not hold it: read alone, whatever its date. */
function OlderSession({ sessionId, days, reloadKey, onSaved }: { sessionId: string; days: number; reloadKey: number; onSaved: () => void }) {
  const { value, error, reload } = useRead(useCallback(() => loadVideoDecisions({ sinceDays: ALL_DAYS, sessionId }), [sessionId]));
  useEffect(() => { if (reloadKey > 0) reload(); }, [reloadKey, reload]);
  const problem = error ?? value?.error;
  const traces = <Link className="adm2-link" to={tracePath(sessionId)}>Voir ses traces</Link>;
  if (problem) return <p role="alert" className="adm2-notice adm2-notice-bad">La session demandée par l’adresse n’a pas pu être lue ({problem}). {traces}</p>;
  if (!value) return <p className="adm2-help" role="status">Lecture de la session demandée…</p>;
  if (value.sessions.length === 0) return <p className="adm2-notice" role="status">La session demandée par l’adresse n’a aucune décision vidéo au journal. {traces}</p>;
  return (
    <section className="adm2-dec-older" aria-label="Session demandée">
      <p className="adm2-notice adm2-notice-plain" role="status">La session demandée n’est pas dans la liste des {days} derniers jours : elle est montrée ici, à part. {traces}</p>
      <RatingsUnread error={value.feedbackError} />
      <SessionList sessions={value.sessions} vocabulary={value.vocabulary ?? null} onFeedbackSaved={onSaved} openSession={sessionId} />
    </section>
  );
}
