/** What « Avatars vidéo » adds to the shared hook: both rows read or nothing, and no shared field saved without asking. */
import { AvatarSaveStopped, type AvatarSettingsGuards } from "@/components/admin/avatars/useStreamingAvatarSettings";
import type { Confirm } from "@/components/admin/unsaved/draftOptions";
import { changedFields, changedFieldsSaver, showValue, valueAt, type FieldNames } from "@/components/adminV2/settingForm";
import { supabase } from "@/integrations/supabase/client";
import { applySettingChanges, type SettingChange } from "@/services/adminSettingsRow";
import { getActiveEnvironment, resolveSettingRows, writeEnvironmentStorage, type EnvironmentId } from "@/services/environmentContext";
import { extractAvatarIdentity } from "@/services/streamingAvatar/avatarIdentity";
import { loadStreamingAvatarSettingsFromDB, normalizeStreamingAvatarSettings, STREAMING_AVATAR_SETTINGS_KEY } from "@/services/streamingAvatar/settings";
import type { StreamingAvatarSettings } from "@/services/streamingAvatar";

type Path = readonly string[];
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * The settings, or an error. The loader of the game never fails: without the base it answers from this browser's copy,
 * and without the production row it leaves the shared identifiers blank.
 */
export async function readAvatarSettings(): Promise<StreamingAvatarSettings> {
  const environment = getActiveEnvironment();
  const { data, error } = await supabase
    .from("admin_settings" as never)
    .select("environment_id,value")
    .eq("key", STREAMING_AVATAR_SETTINGS_KEY)
    .in("environment_id", environment === "prod" ? ["prod"] : [environment, "prod"]);
  if (error || !Array.isArray(data)) throw new Error("La base n’a pas répondu.");
  const rows = data as Array<{ environment_id: EnvironmentId; value: unknown }>;
  // Should the loader fail to read again, its fallback is then what was just read.
  const own = resolveSettingRows<unknown>(rows, environment, {}, (base, mine) => ({ ...(base as object), ...(mine as object) }));
  writeEnvironmentStorage(STREAMING_AVATAR_SETTINGS_KEY, JSON.stringify(own), environment);
  const value = await loadStreamingAvatarSettingsFromDB();
  const shared = rows.find((row) => row.environment_id === "prod")?.value as Partial<StreamingAvatarSettings> | undefined;
  if (environment !== "prod" && shared && !same(extractAvatarIdentity(value), extractAvatarIdentity(normalizeStreamingAvatarSettings(shared)))) {
    throw new Error("Les identifiants partagés n’ont pas pu être lus.");
  }
  return value;
}

/** Saved in the production row, whatever the environment. */
export const isSharedField = ([block, field]: Path) => field in (extractAvatarIdentity({ [block]: { [field]: "" } }).blocks[block] ?? {});

export function avatarGuards(names: FieldNames, ask: Confirm): AvatarSettingsGuards {
  const write = changedFieldsSaver<StreamingAvatarSettings>(STREAMING_AVATAR_SETTINGS_KEY, names);
  const label = ({ path }: SettingChange) => names.find(path)?.label ?? path.join(" › ");
  const list = (changes: readonly SettingChange[]) => changes.map((change) => `« ${label(change)} »`).join(", ");
  const shown = (path: Path, value: unknown) => (names.find(path)?.show ?? showValue)(value);

  /** The base now, or a stop when a colleague changed one of the same fields. */
  const reread = async (next: StreamingAvatarSettings, saved: StreamingAvatarSettings, changes: readonly SettingChange[]) => {
    const fresh = await readAvatarSettings();
    const clashes = changes.filter(({ path, value }) => !same(valueAt(fresh, path), valueAt(saved, path)) && !same(valueAt(fresh, path), value));
    if (clashes.length > 0) {
      throw new AvatarSaveStopped(
        `Rien n’a été enregistré : quelqu’un d’autre a changé entre-temps ${list(clashes)}. Votre saisie est gardée : comparez dans la barre du bas, puis enregistrez de nouveau pour la garder.`,
        fresh, applySettingChanges(fresh, changes),
      );
    }
    return fresh;
  };

  return {
    load: readAvatarSettings,
    confirm: async (next, saved) => {
      const changes = changedFields(saved, next);
      const shared = changes.filter(({ path }) => isSharedField(path));
      const fresh = await reread(next, saved, changes);
      if (getActiveEnvironment() === "prod" || shared.length === 0) return true;
      const yes = await ask({
        title: "Enregistrer pour tous les environnements, production comprise ?",
        text: `La production change aussitôt. ${shared.length > 1 ? `${shared.length} réglages partagés` : "1 réglage partagé"} : ${shared.map(({ path, value }) => `${names.find(path)?.label ?? path.join(" › ")} (${shown(path, valueAt(fresh, path))} → ${shown(path, value)})`).join(" ; ")}.`,
        action: "Enregistrer partout",
      });
      // The question can stay open for long: what it said must still be true.
      if (yes) await reread(next, saved, changes);
      return yes;
    },
    saveChanged: async (next, saved) => {
      try {
        return await write(next, saved);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        const changes = changedFields(saved, next);
        // Two rows are written, production first: say what is already there.
        const fresh = await readAvatarSettings().catch(() => null);
        if (!fresh) {
          if (/rien n.a été enregistré/i.test(message)) throw error;
          throw new AvatarSaveStopped(`Impossible de savoir si tout est enregistré : la base ne répond plus. Votre saisie est gardée, rechargez la page avant de continuer. (${message})`, saved, next);
        }
        const landed = changes.filter(({ path }) => !same(valueAt(fresh, path), valueAt(saved, path)));
        if (landed.length === 0) throw error;
        const missing = changes.filter((change) => !landed.includes(change));
        if (missing.length === 0) return fresh;
        throw new AvatarSaveStopped(
          `Enregistré en partie. Enregistré, production comprise : ${list(landed)}. Pas enregistré : ${list(missing)}. Cette saisie est gardée : enregistrez de nouveau. (${message})`,
          fresh, applySettingChanges(fresh, missing),
        );
      }
    },
  };
}
