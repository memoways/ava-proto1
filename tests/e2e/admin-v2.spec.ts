import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { adminTabPath, LEGACY_GROUP, MOVED_ADMIN_PATHS, resolveAdminPath, TAB_GROUPS } from "../../src/services/adminNavigation";
import { adminV2PageOf, adminV2TabPath } from "../../src/services/adminV2Menu";

// The only account that may change environment, read where it is written.
const ENVIRONMENT_SWITCH_EMAIL = /ENVIRONMENT_SWITCH_EMAIL = "([^"]+)"/.exec(readFileSync("src/services/environmentContext.ts", "utf8"))![1];

// Frame of the new admin (docs/plan_admin_v2.md, lot 2). Simulated admin session, made-up data, nothing leaves the browser.
const TABS = [...TAB_GROUPS, LEGACY_GROUP].flatMap((group) => group.tabs.map((tab) => tab.id));
/** An old copy of the settings: loading it in the current admin saves it again, normalized. */
const OLD_LLM_SETTINGS = { LLM_MODEL: "ancien/modele-retire", LLM_MAX_TOKENS: 420 };

async function openAdmin(page: Page, { version = "v2", email = "nav@example.test" } = {}) {
  const user = { id: "33333333-3333-4333-8333-333333333333", email, aud: "authenticated", role: "authenticated", is_anonymous: false, app_metadata: { provider: "email", providers: ["email"] }, user_metadata: {}, identities: [], created_at: "2026-01-01T00:00:00Z" };
  const session = { access_token: "nav-simulated-token", refresh_token: "nav-simulated-refresh", expires_at: Math.floor(Date.now() / 1000) + 3600, expires_in: 3600, token_type: "bearer", user };
  const writes: string[] = [];
  const crashes: string[] = [];
  page.on("pageerror", (error) => crashes.push(error.message));
  await page.addInitScript(([value, chosen]) => {
    localStorage.setItem("sb-iralfqlslqndgvexixis-auth-token", JSON.stringify(value));
    if (localStorage.getItem("ava_admin_version") === null && chosen) localStorage.setItem("ava_admin_version", chosen as string);
  }, [session, version] as const);
  await page.route("https://**.supabase.co/**", async (route) => {
    const url = new URL(route.request().url());
    const method = route.request().method();
    const read = method === "OPTIONS" || method === "HEAD" || method === "GET";
    // An invitation being created or revoked is a write, unlike the list.
    const action = url.pathname.endsWith("/manage-test-invitations") && !read ? route.request().postDataJSON()?.action : "list";
    if (!read && !url.pathname.includes("/auth/")) writes.push(`${method} ${url.pathname}${action === "list" ? "" : ` ${action}`}`);
    if (url.pathname.includes("/functions/")) return route.fulfill({ status: 500, contentType: "application/json", body: "{}" });
    let body: unknown = [];
    if (url.pathname.includes("/auth/")) body = url.pathname.endsWith("/user") ? user : session;
    else if (url.pathname.endsWith("/admin_users")) body = url.searchParams.has("user_id") ? { user_id: user.id, display_name: "Navigation", default_environment_id: "sandbox-benoit" } : [];
    else if (url.pathname.endsWith("/admin_settings")) {
      const key = url.searchParams.get("key");
      if (key === "eq.ava_llm_settings") {
        const row = { key: "ava_llm_settings", environment_id: "sandbox-benoit", value: OLD_LLM_SETTINGS };
        body = route.request().headers().accept?.includes("vnd.pgrst.object") ? row : [row];
      // An empty list, as the real server answers: `null` would be a failed reading, and the page would say so.
      } else body = route.request().headers().accept?.includes("vnd.pgrst.object") ? null : [];
    }
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
  });
  await page.route("https://eu.i.posthog.com/**", (route) => route.fulfill({ body: "{}" }));
  await page.route("https://gamilab.ch/**", (route) => route.fulfill({ body: "" }));
  return { writes, crashes };
}

const panel = (page: Page, tab: string) => page.locator(`[data-panel="${tab}"]`);

const title = (page: Page) => page.locator("main h1");
const leaveDialog = (page: Page) => page.getByRole("alertdialog", { name: "Modifications non enregistrées" });
/**
 * Server calls the panels make when they open, today as before. They ask for data; the server part is not tested here:
 * `rag-question-corpus` may refresh its own cache.
 */
