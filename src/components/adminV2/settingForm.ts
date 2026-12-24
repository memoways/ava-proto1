import type { CharacterEntries } from "@/components/admin/characters/preparedCharacters";
import { useMemo, useRef } from "react";
import { toast } from "sonner";
import type { SaveDraft } from "@/components/admin/unsaved/draftOptions";
import { applySettingChanges, saveAdminSettingChanges, SettingMoved, type SettingChange } from "@/services/adminSettingsRow";

type Path = readonly string[];
const isRecord = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const keyOf = (path: Path) => path.join("\u0000");

export const valueAt = (value: unknown, path: Path) => path.reduce<unknown>((current, step) => (isRecord(current) ? current[step] : undefined), value);

/** Fields that differ, the smallest possible: a list, or a block one side does not have, counts as one field. */
export function changedFields(before: unknown, after: unknown, path: Path = []): SettingChange[] {
  if (isRecord(before) && isRecord(after)) {
    return [...new Set([...Object.keys(before), ...Object.keys(after)])].flatMap((name) => changedFields(before[name], after[name], [...path, name]));
  }
  return same(before, after) ? [] : [{ path, value: after }];
}

export interface FieldName {
  label: string;
  /** How a value of this field is read by a person. */
  show: (value: unknown) => string;
}

export function showValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "vide";
  if (typeof value === "boolean") return value ? "Oui" : "Non";
  if (Array.isArray(value)) {
    if (value.length === 0) return "vide";
    return value.every((item) => typeof item !== "object") ? value.join(", ") : `${value.length} ${value.length > 1 ? "éléments" : "élément"}`;
  }
  return isRecord(value) ? "réglé" : typeof value === "number" ? value.toLocaleString("fr-CH", { maximumFractionDigits: 6 }) : String(value);
}

/** Names of the fields a page has shown, filled by the fields themselves and kept: a change stays named once its field is off screen. */
export class FieldNames {
  private names = new Map<string, FieldName & { path: Path }>();
  set(path: Path, name: FieldName) { this.names.set(keyOf(path), { ...name, path }); }
  /** The field itself, else the shown field it belongs to. */
  find(path: Path): (FieldName & { path: Path }) | null {
    for (let length = path.length; length > 0; length -= 1) {
      const found = this.names.get(keyOf(path.slice(0, length)));
      if (found) return found;
    }
    return null;
  }
}

/**
 * Saves only the changed fields of a settings object, and says which ones the key adjusted. A field someone else
 * changed since the page was read stops the first save; saving again, once told, replaces it.
 */
export function changedFieldsSaver<T>(key: string, names: FieldNames): SaveDraft<T> {
  /** What was told of a field, and the value then shown as saved: once that one is read again, it counts instead. */
  const told = new Map<string, { now: unknown; shown: unknown }>();
  return async (next, saved) => {
    const seen = (path: Path) => {
      const known = told.get(keyOf(path));
      return known && same(known.shown, valueAt(saved, path)) ? known.now : valueAt(saved, path);
    };
    const { value, adjusted } = await saveAdminSettingChanges<T>(key, changedFields(saved, next), seen).catch((error) => {
      if (!(error instanceof SettingMoved)) throw error;
      const list = error.fields.map(({ path, now }) => {
        told.set(keyOf(path), { now, shown: valueAt(saved, path) });
        const name = names.find(path);
        return `${name?.label ?? path.join(" › ")} (maintenant : ${(name?.show ?? showValue)(now)})`;
      });
      throw new Error(`quelqu’un d’autre a changé entre-temps ${list.join(" ; ")}. Votre saisie est gardée. Enregistrer de nouveau remplace sa valeur par la vôtre.`);
    });
    told.clear();
    if (adjusted.length > 0) {
      const list = adjusted.map(({ path, saved: kept }) => {
        const name = names.find(path);
        return `${name?.label ?? path.join(" › ")} : ${(name?.show ?? showValue)(kept)}`;
      });
      toast.warning(`Valeur ajustée à l’enregistrement. ${list.join(" ; ")}`, { duration: 12_000 });
    }
    return value;
  };
}

export interface ShownChange { path: Path; label: string; before: string; after: string }

export interface SettingForm {
  names: FieldNames;
  get: (path: Path) => unknown;
  set: (path: Path, value: unknown) => void;
  changed: (path: Path) => boolean;
  /** Changed fields under one of these paths: the count shown on a closed fold. */
  count: (...paths: Path[]) => number;
  /** Before and after, one line per field shown on the page. */
  changes: () => ShownChange[];
  undo: (path: Path) => void;
  undoAll: () => void;
}

interface Draft<T> {
  value: T;
  saved: T;
  setValue: (update: (current: T) => T) => void;
  names: FieldNames;
}

export function useFieldNames(): FieldNames {
  const names = useRef<FieldNames>();
  names.current ??= new FieldNames();
  return names.current;
}

/** Same fields for the four characters, while the draft holds only what must be saved. */
export function useCharactersForm<T>({ value, saved, setValue, names }: Draft<T>, { fill, keep }: CharacterEntries<T>): SettingForm {
  const shown = useMemo(() => fill(value), [fill, value]);
  const start = useMemo(() => fill(saved), [fill, saved]);
  return useSettingForm({ value: shown, saved: start, names, setValue: (update) => setValue((current) => keep(update(fill(current)))) });
}

export const charactersSaver = <T>(save: SaveDraft<T>, { fill }: CharacterEntries<T>): SaveDraft<T> => (next, saved) => save(fill(next), fill(saved));

/** The draft of a shared hook, read and changed field by field. */
export function useSettingForm<T>({ value, saved, setValue, names }: Draft<T>): SettingForm {
  // The setter of a hook may be new at each render: always the last one, without a new form.
  const setter = useRef(setValue);
  setter.current = setValue;
  return useMemo(() => {
    const put = (path: Path, next: unknown) => setter.current((current) => applySettingChanges(current, [{ path, value: next }]));
    const fields = () => {
      const found = new Map<string, ShownChange>();
      for (const { path } of changedFields(saved, value)) {
        const name = names.find(path);
        const shown = name?.path ?? path;
        const show = name?.show ?? showValue;
        found.set(keyOf(shown), { path: shown, label: name?.label ?? path.join(" › "), before: show(valueAt(saved, shown)), after: show(valueAt(value, shown)) });
      }
      return [...found.values()];
    };
    return {
      names,
      get: (path) => valueAt(value, path),
      set: put,
      changed: (path) => !same(valueAt(value, path), valueAt(saved, path)),
      count: (...paths) => fields().filter(({ path }) => paths.some((start) => start.every((step, index) => path[index] === step))).length,
      changes: fields,
      undo: (path) => put(path, valueAt(saved, path)),
      undoAll: () => setter.current(() => saved),
    };
  }, [names, saved, value]);
}
