/**
 * Audit lot A3c (I6): who a paid request counts against, besides its identity.
 * Pure web APIs, tested with vitest.
 */
import { clientAddress } from "./publicAccessPassword.ts";

/** An IPv6 client owns a whole /64: counted as one address. */
export function addressGroup(address: string): string {
  if (!address.includes(":")) return address;
  const mapped = address.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
  if (mapped) return mapped[1];
  const [head, tail] = address.toLowerCase().split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const zeros = tail === undefined ? [] : Array(Math.max(0, 8 - left.length - right.length)).fill("0");
  return [...left, ...zeros, ...right].slice(0, 4).map((part) => part.replace(/^0+(?=.)/, "")).join(":");
}

/** SHA-256 of the address group: no raw IP is stored. */
export async function capClientKey(headers: Headers): Promise<string> {
  const value = `ava-edge-cap:${addressGroup(clientAddress(headers)).slice(0, 64)}`;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return `ip:${Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("").slice(0, 32)}`;
}

/**
 * The anonymous identity of a token already verified by the database (the quota
 * RPC ran with it). Null for the team's accounts: they are not sign-ups.
 */
export function anonymousUserId(authorization: string): string | null {
  const payload = authorization.replace(/^Bearer\s+/i, "").split(".")[1];
  if (!payload) return null;
  try {
    const base64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    const claims = JSON.parse(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "="))) as Record<string, unknown>;
    return claims.is_anonymous === true && typeof claims.sub === "string" && /^[0-9a-f-]{36}$/i.test(claims.sub)
      ? claims.sub
      : null;
  } catch {
    return null;
  }
}
