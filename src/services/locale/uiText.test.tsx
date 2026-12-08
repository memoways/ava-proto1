import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const translations = vi.hoisted(() => ({ load: vi.fn() }));
vi.mock("./translations", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./translations")>()),
  loadUiTranslations: translations.load,
}));

import { UiTextProvider, useUiText, useUiTextLocale } from "./uiText";
import type { Locale } from "./locales";

function Probe() {
  const uiText = useUiText();
  return <p data-testid="probe" lang={useUiTextLocale()}>{uiText("welcome.start")} | {uiText("welcome.resume")}</p>;
}

async function flush() {
  await act(async () => { await Promise.resolve(); await Promise.resolve(); });
}

describe("UiTextProvider (lot M3b)", () => {
  afterEach(() => translations.load.mockReset());

  it("shows the catalogue French without a provider or in French, with no read", () => {
    render(<Probe />);
    expect(screen.getByTestId("probe").textContent).toBe("Commencer | Reprendre l’appel");
    render(<UiTextProvider locale="fr" environmentId="prod"><Probe /></UiTextProvider>);
    expect(translations.load).not.toHaveBeenCalled();
  });

  it("switches every text at once when the translations arrive, French for a missing one", async () => {
    let resolve: (value: Map<string, string>) => void = () => undefined;
    translations.load.mockReturnValue(new Promise((done) => { resolve = done; }));
    const onMissing = vi.fn();
    const view = (locale: Locale) => <UiTextProvider locale={locale} environmentId="sandbox-benoit" onMissing={onMissing}><Probe /></UiTextProvider>;
    const { rerender } = render(view("fr"));
    rerender(view("en"));
    // Still loading: the screen keeps what it showed, no flash.
    expect(screen.getByTestId("probe").textContent).toBe("Commencer | Reprendre l’appel");
    await act(async () => { resolve(new Map([["welcome.start", "Start"]])); });
    expect(screen.getByTestId("probe").textContent).toBe("Start | Reprendre l’appel");
    expect(screen.getByTestId("probe").getAttribute("lang")).toBe("en");
    expect(translations.load).toHaveBeenCalledWith("en", "sandbox-benoit");
    expect(onMissing).toHaveBeenCalledWith(expect.objectContaining({ key: "welcome.resume", locale: "en", environmentId: "sandbox-benoit" }));
    rerender(view("fr"));
    expect(screen.getByTestId("probe").textContent).toBe("Commencer | Reprendre l’appel");
    expect(screen.getByTestId("probe").getAttribute("lang")).toBe("fr");
  });

  it("a failed read shows French instead of breaking the screen", async () => {
    translations.load.mockRejectedValue(new Error("offline"));
    render(<UiTextProvider locale="en" environmentId="prod" onMissing={vi.fn()}><Probe /></UiTextProvider>);
    await flush();
    expect(screen.getByTestId("probe").textContent).toBe("Commencer | Reprendre l’appel");
    expect(screen.getByTestId("probe").getAttribute("lang")).toBe("en");
  });
});
