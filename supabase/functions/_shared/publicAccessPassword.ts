/**
 * Audit lot A3b (G2): the public access password is stored salted and slow.
 *
 * Stored value in admin_settings (key public_access.password, environment prod):
 *   { "pbkdf2_sha256": { "salt": "<base64>", "iterations": 310000, "hash": "<hex 64>" } }
 * The legacy value { "sha256": "<hex 64>" } (unsalted) is still accepted so the
 * current password keeps working; verify-public-access upgrades it on the first
 * correct entry. Pure WebCrypto, shared by the browser (admin) and Deno (Edge).
 */
export const PBKDF2_ITERATIONS = 310_000;
const MIN_ITERATIONS = 100_000;
const MAX_ITERATIONS = 2_000_000;

export interface Pbkdf2Record {
  salt: string;
  iterations: number;
  hash: string;
}

export type StoredPassword =
  | { kind: "pbkdf2"; record: Pbkdf2Record }
  | { kind: "legacy-sha256"; hash: string }
  | { kind: "none" };

const HEX64 = /^[a-f0-9]{64}$/;

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(value: string): Uint8Array | null {
  try {
    const binary = atob(value);
    return Uint8Array.from(binary, (char) => char.charCodeAt(0));
  } catch {
    return null;
  }
}

export function constantTimeEqual(left: string, right: string): boolean {
  const encoder = new TextEncoder();
  const a = encoder.encode(left);
  const b = encoder.encode(right);
  const length = Math.max(a.length, b.length);
  let difference = a.length ^ b.length;
  for (let index = 0; index < length; index += 1) {
    difference |= (a[index] ?? 0) ^ (b[index] ?? 0);
  }
  return difference === 0;
}

export function parseStoredPassword(value: unknown): StoredPassword {
  if (!value || typeof value !== "object" || Array.isArray(value)) return { kind: "none" };
  // A salted record present but malformed never falls back to the legacy hash.
  if ("pbkdf2_sha256" in value) {
    const record = (value as { pbkdf2_sha256?: unknown }).pbkdf2_sha256;
    if (!record || typeof record !== "object" || Array.isArray(record)) return { kind: "none" };
    const { salt, iterations, hash } = record as Record<string, unknown>;
    const saltBytes = typeof salt === "string" ? fromBase64(salt) : null;
    if (
      saltBytes && saltBytes.length >= 16
      && typeof iterations === "number" && Number.isInteger(iterations)
      && iterations >= MIN_ITERATIONS && iterations <= MAX_ITERATIONS
      && typeof hash === "string" && HEX64.test(hash)
    ) {
      return { kind: "pbkdf2", record: { salt: salt as string, iterations, hash } };
    }
    return { kind: "none" };
  }
  const legacy = (value as { sha256?: unknown }).sha256;
  if (typeof legacy === "string" && HEX64.test(legacy)) return { kind: "legacy-sha256", hash: legacy };
  return { kind: "none" };
}

async function pbkdf2Hex(password: string, salt: Uint8Array, iterations: number): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations }, key, 256);
  return toHex(new Uint8Array(bits));
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return toHex(new Uint8Array(digest));
}

/** Builds the stored value for a new password (fresh 16-byte salt). */
export async function hashPublicPassword(
  password: string,
  iterations = PBKDF2_ITERATIONS,
): Promise<{ pbkdf2_sha256: Pbkdf2Record }> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return { pbkdf2_sha256: { salt: toBase64(salt), iterations, hash: await pbkdf2Hex(password, salt, iterations) } };
}

/** True when the password matches the stored value; false for any malformed or missing value. */
export async function verifyPublicPassword(password: string, stored: StoredPassword): Promise<boolean> {
  if (stored.kind === "pbkdf2") {
    const salt = fromBase64(stored.record.salt);
    if (!salt) return false;
    return constantTimeEqual(await pbkdf2Hex(password, salt, stored.record.iterations), stored.record.hash);
  }
  if (stored.kind === "legacy-sha256") return constantTimeEqual(await sha256Hex(password), stored.hash);
  return false;
}

/**
 * Client key for the attempt limit: a SHA-256 of the client address, so no raw
 * IP is stored. Headers set by the edge proxies come first (cf-connecting-ip,
 * x-real-ip); in x-forwarded-for the left entries are written by the client,
 * so the right-most one (added by the nearest proxy) is used. Unknown address
 * → one shared bucket (still limited).
 */
export function clientAddress(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",").map((part) => part.trim()).filter(Boolean) ?? [];
  return headers.get("cf-connecting-ip")?.trim()
    || headers.get("x-real-ip")?.trim()
    || forwarded[forwarded.length - 1]
    || "unknown";
}

/** Which header gave the address (never the address itself), for the function log. */
export function clientAddressSource(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",").filter((part) => part.trim()).length ?? 0;
  const source = headers.get("cf-connecting-ip")?.trim() ? "cf-connecting-ip"
    : headers.get("x-real-ip")?.trim() ? "x-real-ip"
    : forwarded > 0 ? "x-forwarded-for" : "none";
  return `${source} (x-forwarded-for entries: ${forwarded})`;
}

export async function attemptClientKey(headers: Headers): Promise<string> {
  return `ip:${(await sha256Hex(`ava-public-access:${clientAddress(headers).slice(0, 64)}`)).slice(0, 32)}`;
}
