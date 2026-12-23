import { Fragment, useState } from "react";
import { SaveButton } from "@/components/admin/unsaved/SaveButton";
import { SEAT_FIELDS, SEAT_REASONS, type SeatNumberKey } from "@/components/admin/festival/seatsText";
import type { useConcurrencyLimits } from "@/components/admin/festival/useConcurrencyLimits";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { Fold } from "@/components/adminV2/Levels";
import { SettingCard, SettingRow } from "@/components/adminV2/SettingRow";
import { normalizeConcurrencyLimits } from "@/services/conversationSeats";

export type Seats = ReturnType<typeof useConcurrencyLimits>;

function since(iso: string): string {
  const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000);
  return minutes < 1 ? "Appel depuis moins d’une minute" : `Appel depuis ${minutes} min`;
}

/** The declared stations: their name, what they do now, their secret link. */
export function StationsCard({ seats }: { seats: Seats }) {
  const { value, saved, links, occupancy, occupancyError, live, setStationLabel, addStation, renewStation, removeStation, copy } = seats;
  // Not the page's draft: the link itself, which works once its code is saved.
  const pending = (id: string) => saved.stations.find((station) => station.id === id)?.codeHash !== value.stations.find((station) => station.id === id)?.codeHash;

  const now = (id: string) => {
    if (pending(id)) return <span className="adm2-tag adm2-tag-watch">À enregistrer</span>;
    const seat = live.find((entry) => entry.stationId === id);
    if (seat) return <span className="adm2-tag adm2-tag-ok">{since(seat.acquiredAt)}</span>;
    return <span className="adm2-tag">{occupancy?.limits.enabled && !occupancyError ? "Libre" : "Non compté"}</span>;
  };

  return (
    <section className="adm2-card" aria-labelledby="festival-stations">
      <div className="adm2-card-head">
        <h2 id="festival-stations">Stations ({value.stations.length})</h2>
        <HelpTip subject="Stations">Les tablettes qui ont droit à la vidéo quand les places sont limitées. Chacune a son lien secret.</HelpTip>
        <button type="button" className="adm2-button" onClick={() => void addStation()}>Ajouter une station</button>
      </div>
      {value.stations.length === 0 ? (
        <p className="adm2-empty">Aucune station : personne n’aura la vidéo quand les limites sont actives.</p>
      ) : (
        <div className="adm2-table-scroll">
          <table className="adm2-table adm2-stations">
            <thead><tr><th scope="col">Station</th><th scope="col">En ce moment</th><th scope="col">Lien secret</th><th scope="col"><span className="adm2-only-read">Actions</span></th></tr></thead>
            <tbody>
              {value.stations.map((station) => (
                <Fragment key={station.id}>
                  <tr>
                    <td>
                      <input className="adm2-input" aria-label={`Nom de ${station.id}`} value={station.label} onChange={(event) => setStationLabel(station.id, event.target.value)} />
                      <div className="adm2-help">Identifiant {station.id}</div>
                    </td>
                    <td>{now(station.id)}</td>
                    <td><span className="adm2-help">{links[station.id] ? "à copier maintenant" : "déjà donné"}</span></td>
                    <td>
                      <span className="adm2-actions">
                        <button type="button" className="adm2-button" onClick={() => void renewStation(station.id)}>Nouveau lien</button>
                        <button type="button" className="adm2-button adm2-button-quiet" aria-label={`Retirer ${station.label}`} onClick={() => removeStation(station.id)}>Retirer</button>
                      </span>
                    </td>
                  </tr>
                  {links[station.id] && (
                    <tr>
                      <td colSpan={4} className="adm2-station-link">
                        <code className="adm2-link">{links[station.id]}</code>
                        <span className="adm2-actions">
                          <button type="button" className="adm2-button" onClick={() => copy(links[station.id])}>Copier</button>
                          <span className="adm2-help">{pending(station.id) ? "Enregistrer pour activer ce lien. " : ""}Il ne sera plus montré ensuite.</span>
                        </span>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Fold title="Installer ou libérer une tablette">
        <p className="adm2-help">
          Ouvrir le lien une fois sur la tablette : elle garde son code. Le lien n’est montré qu’à sa création ; enregistrer pour l’activer.
          « Nouveau lien » invalide l’ancien. Sur la tablette, <code>?station=off</code> retire le code.
        </p>
      </Fold>
    </section>
  );
}

const FIRST = 3;

export function OccupancyCard({ seats }: { seats: Seats }) {
  const { occupancy, occupancyError, refreshOccupancy, live, liveVideo, liveVoice, stationLabel } = seats;
  const [all, setAll] = useState(false);
  const today = Object.entries(occupancy?.today ?? {});
  return (
    <section className="adm2-card" aria-labelledby="festival-occupancy">
      <div className="adm2-card-head">
        <h2 id="festival-occupancy">Occupation en direct</h2>
        <button type="button" className="adm2-button adm2-button-quiet" aria-label="Actualiser l’occupation" onClick={refreshOccupancy}>Actualiser</button>
      </div>
      {occupancyError ? (
        <p className="adm2-help">Occupation indisponible ({occupancyError}). La fonction SQL est peut-être encore à appliquer.</p>
      ) : occupancy && (
        <>
          <p><strong>Vidéo {liveVideo} / {occupancy.limits.videoMax} · Voix {liveVoice} / {occupancy.limits.voiceMax}</strong></p>
          {!occupancy.limits.enabled && <p className="adm2-help">Limites désactivées : rien n’est compté.</p>}
          {live.length > 0 && (
            <ul className="adm2-lines">
              {(all ? live : live.slice(0, FIRST)).map((seat) => (
                <li key={seat.sessionId}>
                  {seat.kind === "video" ? `Vidéo · ${stationLabel(seat.stationId)}` : "Voix"} · depuis {new Date(seat.acquiredAt).toLocaleTimeString("fr-CH")}
                  <span className="adm2-help"> · session {seat.sessionId.slice(0, 8)}</span>
                </li>
              ))}
            </ul>
          )}
          {live.length > FIRST && (
            <button type="button" className="adm2-button adm2-button-quiet" aria-expanded={all} onClick={() => setAll((shown) => !shown)}>
              {all ? "Montrer moins" : `Montrer les ${live.length} conversations`}
            </button>
          )}
          <p className="adm2-help">
            Aujourd’hui : {today.length === 0 ? "aucune demande comptée" : today.map(([reason, count]) => `${SEAT_REASONS[reason] ?? reason} ${count}`).join(" · ")}.
            Relu toutes les 10 secondes.
          </p>
        </>
      )}
    </section>
  );
}

/** Names of the new admin (docs/inventaire_reglages_admin.json) and units. */
const SEAT_LABELS: Record<SeatNumberKey, { label: string; unit?: string }> = {
  videoMax: { label: "Places vidéo", unit: "places" },
  voiceMax: { label: "Places voix", unit: "places" },
  leaseSeconds: { label: "Libérer une place après", unit: "s" },
  stationStartsPer10Min: { label: "Départs vidéo par station en 10 min" },
};

export function SeatLimitsCard({ seats }: { seats: Seats }) {
  const { value, saved, setValue, setNumber, dirty, saving, save } = seats;
  const row = ({ key, help }: (typeof SEAT_FIELDS)[number]) => {
    const { label, unit } = SEAT_LABELS[key];
    return (
      <SettingRow key={key} label={label} help={help} changed={value[key] !== saved[key]}>
        {(field) => (
          <>
            <input {...field} className="adm2-input" type="number" inputMode="numeric" value={value[key]}
              onChange={(event) => setNumber(key, event.target.value)} onBlur={() => setValue((current) => normalizeConcurrencyLimits(current))} />
            {unit && <span className="adm2-unit">{unit}</span>}
          </>
        )}
      </SettingRow>
    );
  };
  const essential = SEAT_FIELDS.filter(({ key }) => key === "videoMax" || key === "voiceMax");
  const delays = SEAT_FIELDS.filter((field) => !essential.includes(field));
  return (
    <SettingCard title="Places simultanées" help={<>
      Désactivé, rien ne change. Activé, la vidéo est réservée aux stations déclarées ; au-delà des places vidéo, l’appel part en voix ;
      au-delà des places voix, le joueur lit « La ligne de [personnage] est occupée ». Une conversation en cours n’est jamais coupée.
    </>}>
      <SettingRow label="Limiter les conversations simultanées" help="Réserve la vidéo aux stations et compte les places." changed={value.enabled !== saved.enabled}>
        {(field) => <input {...field} type="checkbox" role="switch" className="adm2-switch" checked={value.enabled}
          onChange={(event) => { const enabled = event.target.checked; setValue((current) => ({ ...current, enabled })); }} />}
      </SettingRow>
      {essential.map(row)}
      <Fold title="Délais des places" count={delays.length} changed={delays.filter(({ key }) => value[key] !== saved[key]).length}>{delays.map(row)}</Fold>
      <div className="adm2-actions adm2-actions-end"><SaveButton size="default" dirty={dirty} saving={saving} onClick={() => void save()} /></div>
    </SettingCard>
  );
}