const READS = [
  "/rest/v1/rpc/get_character_runtime_readiness_for_environment", "/rest/v1/rpc/admin_conversation_occupancy", "/rest/v1/rpc/admin_festival_report",
  "/rest/v1/rpc/get_published_active_characters",
  "/rest/v1/rpc/admin_incident_alerts", "/functions/v1/manage-test-invitations", "/functions/v1/questionnaire-notion-index",
  "/functions/v1/import-gumlet-videos", "/functions/v1/posthog-latency-stats", "/functions/v1/rag-question-corpus",
].map((path) => `POST ${path}`);

/** Leaves something unsaved on the « Écoute » page. */
async function writeDraft(page: Page) {
  const words = page.locator("textarea").first();
  await expect(words).toBeVisible();
  // This panel replaces what is typed before its saved words arrive (known, same in both admins): write once it is loaded.
  await expect(async () => {
    await words.fill("brouillon");
    await page.waitForTimeout(500);
    await expect(words).toHaveValue("brouillon", { timeout: 100 });
    await expect(page.getByTestId("unsaved-bar")).toBeVisible({ timeout: 100 });
  }).toPass({ timeout: 20_000 });
}

test("nouvel admin : les 38 onglets s'ouvrent depuis le menu, un seul panneau à la fois, sans rien écrire", async ({ page }) => {
  test.setTimeout(150_000);
  const { writes, crashes } = await openAdmin(page);
  expect(TABS).toHaveLength(38);
  // The new admin opens on its Cockpit, which the current admin does not have.
  await page.goto("/admin");
  await expect(panel(page, "cockpit")).toBeVisible();
  await page.goto(adminV2TabPath("cockpit"));
  await expect(title(page)).toHaveText("Cockpit");
  await expect(panel(page, "cockpit")).not.toContainText("Lecture…", { timeout: 15_000 });
  const menu = page.getByRole("navigation", { name: "Menu de l’admin" });
  for (const group of ["Tests internes", "Moteurs"]) await menu.getByRole("button", { name: group }).click();
  for (const tab of TABS) {
    const shown = adminV2PageOf(tab);
    if (shown.id === "comparer") await page.getByRole("link", { name: "Comparer les environnements" }).click();
    else await page.locator("#adm2-menu").getByRole("link", { name: shown.title, exact: true }).click();
    if (shown.tabs.length > 1) await page.locator("nav.adm2-subs").getByRole("link", { name: shown.tabs.find(({ id }) => id === tab)!.label, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${adminTabPath(tab)}$`));
    await expect(title(page)).toHaveText(shown.title);
    await expect(panel(page, tab)).not.toContainText("Chargement…", { timeout: 15_000 });
    await expect(page.locator("[data-panel]")).toHaveCount(1);
    await expect(page.locator("main [role=alert]", { hasText: "Cette page ne s’affiche pas" })).toHaveCount(0);
  }
  await page.waitForLoadState("networkidle");
  expect(writes.filter((write) => !READS.includes(write))).toEqual([]);
  expect(crashes).toEqual([]);
});

test("admin actuel : la même ancienne copie des réglages y est réécrite à l'ouverture (contre-épreuve)", async ({ page }) => {
  const { writes } = await openAdmin(page, { version: "" });
  await page.goto("/admin");
  await expect(page.getByRole("tab", { name: /^Sessions/ })).toBeVisible();
  await expect.poll(() => writes).toContain("POST /rest/v1/admin_settings");
});

test("nouvel admin : les anciennes adresses ouvrent leur page, ?env= conservé", async ({ page }) => {
  test.setTimeout(90_000);
  await openAdmin(page);
  for (const [from, to] of Object.entries(MOVED_ADMIN_PATHS)) {
    await page.goto(`${from}?env=sandbox-benoit`);
    await expect(page).toHaveURL(new RegExp(`${to}\\?env=sandbox-benoit$`));
    await expect(panel(page, resolveAdminPath(to)!.tab)).toBeVisible();
  }
  await expect(page.getByTestId("environment-badge")).toHaveText("SANDBOX — BENOÎT");
  await page.goto("/admin/video/extraits?tab=llm&env=sandbox-benoit");
  await expect(page).toHaveURL(/\/admin\/technique\/configuration-llm\?env=sandbox-benoit$/);
  await expect(panel(page, "llm")).toBeVisible();
  for (const unknown of ["/admin/page/inconnue", "/admin/video", "/admin/donnees/sessions?tab=inconnu"]) {
    await page.goto(unknown);
    await expect(page).toHaveURL(/\/admin\/donnees\/sessions$/);
    await expect(panel(page, "sessions")).toBeVisible();
  }
  await page.goto("/admin/donnees/sessions/partie%2042");
  await expect(page).toHaveURL(/\/sessions\/partie%2042$/);
  await expect(title(page)).toHaveText("Parties");
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByPlaceholder("Nom, ancien nom ou ancien onglet").fill("parties");
  await page.getByRole("option").first().click();
  await expect(page).toHaveURL(/\/admin\/donnees\/sessions$/);
});

test("aiguillage : l'admin actuel par défaut, bascule dans les deux sens à la même adresse, choix gardé", async ({ page }) => {
  await openAdmin(page, { version: "" });
  const toNew = page.getByRole("button", { name: "Essayer le nouvel admin" });
  const toCurrent = page.getByRole("button", { name: "Revenir à l’admin classique" });
  await page.goto("/admin/diffusion/langues");
  await expect(toNew).toBeVisible();
  await toNew.click();
  await expect(panel(page, "locales")).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/diffusion\/langues$/);
  await page.reload();
  await expect(panel(page, "locales")).toBeVisible();
  // The Cockpit exists only in the new admin: the current one opens its first page there.
  await page.goto(adminV2TabPath("cockpit"));
  await expect(panel(page, "cockpit")).toBeVisible();
  await toCurrent.click();
  await expect(page).toHaveURL(/\/admin\/donnees\/sessions$/);
  await toNew.click();
  await page.goto("/admin/diffusion/langues");
  await toCurrent.click();
  await expect(page.getByRole("tab", { name: "Langues", exact: true })).toHaveAttribute("data-state", "active");
  await expect(page.locator("html")).not.toHaveAttribute("data-admin");
  await page.reload();
  await expect(toNew).toBeVisible();

  await page.goto("/admin/experience/extraits?admin=V2&env=sandbox-benoit");
  await expect(page).toHaveURL(/\/admin\/video\/extraits\?env=sandbox-benoit$/);
  await expect(panel(page, "extracts")).toBeVisible();
  for (const wish of ["classique", "nimporte"]) {
    await page.evaluate(() => localStorage.setItem("ava_admin_version", "v2"));
    await page.goto(`/admin/video/extraits?admin=${wish}`);
    await expect(page).toHaveURL(/\/admin\/video\/extraits$/);
    await expect(toNew).toBeVisible();
  }
  await page.evaluate(() => localStorage.setItem("ava_admin_version", "{illisible"));
  await page.reload();
  await expect(toNew).toBeVisible();
});

test("brouillon : changer d'admin, de page, d'environnement ou se déconnecter demande d'abord", async ({ page }) => {
  test.setTimeout(90_000);
  await openAdmin(page, { version: "", email: ENVIRONMENT_SWITCH_EMAIL });
  await page.goto(adminTabPath("stt"));
  await writeDraft(page);
  const stay = leaveDialog(page).getByRole("button", { name: "Rester ici" });
  const leave = leaveDialog(page).getByRole("button", { name: "Continuer sans enregistrer" });

  await page.getByRole("button", { name: "Essayer le nouvel admin" }).click();
  await stay.click();
  await expect(page.locator("textarea").first()).toHaveValue("brouillon");
  await page.getByRole("button", { name: "Essayer le nouvel admin" }).click();
  await leave.click();
  await expect(panel(page, "stt")).toBeVisible();
  await expect(page.getByTestId("unsaved-bar")).toHaveCount(0);

  await writeDraft(page);
  const environment = page.getByLabel("Environnement actif");
  const asks: Array<() => Promise<unknown>> = [
    () => page.locator("#adm2-menu").getByRole("link", { name: "Langues" }).click(),
    () => page.locator("nav.adm2-subs").getByRole("link", { name: "Voix", exact: true }).click(),
    () => page.getByRole("link", { name: "Inviter un testeur" }).click(),
    () => environment.selectOption("sandbox-romed"),
    () => page.getByRole("button", { name: /^Déconnexion/ }).click(),
    () => page.getByRole("button", { name: "Revenir à l’admin classique" }).click(),
    async () => {
      await page.keyboard.press("ControlOrMeta+k");
      await page.getByPlaceholder("Nom, ancien nom ou ancien onglet").fill("Orchestration");
      await page.keyboard.press("Enter");
    },
  ];
  for (const ask of asks) {
    await ask();
    await stay.click();
    await expect(leaveDialog(page)).toHaveCount(0);
    await expect(page.locator("textarea").first()).toHaveValue("brouillon");
    await expect(page).toHaveURL(new RegExp(`${adminTabPath("stt")}$`));
  }
  await expect(environment).toHaveValue("sandbox-benoit");

  // The bar of unsaved changes leaves the menu free, beside it or under the drawer.
  const covered = () => page.getByRole("button", { name: /^Déconnexion/ }).evaluate((node) => {
    const box = node.getBoundingClientRect();
    return [box.left + 4, box.right - 4].some((x) => !node.contains(document.elementFromPoint(x, box.top + box.height / 2)));
  });
  await page.setViewportSize({ width: 1100, height: 800 });
  await expect.poll(covered).toBe(false);
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.getByRole("button", { name: "Ouvrir le menu" }).click();
  await expect.poll(covered).toBe(false);
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 1280, height: 720 });

  // Changing environment reloads the page, as in the current admin.
  await page.evaluate(() => { (window as unknown as { kept?: boolean }).kept = true; });
  await environment.selectOption("sandbox-romed");
  await leave.click();
  await expect(page.getByTestId("environment-badge")).toHaveText("SANDBOX — ROMED");
  await expect(environment).toHaveValue("sandbox-romed");
  expect(await page.evaluate(() => (window as unknown as { kept?: boolean }).kept)).toBeUndefined();
  await expect(panel(page, "stt")).toBeVisible();
});

test("brouillon : le retour du navigateur demande aussi", async ({ page }) => {
  await openAdmin(page);
  await page.goto(adminTabPath("festival"));
  await page.locator("#adm2-menu").getByRole("button", { name: "Moteurs" }).click();
  await page.locator("#adm2-menu").getByRole("link", { name: "Voix & écoute" }).click();
  await page.locator("nav.adm2-subs").getByRole("link", { name: "Écoute", exact: true }).click();
  await writeDraft(page);
  await page.goBack();
  await leaveDialog(page).getByRole("button", { name: "Rester ici" }).click();
  await expect(page.locator("textarea").first()).toHaveValue("brouillon");
  await page.goBack();
  await leaveDialog(page).getByRole("button", { name: "Continuer sans enregistrer" }).click();
  await expect(panel(page, "voice")).toBeVisible();
});

test("en-tête : tester, inviter, thème, et environnement sans choix pour un compte ordinaire", async ({ page }) => {
  await openAdmin(page);
  await page.goto(adminTabPath("festival"));
  await expect(page.getByTestId("environment-badge")).toHaveText("SANDBOX — BENOÎT");
  await expect(page.getByLabel("Environnement actif")).toHaveCount(0);
  const tryIt = page.getByRole("link", { name: "Tester moi-même" });
  await expect(tryIt).toHaveAttribute("href", "/?env=sandbox-benoit");
  await expect(tryIt).toHaveAttribute("target", "_blank");
  await page.getByRole("button", { name: "Activer le mode clair" }).click();
  await expect(page.locator("html")).toHaveClass(/light/);
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
  await page.getByRole("link", { name: "Inviter un testeur" }).click();
  await expect(panel(page, "test-invitations")).toBeVisible();
  // One « Déconnexion » only: the one of the current admin is hidden.
  await expect(page.getByRole("button", { name: /^Déconnexion/ })).toHaveCount(1);
  await page.getByRole("button", { name: /^Déconnexion/ }).click();
  await expect(page).toHaveURL(/\/auth$/);
  await expect(page.locator("html")).not.toHaveAttribute("data-admin");
});

test("recherche au clavier : ancien nom, réglage, page ouverte, focus rendu", async ({ page }) => {
  await openAdmin(page);
  const settingFiles: string[] = [];
  page.on("request", (request) => { if (request.url().includes("searchSettings")) settingFiles.push(request.url()); });
  await page.goto(adminTabPath("festival"));
  await expect(panel(page, "festival")).toBeVisible();
  expect(settingFiles).toEqual([]);
  const field = page.getByPlaceholder("Nom, ancien nom ou ancien onglet");
  const opener = page.getByRole("button", { name: "Rechercher une page ou un réglage" });
  await opener.focus();
  await page.keyboard.press("ControlOrMeta+k");
  await expect(field).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(opener).toBeFocused();

  await opener.press("Enter");
  await field.fill("tts config");
  await expect(page.getByRole("option").first()).toContainText("Voix & écoute › Voix");
  await page.keyboard.press("Enter");
  await expect(panel(page, "voice")).toBeVisible();
  await expect(title(page)).toBeFocused();

  await page.keyboard.press("ControlOrMeta+k");
  await field.fill("MAXIMUM INITIATIVE");
  await expect(page.getByRole("option").first()).toContainText("Avant : Maximum Initiative");
  await page.keyboard.press("Enter");
  await expect(panel(page, "character-runtime")).toBeVisible();
  expect(settingFiles).toHaveLength(1);

  await page.keyboard.press("ControlOrMeta+k");
  await field.fill("zzzz");
  await expect(page.getByText("Rien trouvé.")).toBeVisible();
});

test("tablette : menu en tiroir au clavier, page derrière hors d'atteinte", async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 1180 });
  await openAdmin(page);
  await page.goto(adminTabPath("festival"));
  const button = page.getByRole("button", { name: "Ouvrir le menu" });
  const link = page.locator("#adm2-menu").getByRole("link", { name: "Langues" });
  await expect(link).toBeHidden();
  await button.press("Enter");
  await expect(page.getByRole("button", { name: "Fermer le menu" })).toBeFocused();
  expect(await page.locator(".adm2-content").evaluate((node) => (node as HTMLElement).inert)).toBe(true);
  await page.keyboard.press("Escape");
  await expect(button).toBeFocused();
  await expect(link).toBeHidden();
  await button.press("Enter");
  await link.press("Enter");
  await expect(panel(page, "locales")).toBeVisible();
  await expect(link).toBeHidden();
  await expect(title(page)).toBeFocused();
  // Open drawer, then a wide window: the page is reachable again.
  await button.click();
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect.poll(() => page.locator(".adm2-content").evaluate((node) => (node as HTMLElement).inert)).toBe(false);
  await expect(link).toBeVisible();
});

test("groupes repliés : mémoire dans le navigateur, et le groupe de la page ouverte se déplie", async ({ page }) => {
  await openAdmin(page);
  await page.goto(adminTabPath("festival"));
  const group = (name: string) => page.locator("#adm2-menu").getByRole("button", { name });
  await expect(group("Moteurs")).toHaveAttribute("aria-expanded", "false");
  await group("Moteurs").click();
  await page.reload();
  await expect(group("Moteurs")).toHaveAttribute("aria-expanded", "true");
  await expect(group("Tests internes")).toHaveAttribute("aria-expanded", "false");
  await page.goto(adminTabPath("pipeline"));
  await expect(page.locator("#adm2-menu").getByRole("link", { name: "Traces & notation" })).toHaveAttribute("aria-current", "page");
  await page.goto(adminTabPath("festival"));
  await expect(group("Tests internes")).toHaveAttribute("aria-expanded", "false");
});

test("pages reprises de la maquette : tout tient dans un téléphone, et les vues se choisissent au clavier", async ({ page }) => {
  // Every page of the menu is opened in turn: about 10 s here, more than 30 s on a GitHub machine.
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await openAdmin(page);
  // Invented line, with a long word and a long question.
  await page.route("https://**.supabase.co/rest/v1/character_reference_lines**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify([
    { notion_page_id: "a1", character_key: "max", question: "Une question inventée assez longue pour passer à la ligne sur un petit écran ?", reply: `1. ${"mot".repeat(40)}`, synced_at: "2026-12-25T10:00:00Z" },
  ]) }));
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  await page.goto(adminTabPath("festival"));
  await expect(page.getByRole("region", { name: "Places simultanées" })).toBeVisible();
  expect(await overflow()).toBeLessThanOrEqual(0);
  const redone = [
    "cockpit", "test-invitations", "devices", "locales",
    "character-runtime", "character-attitude", "character-editor", "character-lines", "character-ids", "sync", "gamemaster", "gm-settings", "modes-test",
    "video-triggers", "extracts", "videos", "video-import", "sandbox-guide", "architecture", "validator", "metrics", "compare-environments",
    "sessions", "questionnaires", "alerts", "latency", "latency-internes", "latency-telemetry", "usage", "voice-usage", "avatar-usage",
    "speech-workshop", "max-test", "pipeline", "eval-judge", "voice", "stt", "streaming-avatar", "llm", "rag", "embeddings",
  ];
  for (const tab of redone) {
    await page.goto(adminV2TabPath(tab));
    await expect(panel(page, tab)).not.toContainText(/Chargement…|Lecture…/, { timeout: 15_000 });
    expect(await overflow(), tab).toBeLessThanOrEqual(0);
  }
  await page.goto(adminTabPath("video-decisions"));
  await expect(page.getByTestId("video-decisions-page")).toBeVisible();
  const themes = page.getByRole("tab", { name: "Par thèmes" });
  await page.getByRole("tab", { name: "Par session" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(themes).toHaveAttribute("aria-selected", "true");
  await page.getByRole("button", { name: "Thèmes → vidéos" }).press("Enter");
  await expect(page.getByRole("button", { name: "Thèmes → vidéos" })).toHaveAttribute("aria-pressed", "true");
  expect(await overflow()).toBeLessThanOrEqual(0);
});

test("Ava et Léo préparés dans Appareils, au clavier : Max et Emma inchangés, l'admin classique garde l'entrée d'Ava", async ({ page }) => {
  test.setTimeout(90_000);
  const own = (ttsProvider: string | null) => ({ ttsProvider, legacyVoiceId: "" });
  const device = () => ({ output: "voice", avatarProvider: null, characters: { max: own("gradium"), emma: own("fish") } });
  type Saved = Record<"smartphone" | "tablet" | "desktop", { characters: Record<string, unknown> }>;
  let value = { version: 2, smartphone: device(), tablet: device(), desktop: device() } as unknown as Saved;
  const saved: Saved[] = [];
  const { crashes } = await openAdmin(page);
  await page.route("https://**.supabase.co/rest/v1/admin_settings**", async (route) => {
    const request = route.request();
    const row = () => ({ key: "ava_device_services", environment_id: "sandbox-benoit", value, updated_at: "2026-12-24T10:00:00Z" });
    if (request.method() === "POST" || request.method() === "PATCH") {
      const sent = [request.postDataJSON()].flat().find((entry) => entry.key === "ava_device_services" || (entry.value && request.url().includes("ava_device_services")));
      if (!sent) return route.fallback();
      value = sent.value;
      saved.push(sent.value);
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify([row()]) });
    }
    if (request.method() !== "GET" || !new URL(request.url()).searchParams.get("key")?.includes("ava_device_services")) return route.fallback();
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(request.headers().accept?.includes("vnd.pgrst.object") ? row() : [row()]) });
  });

  await page.goto(adminTabPath("devices"));
  const fold = panel(page, "devices").locator("summary", { hasText: "Voix par appareil" });
  await fold.focus();
  await page.keyboard.press("Enter");
  const engines = page.getByRole("region", { name: "Moteur de voix de chaque personnage" });
  await expect(engines.locator("tbody th")).toHaveText(["Max", "Emma", "Ava", "Léo"]);
  const emma = engines.getByRole("row", { name: /^Emma/ }).getByRole("combobox");
  const ava = engines.getByRole("row", { name: /^Ava/ }).getByRole("combobox");
  await expect(emma.first().locator("option:checked")).toHaveText("Fish Audio");
  await emma.last().focus();
  await page.keyboard.press("Tab");
  await expect(ava.first()).toBeFocused();
  await ava.first().selectOption({ label: "Cartesia" });
  await page.getByRole("button", { name: /^Enregistrer/ }).focus();
  await page.keyboard.press("Enter");
  await expect.poll(() => saved.length).toBe(1);
  expect(saved[0].smartphone.characters).toEqual({ max: own("gradium"), emma: own("fish"), ava: own("cartesia") });
  expect(saved[0].tablet).toEqual(device());
  expect(saved[0].desktop).toEqual(device());

  // The classic admin shows its two characters and keeps what is prepared here when it saves the whole object.
  await page.goto(`${adminTabPath("devices")}?admin=classique`);
  const classic = page.getByRole("tabpanel");
  await expect(classic.getByText("Tablette").first()).toBeVisible();
  await expect(classic.getByText("Inactif")).toHaveCount(0);
  await expect(classic).not.toContainText("Chargement…");
  await page.locator("#device-smartphone-output").click();
  await page.getByRole("option", { name: /Suivre|réglage/i }).click();
  await classic.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect.poll(() => saved.length).toBe(2);
  expect(saved[1].smartphone).toMatchObject({ output: "settings", characters: saved[0].smartphone.characters });
  expect(crashes).toEqual([]);
});
