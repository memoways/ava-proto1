import { useCallback, useState } from "react";
import { toast } from "sonner";
import { useUnsavedChanges } from "@/components/admin/unsaved/context";
import type { SaveDraft } from "@/components/admin/unsaved/draftOptions";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";
import { loadNewsletterSettingsFromDB, newsletterDefaults, saveNewsletterSettingsToDB, type NewsletterSettings } from "@/services/settingsService";

/** Draft of « Nouvelles de Gamiways », shared by the two admins. The screen calls `load`. */
export function useNewsletterSettings({ saveChanged }: { saveChanged?: SaveDraft<NewsletterSettings> } = {}) {
  const [settings, setSettings] = useState<NewsletterSettings>(newsletterDefaults);
  const [saved, setSaved] = useState<NewsletterSettings>(newsletterDefaults);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const value = await loadNewsletterSettingsFromDB();
    setSettings(value);
    setSaved(value);
  }, []);

  async function save() {
    setSaving(true);
    try {
      if (saveChanged) {
        const confirmed = await saveChanged(settings, saved);
        setSettings(confirmed);
        setSaved(confirmed);
      } else {
        await saveNewsletterSettingsToDB(settings);
        setSaved(settings);
      }
      toast.success("Réglage newsletter enregistré ✓");
    } catch (err) {
      return toastSaveError(err);
    } finally {
      setSaving(false);
    }
  }

  const dirty = JSON.stringify(settings) !== JSON.stringify(saved);
  useUnsavedChanges({ dirty, label: "Nouvelles de Gamiways", saving, save });

  return { settings, setSettings, saved, load, saving, save };
}
