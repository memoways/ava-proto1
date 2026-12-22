/**
 * French player screens, rendered as they were before lot M3b (multilingual
 * plan): the snapshots were written on main `d2d92494`, before any screen read
 * the catalogue. Lot M3b moved every text to `uiText(key)`; these snapshots
 * prove the French render did not change by one character (non-breaking
 * spaces, apostrophes, markup and classes included).
 *
 * A snapshot that changes means the French shown to players changed: fix the
 * catalogue, never update the snapshot, unless Ulrich asked for that change.
 */
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getSession: vi.fn(async () => ({ data: { session: null } })) },
    functions: { invoke: vi.fn(async () => ({ data: { ok: false }, error: null })) },
  },
}));

vi.mock("@/services/environmentContext", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/services/environmentContext")>()),
  configureRuntimeContext: vi.fn(),
  getAdminUserProfile: vi.fn(async () => null),
  preserveCampaignFromUrl: vi.fn(() => ({ campaignId: null, testerLabel: null })),
}));

vi.mock("@/services/externalTestInvitations", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/services/externalTestInvitations")>()),
  getExternalTestAccessStatus: vi.fn(async () => null),
}));

vi.mock("@/services/experienceOrchestration", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/services/experienceOrchestration")>()),
  getCharacterRuntimeReadiness: vi.fn(async () => null),
}));

import PublicAccessGate from "@/components/PublicAccessGate";
import ExternalTestAccessGate from "@/components/ExternalTestAccessGate";
import ThanksScreen from "@/components/ThanksScreen";
import WelcomeScreen from "@/components/prd4/WelcomeScreen";
import FilmQuestionScreen from "@/components/prd4/FilmQuestionScreen";
import VolunteerBriefingScreen from "@/components/prd4/VolunteerBriefingScreen";
import CharacterSelectScreen from "@/components/prd4/CharacterSelectScreen";
import CallingMaxScreen from "@/components/prd4/CallingMaxScreen";
import ConversationScreen from "@/components/prd4/ConversationScreen";
import QuestionnaireScreenPRD4 from "@/components/prd4/QuestionnaireScreenPRD4";
import Privacy from "@/pages/Privacy";
import { clearVolunteerBriefingProgress } from "@/services/volunteerBriefing";
import { supabase } from "@/integrations/supabase/client";
import type { AudioState } from "@/types";

function html(): string {
  return document.body.innerHTML;
}

