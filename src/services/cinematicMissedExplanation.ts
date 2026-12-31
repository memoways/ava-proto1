/**
 * Cinematics-souvenirs lot 4: on a « il en manquait une ici » card, say whether the cinematic exists and was set
 * aside (and why), or does not exist and is to be made. Ulrich, 12 Dec 2026: « est-ce que la cinématique telle
 * qu'elle aurait pu être là n'existe pas ? ou elle existe mais n'a pas été trouvée pour une raison X, Y, Z ».
 * Read from the turn journal (`experience_events`) and the video catalogue; written in production words.
 */

/** One journal line of a turn, reduced to what the explanation reads. */
export interface MissedTurnEvent {
  sessionId: string;
  turnIndex: number | null;
  eventType: string;
  blockedReason: string | null;
  videoId: string | null;
  stage: string | null;
  startMissing: string | null;
  /** Why the general image allowed over a moment told did not come (`overlay_selection_none`…). */
  generalImage?: string | null;
  guardReasons: Record<string, number> | null;
  rules: { lastVideoTurn?: number | null; minTurnsBetween?: number | null; minTurnsBeforeFirst?: number | null } | null;
  /** Souvenirs given to the character this turn (`memoryLink.refs`, present when « Montrer le souvenir raconté » was on). */
  memoryRefs: string[] | null;
}

export interface MissedCatalogVideo {
  id: string;
  title: string;
  nature?: string | null;
  memory_refs?: readonly string[] | null;
}

export type MissedVerdict = "exists_not_loaded" | "exists_set_aside" | "to_create" | "no_trace";

export interface MissedExplanation {
  verdict: MissedVerdict;
  /** One sentence for the card's first line. */
  headline: string;
  /** Why nothing was shown at this turn. */
  choice: string;
  /** One line per souvenir given to the character (three at most). */
  souvenirs: string[];
}

const MAX_SOUVENIRS = 3;

function refLabel(ref: string): string {
  const [who, moment] = ref.includes(":") ? ref.split(":", 2) : ["", ref];
  return who ? `${moment} (${who.charAt(0).toUpperCase()}${who.slice(1)})` : moment;
}

function quoted(title: string | undefined | null): string {
  return title ? `« ${title} »` : "une vidéo sans titre";
}

/** Pure: why nothing was shown at this turn, from its journal lines (and the next turn's). */
function choiceLine(turn: readonly MissedTurnEvent[], next: readonly MissedTurnEvent[], titles: ReadonlyMap<string, string>):
  { line: string; kind: "not_loaded" | "set_aside" | "none" | "played" } {
  const notLoaded = turn.find((event) => event.blockedReason === "transition_cancelled" && event.videoId
    && (event.startMissing === "media" || event.startMissing === "media_and_voice" || event.stage === "overlay_waiting"));
  if (notLoaded?.videoId) {
    const later = next.some((event) => event.eventType === "cinematic_played" && event.videoId === notLoaded.videoId);
    return { kind: "not_loaded", line: `${quoted(titles.get(notLoaded.videoId))} avait été choisie, mais elle n'a pas eu le temps de se charger`
      + (later ? " : elle est arrivée au tour suivant." : " : elle n'a pas été montrée.") };
  }
  const played = turn.find((event) => event.eventType === "cinematic_played" && event.videoId);
  if (played?.videoId) return { kind: "played", line: `${quoted(titles.get(played.videoId))} a été montrée à ce tour.` };
  const blocked = turn.find((event) => event.eventType === "cinematic_blocked" && event.blockedReason);
  const reason = blocked?.blockedReason ?? null;
  if (!blocked || !reason) return { kind: "none", line: "Aucune trace de choix pour ce tour dans le journal." };
  if (reason === "overlay_no_allowed_video" || reason === "cinematic_cooldown" || reason === "cinematic_limit_reached") {
    const reasons = blocked.guardReasons ?? {};
    if ((reasons.cinematic_limit_reached ?? 0) > 0 || reason === "cinematic_limit_reached") {
      return { kind: "set_aside", line: "Le nombre maximum de cinématiques de l'appel était atteint." };
    }
    if ((reasons.unseen_extracts_first ?? 0) > 0) return { kind: "set_aside", line: "Film pas vu : les cinématiques attendaient qu'un extrait de plus soit montré." };
    if ((reasons.unseen_after_video ?? 0) > 0) return { kind: "set_aside", line: "Film pas vu : trop près de la vidéo précédente." };
    if ((reasons.cinematic_cooldown ?? 0) > 0 || reason === "cinematic_cooldown") {
      const last = blocked.rules?.lastVideoTurn;
      const between = blocked.rules?.minTurnsBetween;
      return { kind: "set_aside", line: last != null && between != null
        ? `L'espacement gardait ce tour libre : dernière cinématique au tour ${last}, ${between} tours d'écart demandés.`
        : "L'espacement gardait ce tour libre (trop tôt dans l'appel ou trop près de la précédente)." };
    }
    return { kind: "set_aside", line: "Aucune cinématique n'était permise pour ce personnage à ce moment." };
  }
  if (reason.startsWith("overlay_selection_") || reason === "overlay_memory_link_refused") {
    return { kind: "set_aside", line: "Le choix automatique n'a trouvé aucune cinématique assez proche de ce que disait le personnage." };
  }
  // A present state or the fallback let a general image come, and none did: its own cause is in `generalImage`.
  if (reason === "overlay_told_moment_no_image" && blocked.generalImage) {
    return { kind: "set_aside", line: "Le moment raconté n'avait aucune vidéo à montrer, et aucune image générale n'est venue." };
  }
  if (reason === "overlay_told_moment_no_image") {
    return { kind: "set_aside", line: "Le moment raconté n'avait aucune vidéo à montrer, et une image générale ne vient pas pendant un récit." };
  }
  if (reason === "overlay_told_moment_unknown") {
    return { kind: "set_aside", line: "L'app n'a pas su reconnaître le moment raconté : dans le doute, aucune image générale." };
  }
  if (reason === "overlay_cinematic_playing") return { kind: "set_aside", line: "La cinématique précédente jouait encore." };
  if (reason === "overlay_reply_too_short" || reason === "overlay_reply_over") {
    return { kind: "set_aside", line: "La réplique était trop courte pour montrer une vidéo." };
  }
  if (reason === "overlay_extract_priority") return { kind: "set_aside", line: "Un extrait du film est passé devant." };
  if (reason === "transition_cancelled") {
    return { kind: "set_aside", line: `${quoted(blocked.videoId ? titles.get(blocked.videoId) : null)} avait été choisie, puis annulée avant d'apparaître.` };
  }
  return { kind: "set_aside", line: "Une règle de jeu a gardé ce tour sans cinématique." };
}

