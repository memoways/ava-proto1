import { useState } from "react";
import type { Confirm } from "@/components/admin/unsaved/draftOptions";
import { useVideoCatalogue, type CatalogueScope } from "@/components/admin/video/useVideoCatalogue";
import { useVideoDrafts, videoKey } from "@/components/admin/video/useVideoDrafts";
import { useSettingForm, type FieldNames } from "@/components/adminV2/settingForm";

/** The catalogue of a page: one video open at a time, the drafts of all of them. */
export function useCataloguePage(scope: CatalogueScope, confirm: Confirm, names: FieldNames) {
  const catalogue = useVideoCatalogue({ scope, confirm, fullWarnings: true });
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [playingKey, setPlayingKey] = useState<string | null>(null);
  const drafts = useVideoDrafts(catalogue, openKey);
  const form = useSettingForm({ value: drafts.value, saved: drafts.saved, setValue: drafts.setValue, names });
  const open = (key: string | null, play = false) => {
    setOpenKey(key);
    setPlayingKey(play ? key : null);
  };
  const listed = catalogue.listTriggers((video) => videoKey(video) === openKey || drafts.isChanged(videoKey(video)));
  const shown = new Set(listed.map(videoKey));
  return {
    catalogue, drafts, form, names, confirm, openKey, playingKey, open, listed,
    /** Before a first reading, no figure is shown. */
    read: catalogue.triggers.length > 0 || (!catalogue.loading && !catalogue.loadError),
    /** Changed sheets whose video is not in this list any more. */
    outside: drafts.dirtyKeys.filter((key) => !shown.has(key)),
  };
}
export type CataloguePage = ReturnType<typeof useCataloguePage>;
