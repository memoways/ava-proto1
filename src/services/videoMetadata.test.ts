import { describe, expect, it } from "vitest";
import {
  ALL_CHARACTERS,
  extractTranscriptStatus,
  isExtractTranscriptReliable,
  isMissingExtractColumnError,
  isMissingMemoryRefColumnError,
  isMissingAfterReplyColumnError,
  parseVideoMemoryRefs,
  mapVideoDialogue,
  mapVideoTranscription,
  isMissingVideoMetadataColumnError,
  mapVideoCharacters,
  mapVideoNature,
  mapVideoDurationSeconds,
  VIDEO_DURATION_PROPERTY,
} from "../../supabase/functions/_shared/videoMetadata";

describe("video Nature mapping", () => {
  it("reconnaît les deux valeurs Notion", () => {
    expect(mapVideoNature("Extrait du film")).toBe("extract");
    expect(mapVideoNature("Vidéo transformée")).toBe("transformed");
  });

  it("tolère casse, accents et espaces", () => {
    expect(mapVideoNature("  extrait  DU film ")).toBe("extract");
    expect(mapVideoNature("video transformee")).toBe("transformed");
  });

  it("vide ou inconnu → vidéo transformée", () => {
    expect(mapVideoNature(null)).toBe("transformed");
    expect(mapVideoNature(undefined)).toBe("transformed");
    expect(mapVideoNature("")).toBe("transformed");
    expect(mapVideoNature("Bande-annonce")).toBe("transformed");
  });
});

describe("video Personnages mapping", () => {
  it("convertit les noms en identifiants", () => {
    expect(mapVideoCharacters(["Max", "Emma"])).toEqual(["max", "emma"]);
    expect(mapVideoCharacters(["Léo", "Ava"])).toEqual(["leo", "ava"]);
  });

  it("vide → tout le monde", () => {
    expect(mapVideoCharacters([])).toEqual([ALL_CHARACTERS]);
    expect(mapVideoCharacters(null)).toEqual([ALL_CHARACTERS]);
    expect(mapVideoCharacters(["  "])).toEqual([ALL_CHARACTERS]);
  });

  it("« Tous » l'emporte sur les autres valeurs", () => {
    expect(mapVideoCharacters(["Max", "Tous"])).toEqual([ALL_CHARACTERS]);
    expect(mapVideoCharacters(["TOUS"])).toEqual([ALL_CHARACTERS]);
  });

  it("garde les valeurs inconnues normalisées, sans doublon", () => {
    expect(mapVideoCharacters(["Émilie Rose", "max", "Max"])).toEqual(["emilie_rose", "max"]);
  });
});

describe("missing metadata column detection", () => {
  it("détecte une colonne absente (migration non appliquée)", () => {
    expect(isMissingVideoMetadataColumnError({ code: "PGRST204", message: "Could not find the 'nature' column of 'video_triggers' in the schema cache" })).toBe(true);
    expect(isMissingVideoMetadataColumnError({ code: "42703", message: 'column "ai_description" does not exist' })).toBe(true);
  });

  it("ignore les autres erreurs", () => {
    expect(isMissingVideoMetadataColumnError({ code: "23505", message: "duplicate key" })).toBe(false);
    expect(isMissingVideoMetadataColumnError({ code: "PGRST204", message: "Could not find the 'title' column" })).toBe(false);
    expect(isMissingVideoMetadataColumnError(null)).toBe(false);
  });
});

describe("extract Dialogue and Transcription mapping", () => {
  it("maps the Notion Dialogue select, tolerating case and accents", () => {
    expect(mapVideoDialogue("Parlé")).toBe("spoken");
    expect(mapVideoDialogue(" parle ")).toBe("spoken");
    expect(mapVideoDialogue("Silencieux")).toBe("silent");
  });

  it("leaves an empty or unknown Dialogue unset instead of guessing silent", () => {
    expect(mapVideoDialogue(null)).toBeNull();
    expect(mapVideoDialogue("")).toBeNull();
    expect(mapVideoDialogue("Musique")).toBeNull();
  });

  it("writes an absent or cleared transcription as null and keeps the text otherwise", () => {
    expect(mapVideoTranscription(undefined)).toBeNull();
    expect(mapVideoTranscription("   \n ")).toBeNull();
    expect(mapVideoTranscription("  MAX : Il faut partir.  ")).toBe("MAX : Il faut partir.");
  });

  it("recognises a missing transcription migration only for its own columns", () => {
    expect(isMissingExtractColumnError({ code: "PGRST204", message: "Could not find the 'transcription' column" })).toBe(true);
    expect(isMissingExtractColumnError({ code: "42703", message: 'column "dialogue" does not exist' })).toBe(true);
    expect(isMissingExtractColumnError({ code: "PGRST204", message: "Could not find the 'nature' column" })).toBe(false);
    expect(isMissingExtractColumnError(null)).toBe(false);
  });
});

