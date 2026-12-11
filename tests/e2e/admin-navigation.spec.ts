import { expect, test } from "@playwright/test";

// Admin readability lot 4: an address saved before the « Expérience » split still
// opens its page, with ?env= kept. Simulated admin session, empty data.
const MOVED = [
  ["experience/atelier-de-parole", "conversation/atelier-de-parole", "Atelier de parole"],
  ["experience/orchestration", "conversation/orchestration", "Orchestration"],
  ["experience/reglages-game-master", "conversation/reglages-game-master", "Réglages GM"],
  ["experience/reglages-personnages", "conversation/reglages-personnages", "Réglages personnages"],
  ["experience/cinematiques", "video/cinematiques", "Cinématiques"],
  ["experience/extraits", "video/extraits", "Extraits"],
  ["experience/decisions-video", "video/decisions-video", "Décisions vidéo"],
  ["experience/importation-video", "video/importation-video", "Importation vidéo"],
  ["experience/appareils", "diffusion/appareils", "Appareils"],
  ["experience/langues", "diffusion/langues", "Langues"],
  ["experience/comparer-environnements", "diffusion/comparer-environnements", "Comparer les environnements"],
  ["mon-compte/comparer-environnements", "diffusion/comparer-environnements", "Comparer les environnements"],
  ["experience/fonctionnement", "mon-compte/fonctionnement", "Comment ça marche"],
] as const;

test("admin : chaque ancienne adresse ouvre sa nouvelle page, ?env= conservé", async ({ page }) => {
  const user = { id: "33333333-3333-4333-8333-333333333333", email: "nav@example.test", aud: "authenticated", role: "authenticated", is_anonymous: false, app_metadata: { provider: "email", providers: ["email"] }, user_metadata: {}, identities: [], created_at: "2026-01-01T00:00:00Z" };
  const session = { access_token: "nav-simulated-token", refresh_token: "nav-simulated-refresh", expires_at: Math.floor(Date.now() / 1000) + 3600, expires_in: 3600, token_type: "bearer", user };
  await page.addInitScript(value => localStorage.setItem("sb-iralfqlslqndgvexixis-auth-token", JSON.stringify(value)), session);
  await page.route("https://**.supabase.co/**", async route => {
    const url = new URL(route.request().url());
    // Edge Functions answer an error: panels show their own message instead of reading made-up data.
    if (url.pathname.includes("/functions/")) return route.fulfill({ status: 500, contentType: "application/json", body: "{}" });
    let body: unknown = [];
    if (url.pathname.includes("/auth/")) body = url.pathname.endsWith("/user") ? user : session;
    else if (url.pathname.endsWith("/admin_users")) body = url.searchParams.has("user_id") ? { user_id: user.id, display_name: "Navigation", default_environment_id: "sandbox-benoit" } : [];
    else if (url.pathname.endsWith("/admin_settings")) body = url.searchParams.get("key")?.startsWith("eq.") ? null : [];
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
  });
  await page.route("https://eu.i.posthog.com/**", route => route.fulfill({ body: "{}" }));
  await page.route("https://gamilab.ch/**", route => route.fulfill({ body: "" }));

  for (const [from, to, label] of MOVED) {
    await page.goto(`/admin/${from}?env=sandbox-benoit`);
    await expect(page).toHaveURL(new RegExp(`/admin/${to}\\?env=sandbox-benoit$`));
    await expect(page.getByRole("tab", { name: label, exact: true })).toHaveAttribute("data-state", "active");
  }
  await expect(page.getByTestId("environment-badge")).toHaveText("SANDBOX — BENOÎT");
});
