import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

vi.mock("@hcaptcha/react-hcaptcha", () => ({ default: () => null }));
vi.mock("@/services/tts", () => ({ generateSpeech: vi.fn() }));
vi.mock("@/services/privacyConsent", () => ({ isPrivacyNoticeEnabled: () => false }));

import WelcomeScreen from "./WelcomeScreen";
import { generateSpeech } from "@/services/tts";

const baseProps = {
  onStart: vi.fn().mockResolvedValue(true),
  privacyPreferences: null,
  onPrivacyChange: vi.fn(),
};

describe("WelcomeScreen — reprise", () => {
  it("ne prépare aucune voix pendant la recherche ou lorsqu'une reprise existe", async () => {
    const onResume = vi.fn().mockResolvedValue(undefined);
    // A microphone already heard on this device: nothing stands before resuming.
    localStorage.setItem("ava_mic_verified", "1");
    const view = render(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <WelcomeScreen {...baseProps} resumeLoading resumeAvailable={false} onResume={onResume} />
      </MemoryRouter>,
    );
    expect(generateSpeech).not.toHaveBeenCalled();

    view.rerender(
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <WelcomeScreen {...baseProps} resumeLoading={false} resumeAvailable onResume={onResume} />
      </MemoryRouter>,
    );
    await waitFor(() => expect(screen.getByRole("button", { name: "Reprendre l’appel" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "Reprendre l’appel" }));
    await waitFor(() => expect(onResume).toHaveBeenCalledOnce());
    expect(baseProps.onStart).not.toHaveBeenCalled();
    expect(generateSpeech).not.toHaveBeenCalled();
  });
});
