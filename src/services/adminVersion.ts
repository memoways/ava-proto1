/** Which admin this browser shows. Kept in the browser only, never in the database. */
export type AdminVersion = "classique" | "v2";

export const ADMIN_VERSION_PARAM = "admin";
const STORAGE_KEY = "ava_admin_version";

/** Anything that is not clearly the new admin is the current one. */
export function parseAdminVersion(value: string | null): AdminVersion {
  return value?.trim().toLowerCase() === "v2" ? "v2" : "classique";
}

export function readAdminVersion(): AdminVersion {
  try {
    return parseAdminVersion(localStorage.getItem(STORAGE_KEY));
  } catch {
    return "classique";
  }
}

export function storeAdminVersion(version: AdminVersion): void {
  try {
    localStorage.setItem(STORAGE_KEY, version);
  } catch {
    // Storage refused: the choice lasts until the page is reloaded.
  }
}
