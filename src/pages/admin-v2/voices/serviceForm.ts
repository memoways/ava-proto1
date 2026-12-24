import { useLayoutEffect, useMemo, useState } from "react";
import { useServiceDraft, type ServiceSource } from "@/components/admin/voices/useServiceDraft";
import { changedFieldsSaver, showValue, useFieldNames, useSettingForm, type SettingForm } from "@/components/adminV2/settingForm";
import { getGradiumVoiceTuning, type GradiumSettings } from "@/services/tts/providerSettings";

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Draft of one service and its form: only the changed fields are saved. */
export function useServiceForm<T extends object>(source: ServiceSource<T>) {
  const names = useFieldNames();
  const [saveChanged] = useState(() => changedFieldsSaver<T>(source.key, names));
  const draft = useServiceDraft(source, { saveChanged });
  const form = useSettingForm({ value: draft.settings, saved: draft.saved, setValue: draft.setSettings, names });
  return { draft, form, names };
}

/** Names the values a page keeps without a field: a ready-made setting or a return to defaults may change them. */
export function useNames(form: SettingForm, service: string, labels: Readonly<Record<string, string>>) {
  useLayoutEffect(() => {
    for (const [name, label] of Object.entries(labels)) form.names.set([name], { label: `${label} (${service})`, show: showValue });
  });
}

/** Every listed character with its complete tuning: without its own block, it follows the common values. */
export const withTunings = (settings: GradiumSettings, keys: readonly string[]): GradiumSettings => ({
  ...settings,
  byCharacter: { ...settings.byCharacter, ...Object.fromEntries(keys.map((key) => [key, getGradiumVoiceTuning(settings, key)])) },
});

/** Back to what is stored: a character left as it was keeps its stored block, or none; a changed one gets its whole block. */
export function withoutUntouched(next: GradiumSettings, saved: GradiumSettings, keys: readonly string[]): GradiumSettings {
  const byCharacter = { ...next.byCharacter };
  for (const key of keys) {
    if (!same(getGradiumVoiceTuning(next, key), getGradiumVoiceTuning(saved, key))) continue;
    if (saved.byCharacter[key] === undefined) delete byCharacter[key];
    else byCharacter[key] = saved.byCharacter[key];
  }
  return { ...next, byCharacter };
}

export function useGradiumForm(source: ServiceSource<GradiumSettings>, keys: readonly string[]) {
  const { draft, names } = useServiceForm(source);
  const { settings, saved, setSettings } = draft;
  const value = useMemo(() => withTunings(settings, keys), [settings, keys]);
  const before = useMemo(() => withTunings(saved, keys), [saved, keys]);
  const form = useSettingForm({
    value, saved: before, names,
    setValue: (update) => setSettings((current) => withoutUntouched(update(withTunings(current, keys)), saved, keys)),
  });
  return { draft, form };
}

/** One list of changes for services whose fields have the same names: each path starts with its service. */
export function joinServiceForms(forms: Readonly<Record<string, SettingForm>>): SettingForm {
  const all = Object.entries(forms);
  return {
    ...all[0][1],
    changes: () => all.flatMap(([service, form]) => form.changes().map((change) => ({ ...change, path: [service, ...change.path] }))),
    undo: ([service, ...path]) => forms[service]?.undo(path),
    undoAll: () => all.forEach(([, form]) => form.undoAll()),
  };
}
