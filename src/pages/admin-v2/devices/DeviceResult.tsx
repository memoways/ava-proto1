import { Link } from "react-router-dom";
import { adminTabPath } from "@/services/adminNavigation";
import { displayNameForCharacter } from "@/services/characterRegistry";
import type { SettingCharacter } from "@/services/characterSettings";
import type { DeviceClass } from "@/services/deviceClass";
import { VOICE_CHARACTERS } from "@/services/deviceServices";
import type { EffectiveVoice } from "@/services/effectiveVoice";
import type { OutputMode } from "@/services/streamingAvatar";

export type Played = (device: DeviceClass, character: SettingCharacter) => EffectiveVoice;

/** Why this character is on video or on voice on this device, and where to change it. */
export function reason({ output, outputReason }: EffectiveVoice): { text: string; tab?: string } {
  switch (outputReason) {
    case "device_smartphone": return { text: "cet appareil est réglé sur voix" };
    case "device_settings": return { text: output === "tts" ? "cet appareil est réglé sur voix" : "cet appareil est réglé sur vidéo" };
    case "character_link": return { text: "sa fiche lui donne un service vidéo", tab: "character-runtime" };
    case "character_no_video": return { text: "« Pas de vidéo » est choisi pour ce personnage", tab: "character-runtime" };
    case "character_voice_only": return { text: "aucun service vidéo n’est choisi pour ce personnage", tab: "character-runtime" };
    case "seat_voice": return { text: "aucune place vidéo n’est libre", tab: "festival" };
    default: return { text: output === "tts" ? "la vidéo est coupée pour tous les personnages" : "la vidéo est ouverte pour tous" };
  }
}

const OUTPUT_WORDS: Record<OutputMode, string> = { tts: "Voix seule", streaming_avatar: "Vidéo" };

/** What a player gets on this device, and why. `forced`: everyone is on voice for this reason. */
export function DeviceResult({ device, played, forced }: { device: DeviceClass; played: Played; forced?: string | null }) {
  const results = VOICE_CHARACTERS.map((character) => ({ character, voice: played(device, character) }));
  const [first] = results;
  const alike = results.every(({ voice }) => voice.output === first.voice.output);
  const reasons = results.map(({ character, voice }) => ({ character, ...reason(voice) }));
  const sameReason = reasons.every(({ text }) => text === reasons[0].text);
  const videoAsked = results.some(({ voice }) => voice.output !== "tts");
  return (
    <div className="adm2-result" data-testid={`device-result-${device}`}>
      {forced && videoAsked ? (
        <><p className="adm2-result-word">{OUTPUT_WORDS.tts}</p><p className="adm2-help">Car {forced}. <Link className="adm2-link" to={adminTabPath("festival")}>Voir</Link></p></>
      ) : (
        <>
          <p className="adm2-result-word">{alike ? OUTPUT_WORDS[first.voice.output] : results.map(({ character, voice }) => `${displayNameForCharacter(character)} : ${OUTPUT_WORDS[voice.output].toLowerCase()}`).join(", ")}</p>
          {(sameReason ? reasons.slice(0, 1) : reasons).map(({ character, text, tab }) => (
            <p key={character} className="adm2-help">
              {sameReason ? "Car " : `${displayNameForCharacter(character)} : `}{text}.{tab ? <> <Link className="adm2-link" to={adminTabPath(tab)}>Voir</Link></> : null}
            </p>
          ))}
        </>
      )}
    </div>
  );
}
