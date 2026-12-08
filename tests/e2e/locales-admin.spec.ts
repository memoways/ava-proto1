import { expect, test } from "@playwright/test";

// Expérience › Langues (multilingual lot M3b): « Publique » is refused for a
// language whose catalogue texts are not all validated and current (one set of
// translations for every environment, lot M3c). Simulated admin session; no language status or translation is written.
test("langue M3b : une langue incomplète est refusée à la publication", async ({ page }) => {
  const user = { id: "33333333-3333-4333-8333-333333333333", email: "locales@example.test", aud: "authenticated", role: "authenticated", is_anonymous: false, app_metadata: { provider: "email", providers: ["email"] }, user_metadata: {}, identities: [], created_at: "2026-01-01T00:00:00Z" };
  const session = { access_token: "m3b-simulated-token", refresh_token: "m3b-simulated-refresh", expires_at: Math.floor(Date.now() / 1000) + 3600, expires_in: 3600, token_type: "bearer", user };
  await page.addInitScript(value => localStorage.setItem("sb-iralfqlslqndgvexixis-auth-token", JSON.stringify(value)), session);
  const writes: string[] = [];
  await page.route("https://**.supabase.co/**", async route => {
    const request = route.request(), url = new URL(request.url());
    let body: unknown = [];
    if (url.pathname.includes("/auth/")) body = url.pathname.endsWith("/user") ? user : session;
    else {
      if (request.method() !== "GET" && request.method() !== "HEAD" && !url.pathname.includes("/rpc/")) writes.push(`${url.pathname} ${request.postData() ?? ""}`.slice(0, 300));
      const table = url.pathname.split("/").pop();
      if (table === "admin_users") body = url.searchParams.has("user_id") ? { user_id: user.id, display_name: "Locales", default_environment_id: "sandbox-benoit" } : [];
      if (table === "admin_settings") {
        const key = url.searchParams.get("key")?.replace("eq.", "");
        const value = { en: "sandbox" };
        const listed = !key || key.startsWith("in.");
        body = key === "ava_locale_settings" ? { value } : listed ? [{ key: "ava_locale_settings", environment_id: "sandbox-benoit", value }] : null;
      }
      if (table === "translations_global") {
        body = [{ locale: "en", scope: "ui", entity_id: "", field: "welcome.start", value: "Start", source_text: "Commencer", source_hash: "x", status: "validated", stale: false, origin: "human" }];
      }
    }
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
  });
  await page.route("https://eu.i.posthog.com/**", route => route.fulfill({ body: "{}" }));
  await page.route("https://gamilab.ch/**", route => route.fulfill({ body: "" }));

  await page.goto("/admin/experience/langues");
  const refusal = page.getByTestId("locale-publication-en");
  await expect(refusal).toContainText("« Publique » refusée");
  await expect(refusal).toContainText("non validé(s)");
  await expect(refusal).toContainText("1 périmé(s)");
  await page.getByRole("combobox", { name: "Statut : Anglais" }).click();
  await expect(page.getByRole("option", { name: "Publique" })).toHaveAttribute("aria-disabled", "true");
  await expect(page.getByRole("option", { name: /^Sandbox/ })).not.toHaveAttribute("aria-disabled", "true");
  await page.keyboard.press("Escape");
  // The admin seeds missing LLM defaults on load (unrelated); nothing about languages is written.
  expect(writes.filter(write => write.includes("translations") || write.includes("ava_locale_settings"))).toEqual([]);
});
