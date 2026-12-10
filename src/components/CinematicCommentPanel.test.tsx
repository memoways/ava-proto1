import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import CinematicCommentPanel from "./CinematicCommentPanel";
import CinematicLiveRating from "./CinematicLiveRating";

const props = {
  choice: "missed_here" as const, text: "", partial: "", error: null, hasVideo: false,
  onChoice: () => {}, onText: () => {}, onSave: () => {}, onCancel: () => {},
};

describe("CinematicCommentPanel", () => {
  it("shows nothing when no comment is open", () => {
    const { container } = render(<CinematicCommentPanel {...props} phase="idle" />);
    expect(container).toBeEmptyDOMElement();
  });

  it("while the character finishes its reply, says the conversation microphone is cut", () => {
    render(<CinematicCommentPanel {...props} phase="waiting_reply" />);
    expect(screen.getByTestId("cinematic-comment-status")).toHaveTextContent("Micro de conversation coupé");
  });

  it("shows the words as they are spoken, editable, and saves", () => {
    const onText = vi.fn();
    const onSave = vi.fn();
    const onChoice = vi.fn();
    render(<CinematicCommentPanel {...props} phase="dictating" text="il manquait" partial="le lac" onText={onText} onSave={onSave} onChoice={onChoice} />);
    expect(screen.getByTestId("cinematic-comment-text")).toHaveValue("il manquait");
    expect(screen.getByTestId("cinematic-comment-partial")).toHaveTextContent("le lac");
    expect(screen.getByRole("radio", { name: /Il en manquait une ici/ })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: /Cette cinématique \(aucune ici\)/ })).toBeInTheDocument();
    fireEvent.change(screen.getByTestId("cinematic-comment-text"), { target: { value: "il manquait le lac" } });
    expect(onText).toHaveBeenCalledWith("il manquait le lac");
    fireEvent.click(screen.getByRole("radio", { name: "Hors sujet ici" }));
    expect(onChoice).toHaveBeenCalledWith("off_topic");
    fireEvent.click(screen.getByTestId("cinematic-comment-save"));
    expect(onSave).toHaveBeenCalled();
  });

  it("cannot be saved twice while saving", () => {
    render(<CinematicCommentPanel {...props} phase="saving" />);
    expect(screen.getByTestId("cinematic-comment-save")).toBeDisabled();
    expect(screen.getByTestId("cinematic-comment-cancel")).toBeDisabled();
  });
});

describe("Commentaire button", () => {
  it("is shown in test mode at any turn, without a cinematic, and hidden while a comment is open", () => {
    const onComment = vi.fn();
    const { rerender } = render(<CinematicLiveRating active rating={false} selected={null} onRate={() => {}} onComment={onComment} />);
    fireEvent.click(screen.getByTestId("cinematic-comment-open"));
    expect(onComment).toHaveBeenCalled();
    rerender(<CinematicLiveRating active rating={false} selected={null} onRate={() => {}} onComment={onComment} commentOpen />);
    expect(screen.queryByTestId("cinematic-comment-open")).toBeNull();
  });
});
