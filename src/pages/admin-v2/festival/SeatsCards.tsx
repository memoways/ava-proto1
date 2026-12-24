import { Fragment, useLayoutEffect, useState } from "react";
import { SEAT_REASONS } from "@/components/admin/festival/seatsText";
import type { useConcurrencyLimits } from "@/components/admin/festival/useConcurrencyLimits";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { Fold } from "@/components/adminV2/Levels";
import { SettingField } from "@/components/adminV2/SettingField";
import { SettingCard } from "@/components/adminV2/SettingRow";
import type { SettingForm } from "@/components/adminV2/settingForm";
import { AmountBars } from "./AmountBars";
import { showStations } from "./festivalGuards";

export type Seats = ReturnType<typeof useConcurrencyLimits>;

function since(iso: string): string {
  const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000);
  return minutes < 1 ? "Appel depuis moins d’une minute" : `Appel depuis ${minutes} min`;
}

/** The declared stations: their name, what they do now, their secret link. */
export function StationsCard({ seats, form }: { seats: Seats; form: SettingForm }) {
  const { value, saved, links, linkCodes, occupancy, occupancyError, live, setStationLabel, addStation, renewStation, removeStation, copy } = seats;
  // Not the page's draft: the link itself, which works once its code is saved.
  const pending = (id: string) => saved.stations.find((station) => station.id === id)?.codeHash !== value.stations.find((station) => station.id === id)?.codeHash;

  // A link whose code was undone, or replaced by a colleague's, opens nothing: it is no longer shown.
  // Found by its code: a new station takes another identifier when a colleague used it first.
  const link = (id: string) => {
    const code = value.stations.find((station) => station.id === id)?.codeHash;
    return links[Object.keys(linkCodes).find((key) => linkCodes[key] === code) ?? ""];
  };
  const { names } = form;
  useLayoutEffect(() => { names.set(["stations"], { label: "Stations", show: showStations }); }, [names]);

  const now = (id: string) => {
    if (pending(id)) return <span className="adm2-tag adm2-tag-watch">À enregistrer</span>;
    // The last seats read say nothing about now once a reading failed.
    if (occupancyError) return <span className="adm2-tag">Non lu</span>;
    const seat = live.find((entry) => entry.stationId === id);
    if (seat) return <span className="adm2-tag adm2-tag-ok">{since(seat.acquiredAt)}</span>;
    if (!occupancy) return <span className="adm2-tag">…</span>;
    return <span className="adm2-tag">{occupancy.limits.enabled ? "Libre" : "Non compté"}</span>;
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
          <table className="adm2-table adm2-stations adm2-fes-stations">
            <thead><tr><th scope="col">Station</th><th scope="col">En ce moment</th><th scope="col">Lien secret</th><th scope="col">Actions</th></tr></thead>
            <tbody>
              {value.stations.map((station) => (
                <Fragment key={station.id}>
                  <tr>
                    <td>
                      <input className="adm2-input" aria-label={`Nom de ${station.id}`} value={station.label} onChange={(event) => setStationLabel(station.id, event.target.value)} />
                      <div className="adm2-help">Identifiant {station.id}</div>
                    </td>
                    <td>{now(station.id)}</td>
                    <td><span className="adm2-help">{link(station.id) ? "à copier maintenant" : "déjà donné"}</span></td>
                    <td>
                      <span className="adm2-actions">
                        <button type="button" className="adm2-button" aria-label={`Nouveau lien pour ${station.label}`} onClick={() => void renewStation(station.id)}>Nouveau lien</button>
                        <button type="button" className="adm2-button adm2-button-quiet" aria-label={`Retirer ${station.label}`} onClick={() => removeStation(station.id)}>Retirer</button>
                      </span>
                    </td>
                  </tr>
                  {link(station.id) && (
                    <tr>
                      <td colSpan={4} className="adm2-station-link">
                        <code className="adm2-link">{link(station.id)}</code>
                        <span className="adm2-actions">
                          <button type="button" className="adm2-button" onClick={() => copy(link(station.id) ?? "")}>Copier</button>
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
          « Nouveau lien » et « Retirer » ne changent rien avant l’enregistrement ; ensuite, l’ancien lien ne marche plus. Sur la tablette, <code>?station=off</code> retire le code.
        </p>
      </Fold>
    </section>
  );
}

const FIRST = 3;

export function OccupancyCard({ seats }: { seats: Seats }) {
  const { occupancy, occupancyError, refreshOccupancy, live, liveVideo, liveVoice, stationLabel } = seats;
  const [all, setAll] = useState(false);
  const today = Object.entries(occupancy?.today ?? {}).sort((a, b) => b[1] - a[1]);
  return (
    <section className="adm2-card" aria-labelledby="festival-occupancy">
      <div className="adm2-card-head">
        <h2 id="festival-occupancy">Occupation en direct</h2>
        <button type="button" className="adm2-button adm2-button-quiet" aria-label="Actualiser l’occupation" onClick={refreshOccupancy}>Actualiser</button>
      </div>
      {occupancyError ? (
        <p role="alert" className="adm2-notice adm2-notice-bad">Occupation indisponible ({occupancyError}). La fonction SQL est peut-être encore à appliquer.</p>
      ) : !occupancy ? <p className="adm2-help">Lecture de l’occupation…</p> : (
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
          <AmountBars title="Demandes d’aujourd’hui, par raison" color="var(--adm2-s7)" empty="Aucune demande comptée aujourd’hui."
            items={today.map(([reason, count]) => ({ key: reason, label: SEAT_REASONS[reason] ?? reason, value: count, text: String(count) }))} />
          <p className="adm2-help">Relu toutes les 10 secondes.</p>
        </>
      )}
    </section>
  );
}

export function SeatLimitsCard({ form }: { form: SettingForm }) {
  return (
    <SettingCard title="Places simultanées" help={<>
      Désactivé, rien ne change. Activé, la vidéo est réservée aux stations déclarées ; au-delà des places vidéo, l’appel part en voix ;
      au-delà des places voix, le joueur lit « La ligne de [personnage] est occupée ». Une conversation en cours n’est jamais coupée.
    </>}>
      <SettingField form={form} id="festival-limites-actives" path={["enabled"]} />
      <SettingField form={form} id="festival-places-video" path={["videoMax"]} />
      <SettingField form={form} id="festival-places-voix" path={["voiceMax"]} />
    </SettingCard>
  );
}

export function SeatDelays({ form }: { form: SettingForm }) {
  return (
    <Fold title="Délais des places" count={2} changed={form.count(["leaseSeconds"], ["stationStartsPer10Min"])}>
      <section className="adm2-card" aria-label="Délais des places">
        <SettingField form={form} id="festival-liberation" path={["leaseSeconds"]} />
        <SettingField form={form} id="festival-demarrages-station" path={["stationStartsPer10Min"]} />
      </section>
    </Fold>
  );
}
