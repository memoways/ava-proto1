import { CharacterStateRadar } from "@/components/admin/CharacterStateRadar";
import { gmFallbackPoints, sessionGmLog, sessionLog } from "@/components/admin/sessions/conversation";
import { HANDOFF_STAGES, useHandoffs } from "@/components/admin/sessions/sessionReads";
import type { GmPostTurnEntry, SessionRow } from "@/components/admin/sessions/sessionTypes";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { Spark } from "@/components/adminV2/Spark";
import { displayNameForCharacter } from "@/services/characterRegistry";
import { describeStateLevels, STATE_AXES, STATE_AXIS_LABELS, STATE_LEVEL_MAX, stateSeriesByCharacter } from "@/services/characterState";
import { describeGmToCharacter, sessionGmModeLabel } from "@/services/gmInjectedView";
import { Rows } from "./sessionParts";
import { many, milliseconds } from "./sessionWords";

const SHOWN = 20;

function Fallbacks({ session }: { session: SessionRow }) {
  const points = gmFallbackPoints(sessionLog(session));
  const recent = points.slice(-SHOWN);
  const longest = Math.max(1, ...recent.flatMap((point) => [point.elapsed_ms, point.timeout_ms]));
  const over = points.filter((point) => point.exceeded).length;
  return (
    <section className="adm2-card" aria-label="Réponses de secours">
      <div className="adm2-card-head">
        <h2>Réponses de secours</h2>
        <HelpTip subject="Réponses de secours">Le Game Master n’a pas répondu à temps, ou pas dans la bonne forme : le personnage a répondu sans lui. Le trait marque la limite.</HelpTip>
        {points.length ? <span className={`adm2-tag ${over ? "adm2-tag-bad" : "adm2-tag-watch"}`}>{points.length} · {many(over, "dépassement")} de la limite</span> : null}
      </div>
      {points.length ? (
        <>
          {points.length > SHOWN ? <p className="adm2-help">Les {SHOWN} dernières.</p> : null}
          <ul className="adm2-party-limits">
            {recent.map((point) => (
              <li key={point.index}>
                <span>Tour {point.turn}</span>
                <span className="adm2-party-limit" aria-hidden>
                  <i className={point.exceeded ? "adm2-gauge-bad" : "adm2-gauge-watch"} style={{ width: `${(point.elapsed_ms / longest) * 100}%` }} />
                  <b style={{ left: `${(point.timeout_ms / longest) * 100}%` }} />
                </span>
                <span>{milliseconds(point.elapsed_ms)} <span className="adm2-help">limite {milliseconds(point.timeout_ms)} · {point.kind}</span></span>
              </li>
            ))}
          </ul>
        </>
      ) : <p className="adm2-help">Aucune réponse de secours sur cette session.</p>}
    </section>
  );
}

function CharacterStates({ log }: { log: GmPostTurnEntry[] }) {
  return (
    <>
      {Object.entries(stateSeriesByCharacter(log)).map(([key, points]) => {
        const name = displayNameForCharacter(key);
        const last = points[points.length - 1];
        return (
          <section key={key} className="adm2-card" aria-label={`État de ${name}`}>
            <h2>État de {name} · dernier tour (T{last.turn})</h2>
            {points.length > 1 ? null : <p className="adm2-help">Un seul tour enregistré : pas encore de courbe.</p>}
            <div className="adm2-split adm2-split-state">
              <ul className="adm2-party-state">
                {STATE_AXES.map((axis) => (
                  <li key={axis}>
                    <span>{STATE_AXIS_LABELS[axis]}</span>
                    <Spark values={points.map((point) => point.levels[axis])} label={`${STATE_AXIS_LABELS[axis]} de ${name}, tour par tour : ${points.map((point) => point.levels[axis]).join(", ")}`} />
                    <strong>{last.levels[axis]} / {STATE_LEVEL_MAX}</strong>
                  </li>
                ))}
              </ul>
              <div className="adm2-radar"><CharacterStateRadar levels={last.levels} size={250} label={`Radar d’état de ${name} : ${describeStateLevels(last.levels)}`} /></div>
            </div>
          </section>
        );
      })}
    </>
  );
}

