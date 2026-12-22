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

/** Lovable preview and editor addresses of this project only, not every Lovable app. */
const PROJECT_PREVIEW_ORIGIN = /^https:\/\/(?:(?:id-preview|preview)--)?1265958d-b74e-40f2-917d-182fe05163fc\.(?:lovable\.app|lovableproject\.com)$/;
const LOCAL_ORIGIN = /^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?$/;

/** Audit lot A3c (I10): the only browser origins that may read an Edge Function answer. */
export function isAllowedOrigin(origin: string): boolean {
  return PUBLIC_ORIGINS.has(origin)
    || origin === "https://preview--ava-proto1.lovable.app"
    || PROJECT_PREVIEW_ORIGIN.test(origin)
    || LOCAL_ORIGIN.test(origin);
}
