import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Fold, LevelPicker, SettingLevels } from "./Levels";
import { SettingRow } from "./SettingRow";
import { Stat } from "./Stat";
import { useAdminV2Root } from "./useAdminV2Root";

const row = (props: Partial<Parameters<typeof SettingRow>[0]> = {}) => render(
  <SettingRow label="Durée" help="Durée maximale." {...props}>{(field) => <input {...field} defaultValue="5" />}</SettingRow>,
);

afterEach(() => vi.useRealTimers());

describe("SettingRow", () => {
  it("nomme le champ et dit la portée, la production et la raison d'un blocage", () => {
    row({ scope: "shared", immediate: true, changed: true, production: "8", blocked: "Réglé ailleurs." });
    expect(screen.getByLabelText("Durée")).toBeDisabled();
    expect(screen.getByLabelText("Durée")).toHaveAccessibleDescription("Modifié, pas encore enregistré Réglé ailleurs. Production : 8");
    for (const text of ["Partagé avec la production", "Effet immédiat", "Modifié, pas encore enregistré", "Production : 8", "Réglé ailleurs."]) {
      expect(screen.getByText(text)).toBeInTheDocument();
    }
  });

  it("nomme un groupe quand il n'y a pas un champ unique", () => {
    render(<SettingRow label="Mesure" help="Lecture." group>{() => <span>12 s</span>}</SettingRow>);
    expect(screen.getByRole("group", { name: "Mesure" })).toHaveTextContent("12 s");
  });
});

describe("bulle d'aide", () => {
  const button = () => screen.getByRole("button", { name: "Aide : Durée" });

  it("s'ouvre et se ferme au toucher ou au clic", () => {
    row();
    expect(screen.queryByRole("tooltip")).toBeNull();
    fireEvent.click(button());
    expect(screen.getByRole("tooltip")).toHaveTextContent("Durée maximale.");
    expect(button()).toHaveAccessibleDescription("Durée maximale.");
    fireEvent.click(button());
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("reste ouverte quand on clique dans son texte", () => {
    row();
    fireEvent.click(button());
    fireEvent.blur(button(), { relatedTarget: screen.getByRole("tooltip") });
    expect(screen.getByRole("tooltip")).toBeInTheDocument();
    fireEvent.blur(button(), { relatedTarget: document.body });
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("s'ouvre au clavier et se ferme avec Échap", () => {
    row();
    // jsdom has no keyboard focus ring: answer for that selector only.
    const help = button();
    const matches = help.matches.bind(help);
    help.matches = ((selector: string) => selector === ":focus-visible" || matches(selector)) as typeof help.matches;
    fireEvent.focus(help);
    expect(screen.getByRole("tooltip")).toBeInTheDocument();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("tooltip")).toBeNull();
  });
});

describe("niveaux", () => {
  it("un niveau fermé reste visible avec son compte et ses modifications", () => {
    const { container, rerender } = render(<SettingLevels view="essentiel" essential={<p>Base</p>} fine={{ count: 7, changed: 2, content: <input aria-label="fin" /> }} expert={{ count: 1, content: <p>Expert</p> }} />);
    const [fine, expert] = Array.from(container.querySelectorAll("details"));
    expect(fine.querySelector("summary")).toHaveTextContent("Réglages fins7 réglages · 2 modifiés");
    expect(expert.querySelector("summary")).toHaveTextContent("Réglages experts1 réglage");
    expect([fine.open, expert.open]).toEqual([false, false]);
    fireEvent.change(screen.getByLabelText("fin"), { target: { value: "gardé" } });
    rerender(<SettingLevels view="tout" essential={<p>Base</p>} fine={{ count: 7, content: <input aria-label="fin" /> }} expert={{ count: 1, content: <p>Expert</p> }} />);
    expect([fine.open, expert.open]).toEqual([true, true]);
    expect(screen.getByLabelText("fin")).toHaveValue("gardé");
  });

  it("un repli intérieur ne ferme pas celui qui le contient", () => {
    const { container } = render(<Fold title="Dehors" count={2} open><Fold title="Dedans" count={1} open><p>x</p></Fold></Fold>);
    const [outer, inner] = Array.from(container.querySelectorAll("details"));
    act(() => { inner.open = false; fireEvent(inner, new Event("toggle", { bubbles: true })); });
    expect([outer.open, inner.open]).toEqual([true, false]);
  });

  it("le choix du niveau est un groupe de boutons radio", () => {
    const onChange = vi.fn();
    render(<LevelPicker value="essentiel" onChange={onChange} />);
    expect(screen.getByRole("radio", { name: "Essentiel" })).toBeChecked();
    fireEvent.click(screen.getByRole("radio", { name: "Tout" }));
    expect(onChange).toHaveBeenCalledWith("tout");
  });
});

it("Stat ne montre jamais zéro pour une mesure absente", () => {
  render(<Stat label="Note" value={null} unit="s" />);
  expect(screen.getByText("Pas de mesure")).toBeInTheDocument();
});

it("la page marque <html> et le remet comme avant", () => {
  const Page = () => { useAdminV2Root(); return null; };
  const { unmount } = render(<Page />);
  expect(document.documentElement.dataset.admin).toBe("v2");
  unmount();
  expect(document.documentElement.hasAttribute("data-admin")).toBe(false);
});
