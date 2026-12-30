import type { CharacterKey } from "@/services/characterRegistry";
import avaImg from "@/assets/characters/ava.jpg";
import emmaImg from "@/assets/characters/emma.jpg";
import leoImg from "@/assets/characters/leo.jpg";
import maxImg from "@/assets/characters/max.jpg";

const FILM_PORTRAITS: Record<CharacterKey, string> = { max: maxImg, emma: emmaImg, ava: avaImg, leo: leoImg };

/**
 * The film portraits replace whatever had been uploaded in the admin before them (Ulrich, 30 December). An upload made
 * afterwards wins again: the upload service names each file with its time.
 */
const FILM_PORTRAITS_SINCE = 1798660787802;

export function shownPortrait(character: CharacterKey, uploaded?: string | null): string {
  if (!uploaded) return FILM_PORTRAITS[character];
  const at = /\/character-portraits\/[a-z]+\/(\d+)\./.exec(uploaded)?.[1];
  return at && Number(at) < FILM_PORTRAITS_SINCE ? FILM_PORTRAITS[character] : uploaded;
}