async function flush(): Promise<void> {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("French player screens stay identical (lot M3b)", () => {
  beforeEach(() => {
    clearVolunteerBriefingProgress();
    sessionStorage.clear();
  });

  it("public access gate: form, checking and wrong password", async () => {
    render(<PublicAccessGate><p>jeu</p></PublicAccessGate>);
    await flush();
    expect(html()).toMatchSnapshot("form");
    const input = document.getElementById("public-password") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "x" } });
    fireEvent.submit(input.closest("form")!);
    expect(html()).toMatchSnapshot("checking");
    await flush();
    expect(html()).toMatchSnapshot("wrong password");
  });

  it("external test gate: invitation form and admin account notice", async () => {
    render(<MemoryRouter><ExternalTestAccessGate invitationId="inv"><p>jeu</p></ExternalTestAccessGate></MemoryRouter>);
    await flush();
    expect(html()).toMatchSnapshot("invitation form");
    cleanup();
    vi.mocked(supabase.auth.getSession).mockResolvedValueOnce({ data: { session: { user: { is_anonymous: false } } } } as never);
    render(<MemoryRouter><ExternalTestAccessGate invitationId="inv"><p>jeu</p></ExternalTestAccessGate></MemoryRouter>);
    await flush();
    expect(html()).toMatchSnapshot("admin account");
  });

  it("welcome: default, consent notice, resume and selector hidden with French only", () => {
    const props = { onStart: vi.fn(async () => true), privacyPreferences: null, onPrivacyChange: vi.fn() };
    render(<MemoryRouter><WelcomeScreen {...props} locales={["fr"]} locale="fr" onLocaleChange={vi.fn()} /></MemoryRouter>);
    expect(html()).toMatchSnapshot("default");
    cleanup();
    render(<MemoryRouter><WelcomeScreen {...props} videoReady={false} resumeAvailable onResume={vi.fn(async () => undefined)} /></MemoryRouter>);
    expect(html()).toMatchSnapshot("preparing with resume");
    cleanup();
    render(<MemoryRouter><WelcomeScreen {...props} resumeLoading resumeAvailable onResume={vi.fn(async () => undefined)} /></MemoryRouter>);
    expect(html()).toMatchSnapshot("searching call");
    cleanup();
    vi.stubEnv("VITE_PRIVACY_NOTICE_ENABLED", "true");
    render(<MemoryRouter><WelcomeScreen {...props} /></MemoryRouter>);
    expect(html()).toMatchSnapshot("consent notice");
  });

  it("film question", () => {
    render(<FilmQuestionScreen onAnswer={vi.fn()} />);
    expect(html()).toMatchSnapshot();
  });

  it("volunteer briefing: every card, then review mode", () => {
    render(<VolunteerBriefingScreen onComplete={vi.fn()} />);
    expect(html()).toMatchSnapshot("card 1");
    fireEvent.click(document.querySelectorAll("button")[0]);
    expect(html()).toMatchSnapshot("card 2");
    fireEvent.click(document.querySelectorAll("button")[1]);
    expect(html()).toMatchSnapshot("card 3");
    cleanup();
    render(<VolunteerBriefingScreen mode="review" onComplete={vi.fn()} onClose={vi.fn()} />);
    expect(html()).toMatchSnapshot("review");
  });

  it("character choice with its links and the unavailable dialog", async () => {
    render(<CharacterSelectScreen onSelect={vi.fn()} onReviewIntroduction={vi.fn()} onEndExperience={vi.fn()} />);
    await flush();
    expect(html()).toMatchSnapshot("grid");
    const locked = [...document.querySelectorAll("button")].find((button) => button.getAttribute("aria-label")?.endsWith("indisponible"));
    fireEvent.click(locked!);
    expect(html()).toMatchSnapshot("unavailable dialog");
  });

  it("calling screen: ringing then picking up", () => {
    vi.useFakeTimers();
    const gain = { disconnect: vi.fn(), gain: { setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn() }, connect: vi.fn() };
    const oscillator = { type: "", frequency: { value: 0 }, connect: vi.fn(() => gain), start: vi.fn(), stop: vi.fn() };
    vi.stubGlobal("AudioContext", class {
      currentTime = 0;
      destination = {};
      createOscillator = () => oscillator;
      createGain = () => gain;
      close = () => Promise.resolve();
    });
    render(<CallingMaxScreen character="max" situation="Max attend un appel." onAnswered={vi.fn()} onHangUp={vi.fn()} />);
    expect(html()).toMatchSnapshot("ringing");
    act(() => { vi.advanceTimersByTime(20_000); });
    expect(html()).toMatchSnapshot("picking up");
  });

  const conversation = {
    userSubtitle: "",
    maxSubtitle: "",
    conversationLog: [],
    sessionTimeRemaining: "12:00",
    onPTTPress: vi.fn(),
    onPTTRelease: vi.fn(),
    onHangUp: vi.fn(),
    activeCharacter: "max" as const,
  };
  const states: AudioState[] = ["idle", "mic_starting", "user_speaking", "user_finalizing", "max_thinking", "max_speaking"];

  it.each(states)("conversation, push to talk, desktop and touch (%s)", (audioState) => {
    render(<ConversationScreen {...conversation} audioState={audioState} />);
    expect(html()).toMatchSnapshot("desktop");
    cleanup();
    render(<ConversationScreen {...conversation} audioState={audioState} touchFirst />);
    expect(html()).toMatchSnapshot("touch");
  });

  it.each(states)("conversation, hands free, listening or not (%s)", (audioState) => {
    render(<ConversationScreen {...conversation} handsFree audioState={audioState} />);
    expect(html()).toMatchSnapshot("closed");
    cleanup();
    render(<ConversationScreen {...conversation} handsFree handsFreeListening audioState={audioState} activeCharacter="emma" />);
    expect(html()).toMatchSnapshot("listening");
  });

  it("conversation: opening, held input, cinematic, shortcut, call layout, avatar connecting", () => {
    render(<ConversationScreen {...conversation} audioState="idle" openingPending />);
    expect(html()).toMatchSnapshot("opening ptt");
    cleanup();
    render(<ConversationScreen {...conversation} audioState="idle" handsFree openingPending />);
    expect(html()).toMatchSnapshot("opening hands free");
    cleanup();
    render(<ConversationScreen {...conversation} audioState="max_speaking" handsFree handsFreeListening inputHeld cinematicAnnounced onIgnoreCinematic={vi.fn()} />);
    expect(html()).toMatchSnapshot("cinematic announced");
    cleanup();
    render(<ConversationScreen {...conversation} audioState="idle" shortcutCharacters={["emma"]} onCallCharacter={vi.fn()} />);
    expect(html()).toMatchSnapshot("shortcut");
    cleanup();
    render(<ConversationScreen {...conversation} layout="call" audioState="max_thinking" />);
    expect(html()).toMatchSnapshot("call layout");
    cleanup();
    render(<ConversationScreen {...conversation} layout="call" audioState="user_speaking" handsFree handsFreeListening />);
    expect(html()).toMatchSnapshot("call layout listening");
    cleanup();
    render(<ConversationScreen {...conversation} audioState="idle" streamingAvatarActive streamingAvatarState="connecting" attachAvatarMedia={vi.fn()} />);
    expect(html()).toMatchSnapshot("avatar connecting");
  });

  it("written questionnaire, with and without teaser", () => {
    render(<QuestionnaireScreenPRD4 teaserSeen onSubmit={vi.fn()} onSkip={vi.fn()} />);
    expect(html()).toMatchSnapshot("teaser seen");
    cleanup();
    render(<QuestionnaireScreenPRD4 teaserSeen={false} onSubmit={vi.fn()} submitting />);
    expect(html()).toMatchSnapshot("submitting");
  });

  it("end screen, with and without newsletter", () => {
    render(<ThanksScreen onRestart={vi.fn()} newsletterRequested />);
    expect(html()).toMatchSnapshot("newsletter");
    cleanup();
    render(<ThanksScreen onRestart={vi.fn()} />);
    expect(html()).toMatchSnapshot("plain");
  });

  it("privacy page, internal tests and consent mode", () => {
    render(<MemoryRouter><Privacy /></MemoryRouter>);
    expect(html()).toMatchSnapshot("internal tests");
    cleanup();
    vi.stubEnv("VITE_PRIVACY_NOTICE_ENABLED", "true");
    render(<MemoryRouter><Privacy /></MemoryRouter>);
    expect(html()).toMatchSnapshot("consent mode");
  });
});
