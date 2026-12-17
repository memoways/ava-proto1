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
});
