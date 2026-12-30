import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import ConversationScreen from "./ConversationScreen";

const props = {
  audioState: "idle" as const,
  userSubtitle: "",
  maxSubtitle: "",
  conversationLog: [],
  sessionTimeRemaining: "12:00",
  onPTTPress: vi.fn(),
  onPTTRelease: vi.fn(),
  onHangUp: vi.fn(),
  activeCharacter: "max" as const,
};
const NAME = "Qui est qui ?";
const opener = () => screen.getByRole("button", { name: NAME });
const panel = () => screen.queryByRole("region", { name: NAME });

describe("« Qui est qui ? »", () => {
  it("n'apparaît pas tant que le réglage est éteint", () => {
    render(<ConversationScreen {...props} />);
    expect(screen.queryByRole("button", { name: NAME })).toBeNull();
  });

  it.each(["video", "call"] as const)("s'ouvre et se referme au second clic, sans toucher à l'appel (%s)", (layout) => {
    const calls = { onPTTPress: vi.fn(), onPTTRelease: vi.fn(), onHangUp: vi.fn(), onToggleHandsFree: vi.fn() };
    render(<ConversationScreen {...props} {...calls} layout={layout} handsFree handsFreeListening whoIsWho />);
    expect(panel()).toBeNull();
    expect(opener()).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(opener());
    expect(opener()).toHaveAttribute("aria-expanded", "true");
    expect(within(panel()!).getAllByRole("listitem").map((item) => [...item.querySelectorAll("p")].map((line) => line.textContent))).toEqual([
      ["Emma et Max", "Enfants : Ava, Léo, Mona (protogyne)"],
      ["Anne et Peter", "Enfant : Louise", "Sœur de Peter : Lise (protogyne)"],
      ["Agotha et Philippe", "Enfant : Karine (protogyne)"],
    ]);
    // One face per person, in the order of the tree; Mona has none yet, so her initial. Peter's sister stands beside the couple.
    expect([...panel()!.querySelectorAll("figcaption")].map((caption) => caption.textContent)).toEqual([
      "Emma", "Max", "Ava", "Léo", "Mona (protogyne)",
      "Anne", "Peter", "Sœur de Peter : Lise (protogyne)", "Louise",
      "Agotha", "Philippe", "Karine (protogyne)",
    ]);
    expect(panel()!.querySelectorAll("img")).toHaveLength(11);
    expect(screen.getByRole("button", { name: "Terminer l'appel" })).toBeEnabled();
    fireEvent.click(opener());
    expect(panel()).toBeNull();
    Object.values(calls).forEach((call) => expect(call).not.toHaveBeenCalled());
  });

  it("se ferme par la croix et par Échap, et rend la main au bouton", () => {
    render(<ConversationScreen {...props} whoIsWho />);
    fireEvent.click(opener());
    fireEvent.click(screen.getByRole("button", { name: "Fermer" }));
    expect(panel()).toBeNull();
    expect(opener()).toHaveFocus();
    fireEvent.click(opener());
    screen.getByRole("button", { name: "Fermer" }).focus();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(panel()).toBeNull();
    expect(opener()).toHaveFocus();
  });

  it("à la souris, laisse la barre Espace au micro", () => {
    const onPTTPress = vi.fn();
    render(<ConversationScreen {...props} onPTTPress={onPTTPress} whoIsWho />);
    opener().focus();
    fireEvent.click(opener(), { detail: 1 });
    expect(opener()).not.toHaveFocus();
    fireEvent.click(screen.getByRole("button", { name: "Fermer" }), { detail: 1 });
    expect(opener()).not.toHaveFocus();
    fireEvent.keyDown(document.activeElement!, { code: "Space", key: " " });
    expect(onPTTPress).toHaveBeenCalledTimes(1);
  });

  it("ne prend pas le curseur d'un champ voisin quand Échap le ferme", () => {
    render(<><ConversationScreen {...props} whoIsWho /><textarea aria-label="Commentaire" /></>);
    fireEvent.click(opener(), { detail: 1 });
    screen.getByLabelText("Commentaire").focus();
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(panel()).toBeNull();
    expect(screen.getByLabelText("Commentaire")).toHaveFocus();
  });

  it("se range pendant une vidéo posée sur l'appel", () => {
    const { rerender } = render(<ConversationScreen {...props} whoIsWho />);
    fireEvent.click(opener());
    rerender(<ConversationScreen {...props} whoIsWho cinematicOverlay />);
    expect(panel()).toBeNull();
    expect(screen.queryByRole("button", { name: NAME })).toBeNull();
    rerender(<ConversationScreen {...props} whoIsWho />);
    expect(opener()).toHaveAttribute("aria-expanded", "false");
  });

  it("donne des cibles de 44 px au doigt", () => {
    render(<ConversationScreen {...props} whoIsWho touchFirst />);
    expect(opener().className).toContain("min-h-11");
    fireEvent.click(opener());
    expect(screen.getByRole("button", { name: "Fermer" }).className).toContain("h-11");
  });
});
