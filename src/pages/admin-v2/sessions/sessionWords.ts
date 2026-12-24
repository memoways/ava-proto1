export const ENVIRONMENTS: Record<string, string> = {
  prod: "Production",
  "sandbox-ulrich": "Sandbox Ulrich",
  "sandbox-romed": "Sandbox Romed",
  "sandbox-benoit": "Sandbox Benoît",
  "sandbox-julien": "Sandbox Julien",
};
export const CONTEXTS: Record<string, string> = { public: "Public", user_test: "Test utilisateur", sandbox: "Sandbox", internal: "Interne" };

export const dateTime = (value: string | null): string => (value
  ? new Date(value).toLocaleString("fr-CH", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })
  : "Date inconnue");
export const many = (count: number, one: string, more = `${one}s`): string => `${count} ${count > 1 ? more : one}`;
export const milliseconds = (value: number | undefined): string => (typeof value === "number" ? `${value.toLocaleString("fr-CH")} ms` : "Non notée");
/** A first sound later than this is heard as a silence. */
export const SLOW_SOUND_MS = 2500;