function Analysis({ entry, index }: { entry: GmPostTurnEntry; index: number }) {
  const { engagement_delta: engagement, character_state_applied: applied } = entry;
  const moved = applied && Object.keys(applied).length
    ? ` (GM → ${Object.entries(applied).map(([axis, step]) => `${STATE_AXIS_LABELS[axis as keyof typeof STATE_AXIS_LABELS] ?? axis} ${Number(step) > 0 ? "+" : ""}${step}`).join(", ")} au tour suivant)` : "";
  return (
    <li>
      <div className="adm2-item-name">
        <h3>Tour {entry.turn_index ?? index + 1}</h3>
        {typeof engagement === "number" ? <span className={`adm2-tag${engagement > 0 ? " adm2-tag-ok" : engagement < 0 ? " adm2-tag-bad" : ""}`}>engagement {engagement >= 0 ? "+" : ""}{engagement}</span> : null}
        {entry.role_usage_quality ? <span className="adm2-tag">rôle : {entry.role_usage_quality}</span> : null}
        {entry.confusion_detected ? <span className="adm2-tag adm2-tag-watch">confusion</span> : null}
        {entry.end_recommended ? <span className="adm2-tag adm2-tag-bad">Fin conseillée</span> : null}
        {entry.moderation_flag ? <span className="adm2-tag adm2-tag-bad">Modération</span> : null}
        {typeof entry.latency_ms === "number" ? <span className="adm2-help">{milliseconds(entry.latency_ms)}</span> : null}
      </div>
      {entry.execution_reason ? <p className="adm2-error">GM : {entry.execution_status} / {entry.execution_reason}</p> : null}
      {entry.validation_issues?.map((issue, at) => (
        <p key={at} className="adm2-party-dropped">
          {issue.code}{issue.reason ? ` : ${issue.reason}` : ""}
          {issue.missing_fields?.length ? ` — champs manquants : ${issue.missing_fields.join(", ")}` : ""}
          {issue.output_shape ? ` — forme : ${issue.output_shape}${issue.finish_reason ? `, fin ${issue.finish_reason}` : ""}${issue.completion_tokens != null ? `, ${issue.completion_tokens} tokens` : ""}` : ""}
        </p>
      ))}
      <Rows rows={[
        ["GM → personnage", describeGmToCharacter(entry)],
        ["Conseil pour la suite", entry.next_turn_guidance ? `${entry.next_turn_guidance}${entry.speech_guidance === "off" ? " (mode GM léger : conseil non transmis au personnage)" : ""}` : null],
        ["État joué", entry.character_state_used ? `${describeStateLevels(entry.character_state_used)}${moved}` : null],
        ["Sujets", Array.isArray(entry.topics_covered) ? entry.topics_covered.join(", ") : null],
      ]} />
    </li>
  );
}

function Handoffs({ sessionId }: { sessionId: string }) {
  const { handoffs, ready, problem } = useHandoffs(sessionId);
  return (
    <section className="adm2-card" aria-label="Passages entre personnages">
      <div className="adm2-card-head">
        <h2>Passages entre personnages</h2>
        <HelpTip subject="Passages entre personnages">GM exécuté décrit une évaluation. Seul « Personnage connecté » atteste un transfert.</HelpTip>
        {handoffs.length ? <span className="adm2-help">{many(handoffs.length, "événement")}</span> : null}
      </div>
      {problem ? <p className="adm2-error">{problem}</p> : null}
      {!ready ? <p className="adm2-help">Lecture…</p> : !handoffs.length && !problem ? <p className="adm2-help">Aucun passage proposé pendant cette partie.</p> : null}
      {handoffs.length ? (
        <ul className="adm2-lines">
          {handoffs.map(({ event_key, event_type, turn_index, payload }) => (
            <li key={event_key}>
              {turn_index === null ? "" : `Tour ${turn_index} · `}<strong>{HANDOFF_STAGES[event_type]}</strong>
              {payload?.gmRecommends === true ? " · GM recommande" : ""}{payload?.stage ? ` · ${payload.stage}` : ""}{payload?.blockedReason ? ` · ${payload.blockedReason}` : ""}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

export function GameMasterView({ session }: { session: SessionRow }) {
  const log = sessionGmLog(session);
  return (
    <div className="adm2-stack">
      <div className="adm2-cards">
        <Fallbacks session={session} />
        <Handoffs sessionId={session.id} />
      </div>
      <CharacterStates log={log} />
      <section className="adm2-card" aria-label="Analyses du Game Master">
        <div className="adm2-card-head">
          <h2>Après chaque tour</h2>
          {log.length ? <span className="adm2-help">{many(log.length, "évaluation")} · mode GM : {sessionGmModeLabel(log) ?? "non enregistré"}</span> : null}
        </div>
        {log.length
          ? <ul className="adm2-items">{log.map((entry, index) => <Analysis key={index} entry={entry} index={index} />)}</ul>
          : <p className="adm2-help">Aucune analyse du Game Master enregistrée pour cette partie.</p>}
      </section>
    </div>
  );
}
