import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import LineBusyScreen from "./LineBusyScreen";
import type { LineStatus } from "@/services/conversationSeats";

async function advance(ms: number) {
  await act(async () => { await vi.advanceTimersByTimeAsync(ms); });
}

function show(status: () => LineStatus | null, retryAfterSeconds = 125) {
  const onCall = vi.fn();
  const onBack = vi.fn();
  render(<LineBusyScreen character="max" retryAfterSeconds={retryAfterSeconds}
    checkLine={async () => status()} onCall={onCall} onBack={onBack} />);
  return { onCall, onBack };
}

describe("LineBusyScreen", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { cleanup(); vi.useRealTimers(); });

  it("counts down, says the place is not reserved, and offers no call while the line is busy", async () => {
    let left = 125;
    const { onBack } = show(() => ({ free: false, retryAfterSeconds: left }));
    expect(screen.getByText("Max est déjà en ligne")).toBeInTheDocument();
    expect(screen.getByRole("timer")).toHaveTextContent("2:05");
    expect(screen.getByText(/pas réservée/)).toBeInTheDocument();
    left = 117;
    await advance(8_000);
    expect(screen.getByRole("timer")).toHaveTextContent("1:57");
    expect(screen.queryByRole("button", { name: /Appeler|Réessayer/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Revenir aux personnages" }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it("offers the call as soon as the line is free, even before the countdown ends", async () => {
    const { onCall } = show(() => ({ free: true, retryAfterSeconds: 0 }), 600);
    await advance(8_000);
    expect(screen.getByText("La ligne est libre !")).toBeInTheDocument();
    expect(screen.queryByRole("timer")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Appeler Max" }));
    expect(onCall).toHaveBeenCalledTimes(1);
  });

  it("goes back to the countdown when somebody else took the line", async () => {
    let status: LineStatus = { free: true, retryAfterSeconds: 0 };
    show(() => status, 60);
    await advance(8_000);
    status = { free: false, retryAfterSeconds: 900 };
    await advance(8_000);
    expect(screen.getByRole("timer")).toHaveTextContent("15:00");
    expect(screen.queryByRole("button", { name: "Appeler Max" })).toBeNull();
  });

  it("at zero: still busy says any moment now; no answer from the server lets the player retry", async () => {
    let status: LineStatus | null = { free: false, retryAfterSeconds: 0 };
    const { onCall } = show(() => status, 5);
    await advance(8_000);
    expect(screen.getByText(/d’un instant à l’autre/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Réessayer/ })).toBeNull();
    status = null;
    await advance(8_000);
    fireEvent.click(screen.getByRole("button", { name: "Réessayer d’appeler Max" }));
    expect(onCall).toHaveBeenCalledTimes(1);
  });
});
