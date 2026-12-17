import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PUBLIC_ORIGINS } from "../../supabase/functions/_shared/publicOrigins";

describe("public origins", () => {
  it.each([
    "https://www.experience.ou-est-ava.com",
    "https://experience.ou-est-ava.com",
    "https://proto1.parle-a-ava.com",
    "https://ava-proto1.lovable.app",
  ])("accepts %s", (origin) => {
    expect(PUBLIC_ORIGINS.has(origin)).toBe(true);
  });

  it.each(["http://experience.ou-est-ava.com", "https://experience.ou-est-ava.com.evil.test", ""])(
    "refuses %j",
    (origin) => {
      expect(PUBLIC_ORIGINS.has(origin)).toBe(false);
    },
  );

  it.each(["verify-public-access", "redeem-test-invitation", "manage-test-invitations"])(
    "%s reads the shared list, without its own copy",
    (name) => {
      const source = readFileSync(`supabase/functions/${name}/index.ts`, "utf8");
      expect(source).toContain("PUBLIC_ORIGINS.has(origin)");
      expect(source).not.toContain("parle-a-ava.com");
    },
  );
});
