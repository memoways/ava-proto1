import type { SettingForm } from "@/components/adminV2/settingForm";

/** Several settings objects edited on one page: one list of changes in the bar. */
export function joinForms(forms: readonly SettingForm[]): SettingForm {
  return {
    ...forms[0],
    changes: () => forms.flatMap((form) => form.changes()),
    undo: (path) => forms.find((form) => form.changed(path))?.undo(path),
    undoAll: () => forms.forEach((form) => form.undoAll()),
  };
}
