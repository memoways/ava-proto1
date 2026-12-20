import { describe, expect, it } from "vitest";
import { emptyLocaleServices } from "@/services/locale";
import { listeningEffect, modifiedServiceCounts, servicesSummary } from "./localeServicesSummary";

describe("listeningEffect (Admin › Diffusion › Langues)", () => {
  it("reads the rule of PR 580: empty, regional form, detection, other code", () => {
    expect(listeningEffect("en", "")).toMatchObject({ kind: "session", text: "Le jeu comprend seulement l'anglais." });
    expect(listeningEffect("en", "en-GB")).toMatchObject({ kind: "regional", text: "Le jeu comprend seulement l'anglais, accent « en-GB »." });
    for (const code of ["multi", "AUTO", "any"]) {
      expect(listeningEffect("en", code)).toMatchObject({
        kind: "detection",
        text: "Le jeu devine la langue du joueur ; il comprend moins bien, surtout en français.",
      });
    }
    expect(listeningEffect("en", "de-CH").kind).toBe("ignored");
    expect(listeningEffect("fr", "xyz").text).toBe("« xyz » n'est pas reconnu : le jeu comprend seulement le français.");
  });

  it("counts the settings changed from nothing set", () => {
    const entry = emptyLocaleServices();
    expect(modifiedServiceCounts(entry)).toEqual({ listening: 0, voice: 0, avatar: 0, devices: 0 });
    expect(servicesSummary("Anglais", "en", entry)).toBe("Anglais : écoute la langue de la partie · rien de modifié");
    entry.stt.dictionary = ["Agotha"];
    entry.characters.max.voices = { elevenlabs: "x" };
    entry.devices.desktop.emma = "fish";
    entry.avatar.provider = "anam";
    entry.stt.languageCode = "multi";
    expect(modifiedServiceCounts(entry)).toEqual({ listening: 1, voice: 1, avatar: 1, devices: 1 });
    expect(servicesSummary("Anglais", "en", entry)).toBe("Anglais : devine la langue du joueur · 4 réglages modifiés");
  });
});
