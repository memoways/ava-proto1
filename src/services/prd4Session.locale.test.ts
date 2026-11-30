import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  insert: vi.fn(),
  answers: [] as Array<{ data: { id: string } | null; error: { code?: string; message: string } | null }>,
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: vi.fn(() => ({
      insert: (row: unknown) => {
        mocks.insert(row);
        const answer = mocks.answers.shift() ?? { data: { id: "session-1" }, error: null };
        return { select: () => ({ single: async () => answer }) };
      },
    })),
    rpc: () => Promise.resolve({ error: null }),
  },
}));
vi.mock("@/services/gameAuth", () => ({ ensureGameAuth: vi.fn(async () => undefined) }));
vi.mock("@/services/posthogService", () => ({ trackEvent: vi.fn() }));
vi.mock("@/services/environmentContext", () => ({
  getRuntimeContext: () => ({
    environmentId: "sandbox-ulrich",
    contextType: "sandbox",
    campaignId: null,
    testerLabel: null,
    testInvitationId: null,
    startedByUserId: null,
    startedBy: "Ulrich",
  }),
}));

describe("createPRD4Session language (multilingual lot M1)", () => {
  beforeEach(() => {
    mocks.insert.mockClear();
    mocks.answers.length = 0;
  });
  afterEach(async () => {
    (await import("./locale")).resetSessionLocaleForTests();
  });

  it("records French by default and the session language once set", async () => {
    const { createPRD4Session } = await import("./prd4Session");
    const { setSessionLocale } = await import("./locale");
    await createPRD4Session(null, "max");
    expect(mocks.insert.mock.calls[0][0]).toMatchObject({ locale: "fr" });
    setSessionLocale("en");
    await createPRD4Session(null, "max");
    expect(mocks.insert.mock.calls[1][0]).toMatchObject({ locale: "en" });
  });

  it("still starts the session while the locale column is not migrated yet", async () => {
    const { createPRD4Session } = await import("./prd4Session");
    mocks.answers.push({ data: null, error: { code: "PGRST204", message: "Could not find the 'locale' column of 'sessions' in the schema cache" } });
    await expect(createPRD4Session(null, "max")).resolves.toBe("session-1");
    expect(mocks.insert).toHaveBeenCalledTimes(2);
    expect(mocks.insert.mock.calls[1][0]).not.toHaveProperty("locale");
  });

  it("does not hide other insert errors", async () => {
    const { createPRD4Session } = await import("./prd4Session");
    mocks.answers.push({ data: null, error: { code: "42501", message: "new row violates row-level security policy" } });
    await expect(createPRD4Session(null, "max")).rejects.toMatchObject({ code: "42501" });
    expect(mocks.insert).toHaveBeenCalledTimes(1);
  });

  it("recognises only a missing locale column", async () => {
    const { isMissingLocaleColumn } = await import("./prd4Session");
    expect(isMissingLocaleColumn({ code: "42703", message: 'column "locale" of relation "sessions" does not exist' })).toBe(true);
    expect(isMissingLocaleColumn({ code: "PGRST204", message: "Could not find the 'device_class' column" })).toBe(false);
    expect(isMissingLocaleColumn(null)).toBe(false);
  });
});
