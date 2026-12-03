/**
 * The synchronisation Notion → database never replaces a stored value with nothing.
 *
 * An empty Notion value cannot be told apart from a renamed property, an unread
 * page or a failed generation, so the column is left out of the write: the stored
 * value stays, and a new row takes the column default. Emptying on purpose is done
 * in the app editor.
 */

function isEmptyValue(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === "string") return !value.trim();
  return Array.isArray(value) && value.length === 0;
}

/** The record without its empty values (`false` and `0` are values and are kept). */
export function withoutEmptyValues<T extends Record<string, unknown>>(record: T): Partial<T> {
  return Object.fromEntries(Object.entries(record).filter(([, value]) => !isEmptyValue(value))) as Partial<T>;
}
