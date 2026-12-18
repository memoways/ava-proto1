import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import CinematicLiveRating from "./CinematicLiveRating";

describe("CinematicLiveRating", () => {
  it("shows nothing outside the test mode", () => {
    const { container } = render(<CinematicLiveRating active={false} rating selected={null} onRate={() => {}} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("shows the banner alone when no cinematic plays", () => {
    render(<CinematicLiveRating active rating={false} selected={null} onRate={() => {}} />);
    expect(screen.getByText("Mode test cinématiques")).toBeInTheDocument();
    expect(screen.queryByTestId("cinematic-live-rating")).toBeNull();
  });

  it("rates with one tap, the selected pastille marked", () => {
    const onRate = vi.fn();
    render(<CinematicLiveRating active rating selected={3} onRate={onRate} />);
    const buttons = screen.getAllByRole("radio");
    expect(buttons.map((button) => button.textContent)).toEqual(["0", "1", "2", "3", "4", "5"]);
    expect(screen.getByRole("radio", { name: "3 : acceptable" })).toHaveAttribute("aria-checked", "true");
    fireEvent.click(screen.getByRole("radio", { name: "0 : contresens" }));
    expect(onRate).toHaveBeenCalledWith(0);
  });

  it("names what is rated: a cinematic or a film extract", () => {
    const { rerender } = render(<CinematicLiveRating active rating selected={null} onRate={() => {}} />);
    expect(screen.getByRole("radiogroup").getAttribute("aria-label")).toMatch(/^Noter cette cinématique/);
    rerender(<CinematicLiveRating active rating extract selected={null} onRate={() => {}} />);
    expect(screen.getByRole("radiogroup").getAttribute("aria-label")).toMatch(/^Noter cet extrait du film/);
  });

  it("keeps the pastilles after the video, with its title, and lets it be set aside", () => {
    const onRate = vi.fn();
    const onDismissLate = vi.fn();
    const props = { active: true, selected: null, onRate, onDismissLate, late: { title: "Dimanche au lac", extract: true, others: 1 } };
    const { rerender } = render(<CinematicLiveRating {...props} rating={false} />);
    expect(screen.getByTestId("cinematic-late-title")).toHaveTextContent("Extrait d'avant : « Dimanche au lac » · encore 1 à noter");
    expect(screen.getByRole("radiogroup").getAttribute("aria-label")).toMatch(/^Noter après coup l'extrait « Dimanche au lac »/);
    fireEvent.click(screen.getByRole("radio", { name: /^4 :/ }));
    expect(onRate).toHaveBeenCalledWith(4);
    fireEvent.click(screen.getByRole("button", { name: "Ne pas noter cette vidéo" }));
    expect(onDismissLate).toHaveBeenCalledTimes(1);
    // A video on screen comes first; an open comment hides the late bar.
    rerender(<CinematicLiveRating {...props} rating />);
    expect(screen.queryByTestId("cinematic-late-title")).toBeNull();
    rerender(<CinematicLiveRating {...props} rating={false} commentOpen />);
    expect(screen.queryByTestId("cinematic-live-rating")).toBeNull();
  });
});
