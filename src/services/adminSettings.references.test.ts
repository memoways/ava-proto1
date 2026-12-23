/**
 * References of the new admin (lot 1): the exact object the current admin saves when one field
 * changes, for every key that has a screen (key, environment, every field, settings without a
 * screen included). Taken with a fake client on the code before the new admin.
 * A difference here means a save changed: fix the code, never update the snapshot to pass.
 */
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", async () => ({ supabase: (await import("@/test/fakeAdminSettings")).fakeSupabase }));

import { setActiveEnvironment } from "@/services/environmentContext";
import { ADMIN_SETTING_CASES, resetSettingCaches } from "@/test/adminSettingsCases";
import { fakeWrites, resetFakeAdminSettings } from "@/test/fakeAdminSettings";

describe("références : ce que l'admin actuel enregistre", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-23T12:00:00.000Z") });
    resetSettingCaches();
  });
  afterEach(() => {
    vi.useRealTimers();
    setActiveEnvironment("prod");
  });

  for (const environment of ["prod", "sandbox-ulrich", "sandbox-romed"] as const) {
    for (const { key, screen, prod, sandbox, today } of ADMIN_SETTING_CASES) {
      it(`${key} (${screen}) dans ${environment}`, async () => {
        resetFakeAdminSettings([
          { key, environment_id: "prod", value: prod },
          { key, environment_id: "sandbox-ulrich", value: sandbox },
        ]);
        setActiveEnvironment(environment);
        if (key === "ava_speech_performance" && environment === "prod") {
          await expect(today()).rejects.toThrow("réservé à la sandbox");
          expect(fakeWrites()).toEqual([]);
          return;
        }
        await today();
        expect(fakeWrites()).toMatchSnapshot();
      });
    }
  }

  it("couvre chaque clé de réglages de l'inventaire qui a un écran", () => {
    const { settings } = JSON.parse(readFileSync("docs/inventaire_reglages_admin.json", "utf8")) as { settings: Array<{ key: string }> };
    // Not a settings object of `admin_settings` with a screen: tables, a browser preference, a password, two objects without a screen.
    const elsewhere = [
      "character_runtime_profiles", "character_prompts", "characters", "experience_orchestration_versions", "video_triggers",
      "translations_global", "external_test_invitations", "sessions", "rag_lab_pinned_questions", "cinematic_feedback",
      "speech_workshop_documents", "rag_index_state", "ava:admin:service-plans-open:<family>", "public_access.password",
      "ava_questionnaire_followup_settings", "ava_max_prompt_control_settings",
    ];
    const keys = [...new Set(settings.map((setting) => setting.key))].filter((key) => !elsewhere.includes(key));
    expect(ADMIN_SETTING_CASES.map((entry) => entry.key).sort()).toEqual(keys.sort());
  });
});
