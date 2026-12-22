/**
 * Audit lot A3c (I10): the public site must not run inside another site's frame.
 * Lovable hosting sends no X-Frame-Options and `frame-ancestors` does not work
 * from a <meta>, so the app checks itself. Preview and local hosts are left
 * alone: the Lovable editor shows the app in a frame.
 */
import { PUBLIC_ORIGINS } from "../../supabase/functions/_shared/publicOrigins";

export function isFramedByStranger(win: {
  location: { origin: string };
  self: unknown;
  top: unknown;
}): boolean {
  if (win.self === win.top) return false;
  const { origin } = win.location;
  // Preview and local hosts are not in the list: only the public addresses are guarded.
  if (!PUBLIC_ORIGINS.has(origin)) return false;
  try {
    const top = (win.top as { location: { origin: string } }).location.origin;
    return !PUBLIC_ORIGINS.has(top);
  } catch {
    return true; // Cross-origin parent: its address cannot even be read.
  }
}

/** Instead of the experience, one link that opens it in its own tab. */
export function renderFramedNotice(root: HTMLElement, href: string): void {
  const link = document.createElement("a");
  link.href = href;
  link.target = "_blank";
  link.rel = "noopener";
  link.textContent = "Ouvrir « Où est Ava ? » dans son propre onglet";
  link.style.cssText = "display:block;padding:2rem;text-align:center;color:inherit;font:16px sans-serif";
  root.replaceChildren(link);
}
