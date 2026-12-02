import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import ConversationScreen from "./ConversationScreen";
import { tagSpokenWith } from "@/services/characterConversation";

const baseProps = {
  audioState: "idle" as const,
  userSubtitle: "",
  maxSubtitle: "",
  sessionTimeRemaining: "12:00",
  onPTTPress: vi.fn(),
  onPTTRelease: vi.fn(),
  onHangUp: vi.fn(),
};

describe("ConversationScreen", () => {
  it("voice-only keeps user transcription, hides character dialogue and keeps status, microphone and hang-up", () => {
    render(<ConversationScreen {...baseProps} handsFree handsFreeListening activeCharacter="max" audioState="max_speaking"
      userSubtitle="Parole du joueur" maxSubtitle="Parole du personnage" conversationLog={[tagSpokenWith({ role: "user", content: "Parole du joueur", timestamp: 1 }, "max")]} />);
    expect(screen.getByText("« Parole du joueur »")).toBeInTheDocument();
    expect(screen.queryByText("Parole du personnage")).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Max répond");
    expect(screen.getByRole("button", { name: "Couper le micro" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Terminer l'appel" })).toBeInTheDocument();
  });

  it("never offers a passage to another character without a shortcut target", () => {
    render(<ConversationScreen {...baseProps} activeCharacter="max" audioState="max_speaking" conversationLog={[]} />);
    expect(screen.queryByRole("button", { name: /^Appeler / })).not.toBeInTheDocument();
    expect(screen.queryByTestId("call-shortcuts")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Passage vers/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Rester avec/ })).not.toBeInTheDocument();
  });

  it.each(["audio", "idle"] as const)("keeps \"Terminer l'appel\" always active and wired to the hang-up (%s)", (kind) => {
    const hangUp = vi.fn();
    render(<ConversationScreen {...baseProps} activeCharacter="max" conversationLog={[]} onHangUp={hangUp}
      audioState={kind === "audio" ? "max_speaking" : "idle"} />);
    const button = screen.getByRole("button", { name: "Terminer l'appel" });
    expect(button).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Terminer l'expérience" })).not.toBeInTheDocument();
    fireEvent.click(button);
    expect(hangUp).toHaveBeenCalledOnce();
  });

  it("shows one shortcut button per target at the top left and calls the chosen character", () => {
    const onCall = vi.fn();
    render(<ConversationScreen {...baseProps} activeCharacter="max" conversationLog={[]}
      shortcutCharacters={["emma"]} onCallCharacter={onCall} />);
    const shortcuts = screen.getByTestId("call-shortcuts");
    expect(shortcuts.closest("header")).not.toBeNull();
    const call = within(shortcuts).getByRole("button", { name: "Appeler Emma" });
    expect(screen.getAllByRole("button", { name: /^Appeler / })).toHaveLength(1);
    expect(call).toBeEnabled();
    fireEvent.click(call);
    expect(onCall).toHaveBeenCalledExactlyOnceWith("emma");
  });

  it("lists both targets when two characters qualify", () => {
    render(<ConversationScreen {...baseProps} activeCharacter="max" conversationLog={[]}
      shortcutCharacters={["max", "emma"]} onCallCharacter={vi.fn()} />);
    expect(screen.getAllByRole("button", { name: /^Appeler / })).toHaveLength(2);
  });

  it("uses the portrait runtime of the active character", () => {
    render(
      <ConversationScreen
        {...baseProps}
        activeCharacter="emma"
        portraitUrl="https://portraits.example/emma-runtime.jpg"
        conversationLog={[]}
      />,
    );

    expect(screen.getByRole("img", { name: "Portrait d’Emma" }))
      .toHaveAttribute("src", "https://portraits.example/emma-runtime.jpg");
  });
});

it('holds push-to-talk while a cinematic is announced, without hiding the reply status', () => {
  const press = vi.fn();
  const status = render(<ConversationScreen {...baseProps} activeCharacter="max" conversationLog={[]} inputHeld
    handsFree handsFreeListening audioState="max_speaking" />);
  expect(screen.getByText('Max répond')).toBeInTheDocument();
  expect(screen.queryByText(/tu peux l'interrompre/)).not.toBeInTheDocument();
  status.unmount();
  const { rerender } = render(<ConversationScreen {...baseProps} activeCharacter="max" conversationLog={[]} inputHeld onPTTPress={press} />);
  expect(screen.getByRole('button', { name: "Démarrer l'enregistrement" })).toBeDisabled();
  fireEvent.keyDown(window, { code: 'Space' });
  expect(press).not.toHaveBeenCalled();
  rerender(<ConversationScreen {...baseProps} activeCharacter="max" conversationLog={[]} onPTTPress={press} />);
  expect(screen.getByRole('button', { name: "Démarrer l'enregistrement" })).toBeEnabled();
  fireEvent.keyDown(window, { code: 'Space' });
  expect(press).toHaveBeenCalledTimes(1);
});

it('announces a coming video in the header column, under the characters, with Ignorer', () => {
  const ignore = vi.fn();
  render(<ConversationScreen {...baseProps} activeCharacter="max" conversationLog={[]} inputHeld cinematicAnnounced onIgnoreCinematic={ignore} />);
  const capsule = screen.getByTestId('cinematic-announced');
  expect(capsule).toHaveTextContent('Une vidéo arrive');
  expect(capsule.closest('header')).not.toBeNull();
  const characters = capsule.parentElement!;
  expect(characters.querySelector('[data-character-capsule="current"]')).not.toBeNull();
  expect(capsule.className).not.toMatch(/\b(fixed|absolute)\b/);
  fireEvent.click(within(capsule).getByRole('button', { name: 'Ignorer' }));
  expect(ignore).toHaveBeenCalledTimes(1);
});

it('leaves Space on a focused shortcut button to its native activation without opening the microphone', () => {
  const press = vi.fn();
  render(<ConversationScreen {...baseProps} activeCharacter="emma" conversationLog={[]}
    shortcutCharacters={['max']} onCallCharacter={vi.fn()} onPTTPress={press} />);
  const call = screen.getByRole('button', { name: 'Appeler Max' });
  call.focus();
  fireEvent.keyDown(call, { code: 'Space', key: ' ' });
  expect(press).not.toHaveBeenCalled();
});

it("overlay cinematic: the character's image gives way to the video, the conversation controls stay", () => {
  const { container, rerender } = render(<ConversationScreen {...baseProps} activeCharacter="max" audioState="max_speaking"
    conversationLog={[]} streamingAvatarActive streamingAvatarState="speaking" attachAvatarMedia={vi.fn()} />);
  const root = container.firstElementChild as HTMLElement;
  expect(root).not.toHaveAttribute("data-cinematic-overlay");
  expect(root.className).toContain("bg-background");
  const avatar = screen.getByLabelText("Flux vidéo en direct de Max");

  rerender(<ConversationScreen {...baseProps} activeCharacter="max" audioState="max_speaking" cinematicOverlay
    conversationLog={[]} streamingAvatarActive streamingAvatarState="speaking" attachAvatarMedia={vi.fn()} />);
  expect(root).toHaveAttribute("data-cinematic-overlay", "true");
  expect(root.className).toContain("bg-transparent");
  // The avatar media stays mounted (its voice goes on), only invisible.
  expect(screen.getByLabelText("Flux vidéo en direct de Max")).toBe(avatar);
  expect(avatar.className).toContain("opacity-0");
  expect(screen.getByRole("button", { name: "Terminer l'appel" })).toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent("Max répond");
  // Nothing is darkened or written over the video image.
  expect(root.querySelector(".bg-gradient-none, [aria-hidden].pointer-events-none.absolute.inset-0.opacity-0")).not.toBeNull();
});
