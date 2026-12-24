import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useUnsavedChanges } from "@/components/admin/unsaved/context";
import type { SaveDraft } from "@/components/admin/unsaved/draftOptions";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";
import { getLocaleServices, loadLocaleServicesFromDB, saveLocaleServicesToDB, type LocaleServicesSettings, type Pronunciation } from "@/services/locale";

/** One term per line. */
export function parseLines(value: string): string[] {
  return value.split("\n").map((line) => line.trim()).filter(Boolean);
}

/** `écrit = prononcé`, one per line. */
export function parsePronunciations(value: string): Pronunciation[] {
  return parseLines(value).flatMap((line) => {
    const [written, ...rest] = line.split("=");
    const spoken = rest.join("=").trim();
    return written.trim() && spoken ? [{ written: written.trim(), spoken }] : [];
  });
}

export function formatPronunciations(list: readonly Pronunciation[]): string {
  return list.map(({ written, spoken }) => `${written} = ${spoken}`).join("\n");
}

/** How the game listens and speaks in each language, shared by the two admins. */
export function useLocaleServices({ saveChanged }: { saveChanged?: SaveDraft<LocaleServicesSettings> } = {}) {
  const [value, setValue] = useState<LocaleServicesSettings>(() => getLocaleServices());
  const [saved, setSaved] = useState<LocaleServicesSettings>(() => getLocaleServices());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    void loadLocaleServicesFromDB()
      .then((loaded) => { if (active) { setValue(loaded); setSaved(loaded); } })
      .catch((error) => { if (active) toastSaveError(error); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const dirty = useMemo(() => JSON.stringify(value) !== JSON.stringify(saved), [saved, value]);

  const save = async () => {
    setSaving(true);
    try {
      const confirmed = await (saveChanged ? saveChanged(value, saved) : saveLocaleServicesToDB(value));
      setValue(confirmed);
      setSaved(confirmed);
      toast.success("Écoute et voix enregistrées");
    } catch (error) {
      return toastSaveError(error);
    } finally {
      setSaving(false);
    }
  };

  useUnsavedChanges({ dirty: dirty && !loading, label: "Écoute et voix", saving, save });

  return { value, saved, setValue, loading, saving, dirty, save };
}
