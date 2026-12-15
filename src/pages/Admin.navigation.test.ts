import { describe, expect, it } from "vitest";
import {
  LEGACY_GROUP,
  MOVED_ADMIN_PATHS,
  TAB_GROUPS,
  adminSessionPath,
  adminTabPath,
  movedAdminPath,
  resolveAdminPath,
} from "@/services/adminNavigation";

describe("Admin navigation invariants", () => {
  it("exposes the account / sandbox guide group first", () => {
    const account = TAB_GROUPS[0];
    expect(account?.id).toBe("account");
    expect(account?.path).toBe("mon-compte");
    expect(account?.tabs.map((tab) => tab.id)).toEqual(["sandbox-guide", "test-invitations", "architecture"]);
  });

  it("keeps every protected Technique avancée page visible", () => {
    const technique = TAB_GROUPS.find((group) => group.id === "tech");
    expect(technique?.label).toContain("Technique avancée");
    expect(technique?.tabs.map((tab) => tab.id)).toEqual([
      "stt",
      "rag",
      "llm",
      "voice",
      "streaming-avatar",
      "usage",
      "voice-usage",
      "avatar-usage",
    ]);
  });

  it("splits the experience in three groups, apart from Qualité", () => {
    const tabs = (id: string) => TAB_GROUPS.find((group) => group.id === id)?.tabs.map((tab) => tab.id);
    expect(tabs("conversation")).toEqual(["gamemaster", "character-runtime", "gm-settings", "speech-workshop"]);
    expect(tabs("video")).toEqual(["video-triggers", "extracts", "video-decisions", "video-import"]);
    expect(tabs("diffusion")).toEqual(["devices", "festival", "locales", "compare-environments"]);
    expect(tabs("experience")).toBeUndefined();
    expect(TAB_GROUPS.find((group) => group.id === "quality")?.tabs.map((tab) => tab.id)).toEqual([
      "alerts",
      "latency",
      "latency-telemetry",
      "max-test",
      "eval-judge",
      "pipeline",
    ]);
  });

  it("keeps validator views only in the explicit legacy group", () => {
    expect(LEGACY_GROUP.tabs.map((tab) => tab.id)).toEqual(["validator", "metrics"]);
    expect(TAB_GROUPS.flatMap((group) => group.tabs).map((tab) => tab.id)).not.toContain("validator");
  });

  it("assigns a unique human-readable path to every admin page", () => {
    const pages = [...TAB_GROUPS, LEGACY_GROUP].flatMap((group) =>
      group.tabs.map((tab) => adminTabPath(tab.id)),
    );
    expect(new Set(pages).size).toBe(pages.length);
    expect(pages.every((path) => path.startsWith("/admin/") && !path.includes("?tab="))).toBe(true);
    expect(adminTabPath("sessions")).toBe("/admin/donnees/sessions");
    expect(adminTabPath("speech-workshop")).toBe("/admin/conversation/atelier-de-parole");
    expect(adminTabPath("llm")).toBe("/admin/technique/configuration-llm");
    expect(adminTabPath("latency")).toBe("/admin/qualite/latence-et-blocages");
    expect(adminTabPath("eval-judge")).toBe("/admin/qualite/llm-as-judge");
    expect(adminTabPath("sandbox-guide")).toBe("/admin/mon-compte/mode-emploi");
    expect(adminTabPath("test-invitations")).toBe("/admin/mon-compte/invitations-de-test");
  });

  it("describes every group and page on hover", () => {
    for (const group of [...TAB_GROUPS, LEGACY_GROUP]) {
      expect(group.description.length).toBeGreaterThan(0);
      for (const tab of group.tabs) expect(tab.description.length, tab.id).toBeGreaterThan(0);
    }
  });

  it.each([
    ["/admin/experience/atelier-de-parole", "speech-workshop"],
    ["/admin/experience/orchestration", "gamemaster"],
    ["/admin/experience/reglages-game-master", "gm-settings"],
    ["/admin/experience/reglages-personnages", "character-runtime"],
    ["/admin/experience/cinematiques", "video-triggers"],
    ["/admin/experience/extraits", "extracts"],
    ["/admin/experience/decisions-video", "video-decisions"],
    ["/admin/experience/importation-video", "video-import"],
    ["/admin/experience/appareils", "devices"],
    ["/admin/experience/langues", "locales"],
    ["/admin/experience/comparer-environnements", "compare-environments"],
    ["/admin/mon-compte/comparer-environnements", "compare-environments"],
    ["/admin/experience/fonctionnement", "architecture"],
  ])("keeps the old address %s working", (oldPath, tabId) => {
    expect(movedAdminPath(oldPath)).toBe(adminTabPath(tabId));
    expect(movedAdminPath(`${oldPath}/`)).toBe(adminTabPath(tabId));
  });

  it("only redirects addresses that no longer name a page", () => {
    expect(Object.keys(MOVED_ADMIN_PATHS)).toHaveLength(13);
    for (const [oldPath, newPath] of Object.entries(MOVED_ADMIN_PATHS)) {
      expect(resolveAdminPath(oldPath)).toBeNull();
      expect(resolveAdminPath(newPath)).not.toBeNull();
    }
    expect(movedAdminPath("/admin/video/extraits")).toBeNull();
  });

  it("resolves canonical pages and session detail URLs", () => {
    expect(resolveAdminPath("/admin/mon-compte/mode-emploi")).toEqual({
      group: "account",
      tab: "sandbox-guide",
      sessionId: null,
    });
    expect(resolveAdminPath("/admin/mon-compte/invitations-de-test")).toEqual({
      group: "account",
      tab: "test-invitations",
      sessionId: null,
    });
    expect(resolveAdminPath("/admin/conversation/reglages-game-master")).toEqual({
      group: "conversation",
      tab: "gm-settings",
      sessionId: null,
    });
    expect(adminSessionPath("session 42")).toBe("/admin/donnees/sessions/session%2042");
    expect(resolveAdminPath("/admin/donnees/sessions/session%2042")).toEqual({
      group: "data",
      tab: "sessions",
      sessionId: "session 42",
    });
    expect(resolveAdminPath("/admin/chemin/inconnu")).toBeNull();
    expect(resolveAdminPath("/admin/donnees/sessions/%E0%A4%A")).toBeNull();
  });
});
