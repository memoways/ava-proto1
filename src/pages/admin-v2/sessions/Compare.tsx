import { useCallback } from "react";
import { readVoiceTurns } from "@/components/admin/sessions/sessionReads";
import { sessionDuration, sessionEndLabel } from "@/components/admin/sessions/sessionEnd";
import { namedTurns, sessionName, sessionSummary } from "@/components/admin/sessions/sessionSearch";
import type { SessionRow } from "@/components/admin/sessions/sessionTypes";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { useRead } from "@/components/adminV2/useRead";
import { sessionDeviceLabel } from "@/services/deviceClass";
import { sessionLocaleAdminLabel } from "@/services/locale/locales";
import { sessionCharacterLabel } from "@/services/sessionCharacters";
import { readSessionEffectiveSettings } from "@/services/sessionEffectiveSettings";
import { formatSeconds } from "@/services/turnDetailReading";
import { dateTime, ENVIRONMENTS } from "./sessionWords";

export const COMPARED = 5;

const FACTS: ReadonlyArray<[string, (session: SessionRow) => string]> = [
  ["Date", (session) => dateTime(session.started_at)],
  ["Personnages", sessionCharacterLabel],
  ["Durée", (session) => sessionDuration(session.duration_seconds)],
  ["Tours", (session) => String(sessionSummary(session).turns)],
  ["Raison de fin", sessionEndLabel],
];
const SETUP: ReadonlyArray<[string, (session: SessionRow) => string]> = [
  ["Environnement", (session) => ENVIRONMENTS[session.environment_id] ?? session.environment_id],
  ["Appareil", sessionDeviceLabel],
  ["Langue", sessionLocaleAdminLabel],
  ["Modèle Max", (session) => readSessionEffectiveSettings(session.device_info)?.max_model ?? "Non enregistré"],
];

/** Mean first sound and number of alerts, voice included: two figures the list cannot give. */
function Measures({ session, what }: { session: SessionRow; what: "sound" | "alerts" }) {
  const load = useCallback(async () => {
    const { voiceByTurn, problems } = await readVoiceTurns(session.id);
    if (problems.length) throw new Error(problems.join(" "));
    const details = namedTurns(session, voiceByTurn).flatMap((view) => view.details);
    const sounds = details.map((detail) => detail.voice?.firstSoundMs).filter((value): value is number => value !== undefined);
    return { sound: sounds.length ? sounds.reduce((sum, value) => sum + value, 0) / sounds.length : null, alerts: details.flatMap((detail) => detail.alerts).length };
  }, [session]);
  const { value, error } = useRead(load);
  if (error) return <span className="adm2-error">Non lu : {error}</span>;
  if (!value) return <>…</>;
  return <>{what === "alerts" ? value.alerts : value.sound === null ? "Pas de mesure" : formatSeconds(value.sound)}</>;
}

export function Compare({ sessions, onClose }: { sessions: readonly SessionRow[]; onClose: () => void }) {
  const shown = sessions.slice(0, COMPARED);
  const line = (label: string, cell: (session: SessionRow) => React.ReactNode) => (
    <tr key={label}><th scope="row">{label}</th>{shown.map((session) => <td key={session.id}>{cell(session)}</td>)}</tr>
  );
  return (
    <section className="adm2-card" aria-label="Comparaison des parties">
      <div className="adm2-card-head">
        <h2>Comparer {shown.length} parties</h2>
        <HelpTip subject="Comparaison des parties">Premier son : moyenne des tours mesurés, entre la fin de parole du joueur et la première voix du personnage. Alertes : celles des tours, voix comprise.</HelpTip>
        <button type="button" className="adm2-button" onClick={onClose}>Fermer</button>
      </div>
      {sessions.length > COMPARED ? <p className="adm2-help">Les {COMPARED} premières de la sélection, sur {sessions.length}.</p> : null}
      <div className="adm2-table-scroll">
        <table className="adm2-table">
          <thead><tr><td />{shown.map((session) => <th key={session.id} scope="col">{sessionName(session)}</th>)}</tr></thead>
          <tbody>
            {FACTS.map(([label, cell]) => line(label, cell))}
            {line("Premier son", (session) => <Measures session={session} what="sound" />)}
            {line("Alertes", (session) => <Measures session={session} what="alerts" />)}
            {SETUP.map(([label, cell]) => line(label, cell))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
