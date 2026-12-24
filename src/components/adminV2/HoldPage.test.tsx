import { useState } from "react";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useUnsavedChanges } from "@/components/admin/unsaved/context";
import { renderAdmin } from "@/test/adminPage";
import { useHoldPage } from "./useHoldPage";

let finish: () => void;
function Page() {
  const [text, setText] = useState("a");
  const [saving, setSaving] = useState(false);
  const [reading, setReading] = useState(false);
  const wait = (set: (busy: boolean) => void) => () => { set(true); return new Promise<void>((done) => { finish = () => { set(false); done(); }; }); };
  useUnsavedChanges({ dirty: true, label: "Page", saving, save: wait(setSaving) });
  useHoldPage(reading);
  return <><input aria-label="Texte" value={text} onChange={(event) => setText(event.target.value)} /><button onClick={() => void wait(setReading)()}>Relire</button></>;
}
const held = () => screen.getByLabelText("Texte").closest<HTMLElement & { inert: boolean }>("div")!.inert;

describe("page tenue pendant un enregistrement", () => {
  it("personne ne peut taper un texte que la réponse effacerait, et le focus revient", async () => {
    renderAdmin(<Page />);
    screen.getByLabelText("Texte").focus();
    expect(held()).toBeFalsy();
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    await waitFor(() => expect(held()).toBe(true));
    // jsdom keeps the focus; a browser gives it to the body.
    (document.activeElement as HTMLElement).blur();
    act(() => finish());
    await waitFor(() => expect(held()).toBe(false));
    expect(screen.getByLabelText("Texte")).toHaveFocus();
  });

  it("une relecture la tient aussi", async () => {
    renderAdmin(<Page />);
    fireEvent.click(screen.getByRole("button", { name: "Relire" }));
    await waitFor(() => expect(held()).toBe(true));
    act(() => finish());
    await waitFor(() => expect(held()).toBe(false));
  });
});
