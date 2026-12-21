// @vitest-environment node
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  PBKDF2_ITERATIONS,
  attemptClientKey,
  clientAddress,
  clientAddressSource,
  hashPublicPassword,
  parseStoredPassword,
  verifyPublicPassword,
} from "../../../supabase/functions/_shared/publicAccessPassword";

/** Audit lot A3b (G2): salted, slow public password and anonymised attempt key. */
describe("public access password (audit lot A3b, G2)", () => {
  it("stores a salted PBKDF2 hash that only the right password matches", async () => {
    const value = await hashPublicPassword("lune-de-novembre");
    expect(value.pbkdf2_sha256.iterations).toBe(PBKDF2_ITERATIONS);
    expect(value.pbkdf2_sha256.hash).toMatch(/^[a-f0-9]{64}$/);
    const stored = parseStoredPassword(value);
    expect(stored.kind).toBe("pbkdf2");
    expect(await verifyPublicPassword("lune-de-novembre", stored)).toBe(true);
    expect(await verifyPublicPassword("lune-de-novembr", stored)).toBe(false);
    expect(await verifyPublicPassword("", stored)).toBe(false);
  });

  it("salts: the same password gives two different hashes", async () => {
    const a = await hashPublicPassword("meme-mot");
    const b = await hashPublicPassword("meme-mot");
    expect(a.pbkdf2_sha256.salt).not.toBe(b.pbkdf2_sha256.salt);
    expect(a.pbkdf2_sha256.hash).not.toBe(b.pbkdf2_sha256.hash);
  });

  it("still accepts the legacy unsalted SHA-256 until it is upgraded", async () => {
    const sha256 = createHash("sha256").update("ancien-mot").digest("hex");
    const stored = parseStoredPassword({ sha256 });
    expect(stored.kind).toBe("legacy-sha256");
    expect(await verifyPublicPassword("ancien-mot", stored)).toBe(true);
    expect(await verifyPublicPassword("autre", stored)).toBe(false);
  });

  it("refuses everything when the stored value is missing or malformed", async () => {
    const malformed = [
      null, undefined, "x", [], {}, { sha256: "abc" },
      { pbkdf2_sha256: { salt: "c2Fs", iterations: PBKDF2_ITERATIONS, hash: "a".repeat(64) } },
      { pbkdf2_sha256: { salt: "AAAAAAAAAAAAAAAAAAAAAA==", iterations: 1000, hash: "a".repeat(64) } },
      { pbkdf2_sha256: { salt: "AAAAAAAAAAAAAAAAAAAAAA==", iterations: PBKDF2_ITERATIONS, hash: "nothex" } },
      { pbkdf2_sha256: "x", sha256: createHash("sha256").update("x").digest("hex") },
    ];
    for (const value of malformed) {
      const stored = parseStoredPassword(value);
      expect(stored.kind).toBe("none");
      expect(await verifyPublicPassword("x", stored)).toBe(false);
    }
  });

  it("keys attempts on a proxy-set address, never storing it raw", async () => {
    const key = await attemptClientKey(new Headers({ "x-forwarded-for": "198.51.100.1, 203.0.113.7" }));
    expect(key).toMatch(/^ip:[a-f0-9]{32}$/);
    expect(key).not.toContain("203.0.113.7");
    // The client writes the left entries: a forged prefix does not change the key.
    expect(await attemptClientKey(new Headers({ "x-forwarded-for": "10.9.9.9, 203.0.113.7" }))).toBe(key);
    expect(await attemptClientKey(new Headers({ "x-forwarded-for": "203.0.113.8" }))).not.toBe(key);
    // Headers set by the edge proxy win over x-forwarded-for.
    expect(clientAddress(new Headers({ "cf-connecting-ip": "192.0.2.5", "x-forwarded-for": "1.1.1.1" }))).toBe("192.0.2.5");
    expect(clientAddress(new Headers({ "x-real-ip": "192.0.2.6", "x-forwarded-for": "1.1.1.1" }))).toBe("192.0.2.6");
    expect(clientAddress(new Headers())).toBe("unknown");
    expect(clientAddressSource(new Headers({ "x-forwarded-for": "1.1.1.1, 2.2.2.2" }))).toBe("x-forwarded-for (x-forwarded-for entries: 2)");
    expect(clientAddressSource(new Headers({ "x-forwarded-for": "1.1.1.1" }))).not.toContain("1.1.1.1");
  });
});