/** Pure: the explanation of a missed moment. `events` are the session's journal lines (any order). */
export function explainMissedMoment(input: {
  sessionId: string;
  turnIndex: number | null;
  events: readonly MissedTurnEvent[];
  catalog: readonly MissedCatalogVideo[];
}): MissedExplanation | null {
  if (input.turnIndex == null) return null;
  const titles = new Map(input.catalog.map((video) => [video.id, video.title]));
  const ofSession = input.events.filter((event) => event.sessionId === input.sessionId);
  const turn = ofSession.filter((event) => event.turnIndex === input.turnIndex);
  const next = ofSession.filter((event) => event.turnIndex === input.turnIndex! + 1);
  const choice = choiceLine(turn, next, titles);
  const refs = turn.find((event) => event.memoryRefs?.length)?.memoryRefs ?? null;
  const souvenirs: string[] = [];
  let cinematicExists = false;
  let toCreate = false;
  for (const ref of (refs ?? []).slice(0, MAX_SOUVENIRS)) {
    const carrying = input.catalog.filter((video) => (video.memory_refs ?? []).includes(ref));
    const cinematics = carrying.filter((video) => video.nature !== "extract");
    const extracts = carrying.filter((video) => video.nature === "extract");
    if (cinematics.length) {
      cinematicExists = true;
      souvenirs.push(`Souvenir ${refLabel(ref)} : la cinématique existe, ${cinematics.map((video) => quoted(video.title)).join(", ")}`
        + (extracts.length ? ` ; aussi en extrait du film, ${extracts.map((video) => quoted(video.title)).join(", ")}.` : "."));
    } else if (extracts.length) {
      toCreate = true;
      souvenirs.push(`Souvenir ${refLabel(ref)} : seulement un extrait du film, ${extracts.map((video) => quoted(video.title)).join(", ")} ; `
        + "les extraits ne passent pas comme cinématiques : cinématique à créer.");
    } else {
      toCreate = true;
      souvenirs.push(`Souvenir ${refLabel(ref)} : aucune vidéo ne le montre : cinématique à créer.`);
    }
  }
  if (!refs) souvenirs.push("Souvenirs du tour inconnus : « Montrer le souvenir raconté » était éteint pendant l'appel.");
  if (choice.kind === "not_loaded") {
    return { verdict: "exists_not_loaded", headline: "Elle existe et avait été choisie : elle est arrivée trop tard.", choice: choice.line, souvenirs };
  }
  if (choice.kind === "none" && !refs) return { verdict: "no_trace", headline: "Pas assez de traces pour savoir.", choice: choice.line, souvenirs };
  if (cinematicExists) {
    return { verdict: "exists_set_aside", headline: "Une cinématique existe pour ce moment, mais elle a été écartée.", choice: choice.line, souvenirs };
  }
  if (toCreate) return { verdict: "to_create", headline: "Aucune cinématique ne montre ce moment : à créer.", choice: choice.line, souvenirs };
  return { verdict: "no_trace", headline: "Pas assez de traces pour savoir.", choice: choice.line, souvenirs };
}
