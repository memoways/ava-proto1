import { useCallback, useState } from "react";
import { useReferenceLines } from "@/components/admin/characters/useReferenceLines";
import { changedFieldsSaver, useFieldNames, useSettingForm } from "@/components/adminV2/settingForm";
import { useRead } from "@/components/adminV2/useRead";
import { REFERENCE_LINES_KEY, type ReferenceLinesSettings } from "@/services/characterReferenceLines";
import { checkSettingsReadable } from "../cockpit/cockpitReads";

/** Its own settings object: saved apart from the lengths and from the Game Master version. */
export function useReferenceCard() {
  const names = useFieldNames();
  const [saveChanged] = useState(() => changedFieldsSaver<ReferenceLinesSettings>(REFERENCE_LINES_KEY, names));
  const lines = useReferenceLines({ saveChanged });
  const { load } = lines;
  const read = useRead(useCallback(async () => {
    await checkSettingsReadable();
    await load();
    return true;
  }, [load]));
  const form = useSettingForm({ value: lines.settings, saved: lines.saved, setValue: lines.setSettings, names });
  return { form, lines, read };
}
