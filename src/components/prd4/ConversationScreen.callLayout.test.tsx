import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import ConversationScreen from "./ConversationScreen";
import { tagSpokenWith } from "@/services/characterConversation";

const baseProps = {
  layout: "call" as const,
  audioState: "idle" as const,
  userSubtitle: "",
  maxSubtitle: "",
  conversationLog: [],
  sessionTimeRemaining: "09:41",
  onPTTPress: vi.fn(),
  onPTTRelease: vi.fn(),
  onHangUp: vi.fn(),
  activeCharacter: "max" as const,
};

describe("ConversationScreen — smartphone call layout", () => {
  it("shows the round portrait, name, status and timer, with no avatar video even when requested", () => {
    const { container } = render(
      <ConversationScreen {...baseProps} portraitUrl="https://signed.example/max.jpg"
        streamingAvatarActive streamingAvatarState="connecting" attachAvatarMedia={vi.fn()} />,
    );
    expect(container.querySelector("[data-layout=call]")).not.toBeNull();
    const portrait = screen.getByTestId("call-portrait");
    expect(portrait).toHaveAttribute("src", "https://signed.example/max.jpg");
    expect(portrait.className).toContain("rounded-full");
    expect(screen.getByRole("heading", { name: "Max" })).toBeInTheDocument();
    expect(screen.getByTestId("call-status")).toHaveTextContent("en ligne");
    expect(screen.getByLabelText("Temps restant")).toHaveTextContent("09:41");
    expect(container.querySelector("video")).toBeNull();
    expect(container.querySelector("canvas")).toBeNull();
    expect(screen.queryByText("Connexion vidéo…")).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Flux vidéo en direct/)).not.toBeInTheDocument();
  });

  it("falls back to the bundled portrait and follows speaking and listening states", () => {
    const { rerender } = render(<ConversationScreen {...baseProps} activeCharacter="emma" audioState="max_speaking" />);
    expect(screen.getByTestId("call-portrait").getAttribute("src")).toMatch(/emma/);
    expect(screen.getByRole("heading", { name: "Emma" })).toBeInTheDocument();
    expect(screen.getByTestId("call-status")).toHaveTextContent("parle");
    rerender(<ConversationScreen {...baseProps} activeCharacter="emma" handsFree handsFreeListening onToggleHandsFree={vi.fn()} />);
    expect(screen.getByTestId("call-status")).toHaveTextContent("écoute");
  });

  it("keeps the same microphone handlers (push-to-talk and hands-free) and Terminer", () => {
    const onPTTPress = vi.fn();
    const onHangUp = vi.fn();
    const { rerender } = render(<ConversationScreen {...baseProps} onPTTPress={onPTTPress} onHangUp={onHangUp} />);
    fireEvent.click(screen.getByRole("button", { name: "Démarrer l'enregistrement" }));
    expect(onPTTPress).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Terminer l'appel" }));
    expect(onHangUp).toHaveBeenCalledTimes(1);
    const onToggleHandsFree = vi.fn();
    rerender(<ConversationScreen {...baseProps} handsFree onToggleHandsFree={onToggleHandsFree} />);
    fireEvent.click(screen.getByRole("button", { name: "Activer le micro" }));
    expect(onToggleHandsFree).toHaveBeenCalledTimes(1);
  });

  it("reuses the shortcut and cinematic capsules", () => {
    const onCallCharacter = vi.fn();
    const onIgnoreCinematic = vi.fn();
    render(<ConversationScreen {...baseProps} shortcutCharacters={["emma"]} onCallCharacter={onCallCharacter}
      cinematicAnnounced onIgnoreCinematic={onIgnoreCinematic} />);
    fireEvent.click(screen.getByRole("button", { name: "Appeler Emma" }));
    expect(screen.getByTestId("cinematic-announced")).toHaveTextContent("Une vidéo arrive");
    fireEvent.click(screen.getByRole("button", { name: "Ignorer" }));
    expect(onCallCharacter).toHaveBeenCalledExactlyOnceWith("emma");
    expect(onIgnoreCinematic).toHaveBeenCalledTimes(1);
  });

  it("puts the shortcut characters top left and Terminer l'appel top right with the timer below", () => {
    const { container } = render(<ConversationScreen {...baseProps} shortcutCharacters={["emma"]} onCallCharacter={vi.fn()} />);
    const header = container.querySelector("header")!;
    const characters = header.querySelector("[data-call-slot=characters]")!;
    const hangUp = header.querySelector("[data-call-slot=hang-up]")!;
    expect(header.firstElementChild).toBe(characters);
    expect(header.lastElementChild).toBe(hangUp);
    expect(characters.querySelector("[data-character-capsule=shortcut]")).not.toBeNull();
    const [first, second] = [...hangUp.children];
    expect(first).toBe(screen.getByRole("button", { name: "Terminer l'appel" }));
    expect(second).toBe(screen.getByLabelText("Temps restant"));
    expect(hangUp.className).toContain("flex-col");
    expect(hangUp.className).toContain("items-end");
  });

  it("leaves the default video layout unchanged", () => {
    const { container } = render(<ConversationScreen {...baseProps} layout={undefined}
      streamingAvatarActive streamingAvatarState="ready" attachAvatarMedia={vi.fn()} />);
    expect(container.querySelector("[data-layout=call]")).toBeNull();
    expect(container.querySelector("video")).not.toBeNull();
  });

  it("overlay cinematic on the smartphone call screen: portrait hidden, controls kept", () => {
    const { container } = render(<ConversationScreen {...baseProps} audioState="max_speaking" cinematicOverlay />);
    const root = container.querySelector("[data-layout=call]") as HTMLElement;
    expect(root).toHaveAttribute("data-cinematic-overlay", "true");
    expect(root.className).toContain("bg-transparent");
    expect(screen.getByTestId("call-portrait").className).toContain("opacity-0");
    expect(screen.getByRole("button", { name: /Terminer/ })).toBeInTheDocument();
  });

  it("overlay cinematic: no name or status is written over the image", () => {
    const { rerender } = render(<ConversationScreen {...baseProps} audioState="max_speaking" />);
    expect(screen.getByRole("heading", { level: 1 }).className).not.toContain("invisible");
    rerender(<ConversationScreen {...baseProps} audioState="max_speaking" cinematicOverlay />);
    expect(screen.getByRole("heading", { level: 1 }).className).toContain("invisible");
    expect(screen.getByTestId("call-status").className).toContain("invisible");
  });

  describe.each(["call", undefined] as const)("overlay cinematic, player's turn (layout %s)", (layout) => {
    const overlay = { ...baseProps, layout, cinematicOverlay: true };

    it("shows what the player is saying at once, readable over the image", () => {
      render(<ConversationScreen {...overlay} audioState="user_speaking" userSubtitle="Où est Ava ce soir ?" />);
      const words = screen.getByTestId("player-words");
      expect(words).toHaveTextContent("Où est Ava ce soir ?");
      expect(words.className).not.toContain("invisible");
      expect(words.className).toContain("bg-black/55");
    });

    it("never shows an older sentence while nobody speaks", () => {
      render(<ConversationScreen {...overlay} audioState="idle"
        conversationLog={[tagSpokenWith({ role: "user", content: "Une ancienne phrase", timestamp: 1 }, "max")]} />);
      expect(screen.queryByTestId("player-words")).toBeNull();
    });

    it("signals that the player may speak, hands free and push to talk, and not while the character speaks", () => {
      const { rerender } = render(<ConversationScreen {...overlay} audioState="idle" handsFree handsFreeListening />);
      expect(screen.getByTestId("can-speak")).toBeInTheDocument();
      expect(screen.getByRole("status")).toHaveTextContent("À l'écoute");
      rerender(<ConversationScreen {...overlay} audioState="idle" />);
      expect(screen.getByTestId("can-speak")).toBeInTheDocument();
      rerender(<ConversationScreen {...overlay} audioState="max_speaking" handsFree handsFreeListening />);
      expect(screen.queryByTestId("can-speak")).toBeNull();
      rerender(<ConversationScreen {...overlay} audioState="idle" handsFree handsFreeListening inputHeld />);
      expect(screen.queryByTestId("can-speak")).toBeNull();
      rerender(<ConversationScreen {...overlay} cinematicOverlay={false} audioState="idle" handsFree handsFreeListening />);
      expect(screen.queryByTestId("can-speak")).toBeNull();
    });
  });
});
