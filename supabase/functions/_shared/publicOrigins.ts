/**
 * Public addresses allowed to call the origin-restricted Edge Functions.
 * The former address stays listed while its redirect is live, and as a way back.
 */
export const DEFAULT_PUBLIC_ORIGIN = "https://proto1.parle-a-ava.com";

export const PUBLIC_ORIGINS: ReadonlySet<string> = new Set([
  "https://www.experience.ou-est-ava.com",
  "https://experience.ou-est-ava.com",
  DEFAULT_PUBLIC_ORIGIN,
  "https://ava-proto1.lovable.app",
]);
