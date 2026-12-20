import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: vi.fn() } }));

import { classifySessionIssues, countIssues, readableCause, type IssueSources } from "./questionnaireSessionIssues";

const empty: IssueSources = { llm: [], voice: [], turns: [], tts: [], facts: [] };

describe("classifySessionIssues", () => {
  it("turns failed model calls into plain sentences and ignores cancellations", () => {
    const issues = classifySessionIssues({
      ...empty,
      llm: [
        { session_id: "s1", created_at: "2026-12-08T17:47:04Z", feature_key: "prd4_chat", model: "luna", error_message: "Stream failed" },
        { session_id: "s1", created_at: "2026-12-08T17:47:55Z", feature_key: "prd4_extract_selection", error_message: "Conversation turn aborted" },
      ],
    }).get("s1")!;
    expect(issues).toHaveLength(1);
    expect(issues[0].kind).toBe("failure");
    expect(issues[0].title).toBe("Le modèle n'a pas répondu (réponse du personnage) : réponse interrompue en cours de route");
    expect(issues[0].detail).toBe("luna · Stream failed");
  });

  it("names the rate limit of the session summary", () => {
    const [issue] = classifySessionIssues({
      ...empty,
      voice: [{ session_id: "s2", created_at: "2026-12-14T20:41:50Z", component: "llm", error_type: "summarize_session_failed", error_message: "429 {\"error\":\"Rate limit exceeded\"}" }],
    }).get("s2")!;
    expect(issue.title).toBe("Résumé de la session en échec : limite de débit du fournisseur atteinte (429)");
  });

  it("counts a failed reply once, keeps very slow replies apart and skips interruptions", () => {
    const issues = classifySessionIssues({
      ...empty,
      turns: [
        { session_id: "s3", created_at: "2026-12-02T16:00:02Z", event_name: "voice_turn_finished", severity: "failed", turn_index: 5, status: "failed" },
        { session_id: "s3", created_at: "2026-12-02T16:00:01Z", event_name: "voice_turn_completed", severity: "failed", turn_index: 5, error_type: "llm", error_detail: { name: "Error", message: "HTTP 503" } },
        { session_id: "s3", created_at: "2026-12-02T16:01:00Z", event_name: "voice_turn_completed", severity: "failed", turn_index: 18, error_type: "streaming_avatar", error_detail: "{\"name\":\"AvatarRenderError\",\"message\":\"Anam speech interrupted\"}" },
        { session_id: "s3", created_at: "2026-12-02T16:01:01Z", event_name: "voice_turn_finished", severity: "failed", turn_index: 18, status: "failed" },
        { session_id: "s3", created_at: "2026-12-02T16:02:00Z", event_name: "voice_turn_completed", severity: "critical", turn_index: 7, blocker_step: "rag", voice_ready_ms: "3986" },
      ],
    }).get("s3")!;
    expect(issues.map((issue) => issue.title)).toEqual([
      "Réplique 5 en échec",
      "Réplique 7 lente : 4,0 s avant la voix (étape la plus longue : recherche dans les connaissances)",
    ]);
    expect(issues[0].detail).toBe("llm · Error : HTTP 503");
    expect(countIssues(issues)).toEqual({ failures: 1, fallbacks: 0, slow: 1 });
  });

  it("adds what the session itself knows: avatar fallback, microphone errors, director fallbacks", () => {
    const issues = classifySessionIssues({
      ...empty,
      facts: [{ sessionId: "s4", avatarFallback: true, micErrors: 2, gmFallbacks: [{ kind: "timeout", elapsed_ms: 4500, turn: 3 }] }],
    }).get("s4")!;
    expect(issues.map((issue) => issue.title)).toEqual([
      "Avatar vidéo remplacé par la voix seule",
      "2 erreurs de micro (refusé, coupé ou en échec)",
      "Directeur de jeu en repli (timeout) après 4,5 s",
    ]);
    expect(countIssues(issues)).toEqual({ failures: 1, fallbacks: 2, slow: 0 });
  });

  it("gives nothing for a clean session", () => {
    expect(classifySessionIssues(empty).size).toBe(0);
    expect(countIssues(undefined)).toEqual({ failures: 0, fallbacks: 0, slow: 0 });
  });
});

describe("readableCause", () => {
  it("reads the usual provider errors", () => {
    expect(readableCause("HTTP 502 Bad Gateway")).toBe("erreur du fournisseur (HTTP 502)");
    expect(readableCause("Request timed out")).toBe("délai dépassé");
    expect(readableCause("Failed to fetch")).toBe("réseau coupé ou serveur injoignable");
    expect(readableCause("bizarre")).toBeNull();
  });
});
