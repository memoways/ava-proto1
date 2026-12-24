import { useMemo } from "react";
import { useGameMasterVersions } from "@/components/admin/gm/useGameMasterVersions";
import { useFieldNames, useSettingForm } from "@/components/adminV2/settingForm";
import { useHoldPage } from "@/components/adminV2/useHoldPage";
import { useConfirm } from "@/components/adminV2/useConfirm";
import { useAdminEnvironment } from "@/contexts/AdminEnvironmentContext";
import { ENVIRONMENTS } from "@/services/environmentContext";
import { gmFieldName } from "./gmFields";

/** The version of the Game Master, edited by three pages: Game Master, Attitude et parole, Réglages (list of characters). */
export function useSharedGmDraft() {
  const { confirm, dialog } = useConfirm();
  const { environmentId } = useAdminEnvironment();
  const environmentLabel = ENVIRONMENTS.find((env) => env.id === environmentId)?.label ?? environmentId;
  const names = useFieldNames();
  const shared = useMemo(() => ({ confirm, environmentLabel, nameOf: gmFieldName }), [confirm, environmentLabel]);
  const gm = useGameMasterVersions({ shared });
  // Rereading replaces the draft. The first reading has nothing to replace: the rest of the page stays usable.
  useHoldPage(gm.loading && gm.versions.length > 0);
  const form = useSettingForm({ value: gm.draft, saved: gm.saved, setValue: gm.setDraft, names });
  return {
    gm, form, confirm, dialog, environmentLabel,
    locked: gm.selected?.status !== "draft",
    published: gm.versions.find((version) => version.status === "published") ?? null,
    /** Newest draft, to be opened rather than created again. */
    openDraft: gm.versions.find((version) => version.status === "draft") ?? null,
  };
}

export type SharedGmDraft = ReturnType<typeof useSharedGmDraft>;
