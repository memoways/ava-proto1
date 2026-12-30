import { needsExperienceProof } from "@/services/characterOpening";
import type { RuntimeCharacter } from "@/types/conversationMemory";
import { useState } from "react";
import { toast } from "sonner";
import type { UnsavedSection } from "@/components/admin/unsaved/context";
import type { Confirm } from "@/components/admin/unsaved/draftOptions";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";
import { loadCharacterPublicationGaps } from "@/services/characterReadiness";
import { AVA_CHARACTER_REGISTRY, registeredCharacter } from "@/services/characterRegistry";
import {
  listCharacterRuntimeProfiles,
  updateCharacterRuntimeActivation,
  type CharacterRuntimeProfile,
} from "@/services/experienceOrchestration";

interface Options {
  /** Characters listed, in this order. */
  characters: readonly string[];
  /** Asked before a switch leaves its saved value; without it nothing is asked. */
  confirm?: Confirm;
  /** Each switch is saved on its own and the message names those that failed; without it one failure stands for all. */
  eachOnItsOwn?: boolean;
  /** Rejects when what the publication checks read is unreadable: their list, which would count it as missing, is then not shown. */
  readable?: (profiles: readonly CharacterRuntimeProfile[]) => Promise<unknown>;
}

const reason = (error: unknown) => (error as { message?: string } | null)?.message ?? String(error);

/** Which characters the player may call. Used by « Orchestration » and by « Personnages › Réglages ». */
export function useCharacterActivation({ characters, confirm, eachOnItsOwn, readable }: Options) {
  const [profiles, setProfiles] = useState<CharacterRuntimeProfile[]>([]);
  const [savedActivation, setSavedActivation] = useState<Record<string, boolean>>({});
  /** What each character lacks to be activated (`null`: checks unreadable). Switching on stays closed meanwhile. */
  const [gaps, setGaps] = useState<Record<string, string[] | null>>({});
  const [saving, setSaving] = useState(false);

  const read = async () => (await listCharacterRuntimeProfiles())
    .filter((profile) => characters.includes(profile.character_key))
    .sort((a, b) => characters.indexOf(a.character_key) - characters.indexOf(b.character_key));

  const readGaps = async (next: CharacterRuntimeProfile[]): Promise<Record<string, string[] | null>> => {
    const [found, trusted] = await Promise.all([
      loadCharacterPublicationGaps(next),
      readable ? readable(next).then(() => true, () => false) : true,
    ]);
    return trusted ? found : Object.fromEntries(next.map((profile) => [profile.character_key, null]));
  };

  /** Shows the profiles just read, then checks what each one lacks. */
  const show = (next: CharacterRuntimeProfile[]) => {
    setProfiles(next);
    setSavedActivation(Object.fromEntries(next.map((profile) => [profile.id, profile.enabled])));
    void readGaps(next).then(setGaps);
  };

  /** Checks again after a profile was saved; the switches moved on screen stay as they are. */
  const recheck = async () => {
    try {
      setGaps(await readGaps(await read()));
    } catch {
      setGaps(Object.fromEntries(characters.map((key) => [key, null])));
    }
  };

  const saveEach = async (changed: CharacterRuntimeProfile[]) => {
    const answers = await Promise.allSettled(changed.map((profile) => updateCharacterRuntimeActivation(profile.id, profile.enabled)));
    const done = changed.filter((_, index) => answers[index].status === "fulfilled");
    setSavedActivation((current) => ({ ...current, ...Object.fromEntries(done.map((profile) => [profile.id, profile.enabled])) }));
    const failed = answers.flatMap((answer, index) => (answer.status === "rejected" ? [{ name: changed[index].display_name, error: answer.reason }] : []));
    if (failed.length === 0) return void toast.success("Personnages actifs enregistrés");
    if (done.length === 0) return toastSaveError(failed[0].error);
    toast.error(`Enregistrement incomplet. ${done.map((profile) => `${profile.display_name} est maintenant ${profile.enabled ? "actif" : "inactif"}`).join(", ")}. Pas enregistré : ${failed.map(({ name, error }) => `${name} (${reason(error)})`).join(", ")}.`, { duration: 12_000 });
    return false;
  };

  const save = async () => {
    const changed = profiles.filter((profile) => savedActivation[profile.id] !== profile.enabled);
    if (!changed.length) return;
    setSaving(true);
    try {
      if (eachOnItsOwn) return await saveEach(changed);
      await Promise.all(changed.map((profile) => updateCharacterRuntimeActivation(profile.id, profile.enabled)));
      setSavedActivation(Object.fromEntries(profiles.map((profile) => [profile.id, profile.enabled])));
      toast.success("Personnages actifs enregistrés");
    } catch (error) {
      return toastSaveError(error);
    } finally {
      setSaving(false);
    }
  };

  const setEnabled = async (profile: CharacterRuntimeProfile, enabled: boolean) => {
    if (confirm && enabled !== savedActivation[profile.id] && !(await confirm(enabled ? {
      title: `Ouvrir les appels vers ${profile.display_name} ?`,
      text: needsExperienceProof(profile.character_key as RuntimeCharacter)
        ? "Les joueurs de cet environnement pourront l’appeler si la version publiée du Game Master le propose aussi."
        : "Dès l’enregistrement, les joueurs de cet environnement peuvent l’appeler.",
      action: "Ouvrir les appels",
    } : {
      title: `Fermer les appels vers ${profile.display_name} ?`,
      text: "Dès l’enregistrement, plus personne ne peut l’appeler dans cet environnement.",
      action: "Fermer les appels",
    }))) return;
    setProfiles((current) => current.map((candidate) => candidate.id === profile.id ? { ...candidate, enabled } : candidate));
  };

  const activationChanged = profiles.some((profile) => savedActivation[profile.id] !== profile.enabled);
  const unsaved: UnsavedSection = { dirty: activationChanged, label: "Orchestration : personnages actifs", saving, save };

  return { profiles, savedActivation, gaps, saving, activationChanged, read, show, recheck, save, setEnabled, unsaved };
}

/** Why a character cannot be switched on, in words; `null` when nothing prevents it. */
export function activationBlock(missing: string[] | null | undefined): string | null {
  if (missing === undefined) return "Vérification en cours…";
  if (missing === null) return "Contrôles illisibles : activation fermée.";
  return missing.length > 0 ? `Manque : ${missing.join(", ")}` : null;
}

/** The game does not offer this character yet, whatever its profile says. */
export const closedInGame = (characterKey: string) => registeredCharacter(AVA_CHARACTER_REGISTRY, characterKey)?.availability !== "active";
