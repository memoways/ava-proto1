import { describe, expect, it } from "vitest";
import { shownPortrait } from "./filmPortraits";

const uploaded = (at: number) => `https://x.example/storage/v1/object/sign/character-portraits/ava/${at}.jpg?token=t`;

describe("film portraits", () => {
  it("shows the film portrait without an upload, or with an older one", () => {
    expect(shownPortrait("ava")).toContain("ava");
    expect(shownPortrait("ava", uploaded(1798645466913))).toBe(shownPortrait("ava"));
  });

  it("lets a later upload, or another address, win", () => {
    expect(shownPortrait("ava", uploaded(1798700000000))).toBe(uploaded(1798700000000));
    expect(shownPortrait("ava", "https://signed.example/ava.jpg")).toBe("https://signed.example/ava.jpg");
  });
});
