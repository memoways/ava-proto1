/** What « Festival & places » adds to the shared hooks: a reading that says when it failed, and a question before a save with consequences. */
import type { Confirm, SaveDraft } from "@/components/admin/unsaved/draftOptions";
import { changedFieldsSaver, type FieldNames } from "@/components/adminV2/settingForm";
import { supabase } from "@/integrations/supabase/client";
import { CONCURRENCY_LIMITS_KEY, normalizeConcurrencyLimits, type ConcurrencyLimits, type StationEntry } from "@/services/conversationSeats";
import { getActiveEnvironment } from "@/services/environmentContext";

/** The seats as the game reads them (own row, else production), or an error: never this browser's copy. */
export async function readLimits(): Promise<ConcurrencyLimits> {
  const environment = getActiveEnvironment();
  const { data, error } = await supabase
    .from("admin_settings" as never)
    .select("environment_id,value")
    .eq("key", CONCURRENCY_LIMITS_KEY)
    .in("environment_id", environment === "prod" ? ["prod"] : [environment, "prod"]);
  if (error || !Array.isArray(data)) throw new Error(error?.message ?? "la base n’a pas répondu");
  const rows = data as Array<{ environment_id: string; value: unknown }>;
  return normalizeConcurrencyLimits((rows.find((row) => row.environment_id === environment) ?? rows.find((row) => row.environment_id === "prod"))?.value);
}

/** Stations in words. The start of the code tells a new link from the old one, without giving the link. */
export const showStations = (value: unknown): string => {
  const stations = Array.isArray(value) ? value as StationEntry[] : [];
  return stations.length === 0 ? "aucune" : stations.map(({ label, codeHash }) => `${label || "sans nom"} (lien ${codeHash.slice(0, 4)})`).join(", ");
};

/** What a save of the seats does to the tablets and the players, besides changing a number. */
export function seatConsequences(saved: ConcurrencyLimits, next: ConcurrencyLimits): string[] {
  const now = new Map(next.stations.map((station) => [station.id, station]));
  const stations = saved.stations.flatMap((station) => {
    const kept = now.get(station.id);
    if (!kept) return [`« ${station.label} » n’a plus droit à la vidéo et son lien ne marche plus.`];
    return kept.codeHash === station.codeHash ? [] : [`L’ancien lien de « ${station.label} » ne marche plus : la tablette doit ouvrir le nouveau.`];
  });
  if (next.enabled === saved.enabled) return stations;
  if (!next.enabled) return ["Les places ne sont plus limitées : tout le monde peut avoir la vidéo.", ...stations];
  return [next.stations.length === 0
    ? "Les places sont limitées et aucune station n’est déclarée : plus personne n’a la vidéo."
    : "La vidéo est réservée aux stations : les autres appels passent en voix.", ...stations];
}

interface Merged {
  stations: StationEntry[];
  /** Stations put back although a colleague removed them. */
  restored: StationEntry[];
  /** Same thing changed on both sides, with the colleague's value. */
  conflicts: string[];
}

/** The stations of this page laid on those of the base, one by one: what a colleague did to another station is kept. */
export function mergeStations(saved: readonly StationEntry[], mine: readonly StationEntry[], theirs: readonly StationEntry[]): Merged {
  const by = (stations: readonly StationEntry[]) => new Map(stations.map((station) => [station.id, station]));
  const [before, typed, now] = [by(saved), by(mine), by(theirs)];
  const conflicts: string[] = [];
  const stations = theirs.flatMap((their) => {
    const base = before.get(their.id), my = typed.get(their.id);
    if (!base) return [their];
    if (!my) return [];
    const pick = (field: "label" | "codeHash") => {
      if (my[field] === base[field]) return their[field];
      if (their[field] !== base[field] && their[field] !== my[field]) conflicts.push(`${their.id}.${field}=${their[field]}`);
      return my[field];
    };
    return [{ ...their, label: pick("label"), codeHash: pick("codeHash") }];
  });
  const restored = mine.filter((my) => {
    const base = before.get(my.id);
    return base && !now.has(my.id) && (my.label !== base.label || my.codeHash !== base.codeHash);
  });
  stations.push(...restored);
  const used = new Set([...saved, ...mine, ...theirs].map(({ id }) => id));
  for (const my of mine) {
    if (before.has(my.id)) continue;
    const their = now.get(my.id);
    if (!their) { stations.push(my); continue; }
    if (their.codeHash === my.codeHash) continue;
    // Both added « s3 »: two tablets, so two stations.
    let n = 1;
    while (used.has(`s${n}`)) n += 1;
    used.add(`s${n}`);
    stations.push({ ...my, id: `s${n}`, label: my.label === `Station ${my.id.slice(1)}` ? `Station ${n}` : my.label });
  }
  return { stations, restored, conflicts };
}

export function limitsSaver(names: FieldNames, confirm: Confirm): SaveDraft<ConcurrencyLimits> {
  const save = changedFieldsSaver<ConcurrencyLimits>(CONCURRENCY_LIMITS_KEY, names);
  let told = "";
  return async (next, saved) => {
    const fresh = await readLimits();
    const { stations, restored, conflicts } = mergeStations(saved.stations, next.stations, fresh.stations);
    if (conflicts.length > 0 && told !== conflicts.join()) {
      told = conflicts.join();
      throw new Error(`quelqu’un d’autre a changé entre-temps Stations (maintenant : ${showStations(fresh.stations)}). Votre saisie est gardée. Enregistrer de nouveau remplace sa valeur par la vôtre.`);
    }
    const typed = Object.fromEntries(Object.entries(next).filter(([key, value]) => key !== "stations" && value !== saved[key as keyof ConcurrencyLimits]));
    const result: ConcurrencyLimits = { ...fresh, ...typed, stations };
    if (JSON.stringify(result) === JSON.stringify(fresh)) return fresh;
    const effects = [...seatConsequences(fresh, result), ...restored.map(({ label }) => `« ${label} », retirée entre-temps par quelqu’un d’autre, est remise.`)];
    if (effects.length > 0 && !(await confirm({ title: "Enregistrer les places et les stations ?", text: `${effects.join(" ")} Les conversations en cours ne sont pas coupées.`, action: "Enregistrer" }))) {
      throw new Error("vous avez annulé, vos changements restent sur la page");
    }
    // The other fields still go with the value this page showed, so that a colleague's change of them is told.
    const value = await save({ ...next, stations }, { ...saved, stations: fresh.stations });
    told = "";
    return value;
  };
}