describe("extract transcript reliability", () => {
  it("is reliable for a silent extract", () => {
    expect(extractTranscriptStatus({ dialogue: "silent" })).toBe("silent");
    expect(isExtractTranscriptReliable({ dialogue: "silent" })).toBe(true);
  });

  it("is reliable for a spoken extract only with a verified transcription", () => {
    const base = { dialogue: "spoken" as const, transcription: "MAX : Il faut partir." };
    expect(extractTranscriptStatus({ ...base, transcription_verified: true })).toBe("spoken_verified");
    expect(extractTranscriptStatus({ ...base, transcription_verified: false })).toBe("spoken_unverified");
    expect(extractTranscriptStatus({ dialogue: "spoken", transcription: " ", transcription_verified: true })).toBe("spoken_missing");
    expect(isExtractTranscriptReliable({ ...base, transcription_verified: false })).toBe(false);
    expect(isExtractTranscriptReliable({ dialogue: "spoken", transcription_verified: true })).toBe(false);
  });

  it("never treats an unfilled Dialogue as silent", () => {
    expect(extractTranscriptStatus({})).toBe("unknown");
    expect(extractTranscriptStatus({ dialogue: null, transcription_verified: true })).toBe("unknown");
    expect(isExtractTranscriptReliable({})).toBe(false);
  });
});

describe("video « Timeline » memory references", () => {
  it("reads one reference per line, for several characters, in Notion order", () => {
    expect(parseVideoMemoryRefs("SOUVENIR MAX J-1.11\nSOUVENIR EMMA J-1.12\nsouvenir max M-2.01\nLéo S-3.02")).toEqual({
      refs: ["max:J-1.11", "emma:J-1.12", "max:M-2.01", "leo:S-3.02"],
      unreadable: [],
    });
  });

  it("ignores blank lines and duplicates, and normalises identifiers and apostrophes", () => {
    const written = "\n  souvenir Max j-1.11  \r\n\nMAX J-1.11\nSOUVENIR MAX Aujourd’hui.01\nSOUVENIR MAX aujourd'hui.01\nSOUVENIR EMMA Permanent.03\n";
    expect(parseVideoMemoryRefs(written).refs).toEqual(["max:J-1.11", "max:aujourd'hui.01", "emma:permanent.03"]);
  });

  it("accepts a pasted page title: only its beginning counts", () => {
    expect(parseVideoMemoryRefs("### SOUVENIR MAX J-2.08 / la cuisine de l'hôtel / jour — La poêle d'Anne\nSOUVENIR EMMA J-2.09 — la nouvelle\nSOUVENIR EMMA J-2.10 - le camp")).toEqual({
      refs: ["max:J-2.08", "emma:J-2.09", "emma:J-2.10"],
      unreadable: [],
    });
  });

  it("keeps a reference that no character page may contain", () => {
    expect(parseVideoMemoryRefs("SOUVENIR MAX J-99.99").refs).toEqual(["max:J-99.99"]);
  });

  it("reports unreadable lines instead of guessing", () => {
    const bad = ["à compléter", "SOUVENIR J-1.11", "SOUVENIR MAX", "MAX J-1", "MAX J-1.11, J-1.12", "SOUVENIR MAX J-1.11 SOUVENIR MAX J-1.12"];
    expect(parseVideoMemoryRefs(["SOUVENIR MAX J-1.01", ...bad].join("\n"))).toEqual({ refs: ["max:J-1.01"], unreadable: bad });
  });

  it("reads an empty field as an empty list", () => {
    expect(parseVideoMemoryRefs("")).toEqual({ refs: [], unreadable: [] });
    expect(parseVideoMemoryRefs(null)).toEqual({ refs: [], unreadable: [] });
  });

  it("detects the missing column only", () => {
    expect(isMissingMemoryRefColumnError({ code: "PGRST204", message: "Could not find the 'memory_refs' column of 'video_triggers' in the schema cache" })).toBe(true);
    expect(isMissingMemoryRefColumnError({ code: "42703", message: 'column "memory_refs" does not exist' })).toBe(true);
    expect(isMissingMemoryRefColumnError({ code: "23505", message: "memory_refs" })).toBe(false);
    expect(isMissingExtractColumnError({ code: "PGRST204", message: "Could not find the 'memory_refs' column" })).toBe(false);
  });
});

describe("« Après la réplique » column", () => {
  it("detects the missing column only", () => {
    expect(isMissingAfterReplyColumnError({ code: "PGRST204", message: "Could not find the 'after_reply' column of 'video_triggers' in the schema cache" })).toBe(true);
    expect(isMissingAfterReplyColumnError({ code: "42703", message: 'column "after_reply" does not exist' })).toBe(true);
    expect(isMissingAfterReplyColumnError({ code: "23505", message: "after_reply" })).toBe(false);
    expect(isMissingMemoryRefColumnError({ code: "PGRST204", message: "Could not find the 'after_reply' column" })).toBe(false);
  });
});

describe("video « Durée (s) » mapping (cinematics lot 1)", () => {
  it("reads the real length as whole seconds and keeps the stored value when empty", () => {
    expect(VIDEO_DURATION_PROPERTY).toBe("Durée (s)");
    expect(mapVideoDurationSeconds(10.4)).toBe(10);
    expect(mapVideoDurationSeconds(12.6)).toBe(13);
    expect(mapVideoDurationSeconds(0.3)).toBe(1);
    expect(mapVideoDurationSeconds(null)).toBeNull();
    expect(mapVideoDurationSeconds(undefined)).toBeNull();
    expect(mapVideoDurationSeconds(0)).toBeNull();
    expect(mapVideoDurationSeconds(-4)).toBeNull();
    expect(mapVideoDurationSeconds(Number.NaN)).toBeNull();
  });
});
