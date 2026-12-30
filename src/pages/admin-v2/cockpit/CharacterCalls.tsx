import { useCallback } from "react";
import { Link } from "react-router-dom";
import { useRead } from "@/components/adminV2/useRead";
import { adminTabPath } from "@/services/adminNavigation";
import type { ConcurrencyLimits } from "@/services/conversationSeats";
import { DEVICE_CLASSES, DEVICE_CLASS_LABELS } from "@/services/deviceClass";
import { videoProviderLabel } from "@/services/avatarVideoReading";
import type { SettingCharacter } from "@/services/characterSettings";
import { reason, type Played } from "../devices/DeviceResult";
import { notCallable, stationOfThisBrowser } from "./callReads";
import type { CharacterState } from "./cockpitReads";

/** One line per character, one column per device: video or voice, with the reason, and where to change it. */
export function CharacterCalls({ characters, ready, listed, played, forced }: {
  characters: readonly CharacterState[];
  ready: Record<string, boolean>;
  listed: readonly string[];
  played: Played;
  /** Everyone is on voice for this reason. */
  forced: string | null;
}) {
  return (
    <div className="adm2-table-scroll">
      <table className="adm2-table" aria-label="Appel par personnage et par appareil">
        <thead><tr><th scope="col">Personnage</th>{DEVICE_CLASSES.map((device) => <th key={device} scope="col">{DEVICE_CLASS_LABELS[device]}</th>)}</tr></thead>
        <tbody>
          {characters.map((character) => {
            const closed = notCallable(character, ready[character.key] === true, listed);
            return (
              <tr key={character.key} data-testid={`calls-${character.key}`}>
                <th scope="row">{character.name}</th>
                {closed ? (
                  <td colSpan={DEVICE_CLASSES.length}>
                    <span className="adm2-tag adm2-tag-watch">Pas appelable</span>
                    <p className="adm2-help">{closed} <Link className="adm2-link" to={adminTabPath("character-runtime")}>Voir</Link></p>
                  </td>
                ) : DEVICE_CLASSES.map((device) => {
                  const voice = played(device, character.key as SettingCharacter);
                  const video = voice.output !== "tts";
                  const why = video && forced ? { text: forced, tab: "festival" } : reason(voice);
                  return (
                    <td key={device}>
                      <strong>{video && !forced ? `Vidéo ${videoProviderLabel(voice.avatarProvider)}` : "Voix seule"}</strong>
                      <p className="adm2-help">Car {why.text}.{why.tab ? <> <Link className="adm2-link" to={adminTabPath(why.tab)}>Voir</Link></> : null}</p>
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** With counted places, video only goes to declared stations: a test call from another computer is in voice. */
export function StationNotice({ limits }: { limits: ConcurrencyLimits }) {
  const { value } = useRead(useCallback(() => stationOfThisBrowser(limits).then((label) => ({ label })), [limits]));
  return (
    <div role="status" className="adm2-notice">
      <p><strong>Places limitées : la vidéo ne va qu’aux stations déclarées</strong> (déclarées : {limits.stations.length} ; appels vidéo en même temps : {limits.videoMax}). Partout ailleurs, les « Vidéo » ci-dessous sont en voix.</p>
      <p>
        {!value ? "Lecture de ce navigateur…" : value.label
          ? `Ce navigateur est la station « ${value.label} » : ses appels peuvent être en vidéo.`
          : "Ce navigateur n’est pas une station : vos appels d’essai d’ici sont en voix. Pour les avoir en vidéo, éteignez les places limitées ou ouvrez ici le lien d’une station."}
        {" "}<Link className="adm2-link" to={adminTabPath("festival")}>Places</Link>
      </p>
    </div>
  );
}
