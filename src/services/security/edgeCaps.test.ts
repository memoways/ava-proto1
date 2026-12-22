// @vitest-environment node
import { describe, expect, it } from "vitest";
import { addressGroup, anonymousUserId, capClientKey } from "../../../supabase/functions/_shared/edgeCaps";
import { boundedInteger, isSafeVoiceId } from "../../../supabase/functions/_shared/inputBounds";

const token = (claims: unknown) => `Bearer h.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.s`;
const ID = "3f2b8c1a-1111-4222-8333-944455556666";

describe("who a paid request counts against (audit lot A3c, I6)", () => {
  it("counts an IPv6 /64 as one address", () => {
    expect(addressGroup("2001:db8:1:2:aaaa::1")).toBe(addressGroup("2001:0db8:0001:0002::ffff"));
    expect(addressGroup("2001:db8:1:2::1")).not.toBe(addressGroup("2001:db8:1:3::1"));
    expect(addressGroup("::ffff:203.0.113.7")).toBe("203.0.113.7");
    expect(addressGroup("203.0.113.7")).toBe("203.0.113.7");
  });

  it("stores a hash, never the address", async () => {
    const key = await capClientKey(new Headers({ "cf-connecting-ip": "203.0.113.7" }));
    expect(key).toMatch(/^ip:[0-9a-f]{32}$/);
    expect(key).not.toContain("203.0.113.7");
    expect(await capClientKey(new Headers({ "cf-connecting-ip": "203.0.113.7", "x-forwarded-for": "1.2.3.4" }))).toBe(key);
  });

  it("counts anonymous identities only", () => {
    expect(anonymousUserId(token({ sub: ID, is_anonymous: true }))).toBe(ID);
    expect(anonymousUserId(token({ sub: ID, is_anonymous: false }))).toBeNull();
    expect(anonymousUserId(token({ sub: "not-a-uuid", is_anonymous: true }))).toBeNull();
    expect(anonymousUserId("Bearer sb_publishable_key")).toBeNull();
  });

  it("bounds what a caller can ask for", () => {
    expect(boundedInteger(1_000_000, 5, 1, 30)).toBe(30);
    expect(boundedInteger(-4, 5, 1, 30)).toBe(1);
    expect(boundedInteger("20", 5, 1, 30)).toBe(5);
    expect(boundedInteger(undefined, 15, 20, 100)).toBe(20);
    expect(isSafeVoiceId("EXAVITQu4vr4xnSDxMaL")).toBe(true);
    for (const value of ["../../v1/user", "a?b=c", "a/b", "", 12]) expect(isSafeVoiceId(value)).toBe(false);
  });
});
