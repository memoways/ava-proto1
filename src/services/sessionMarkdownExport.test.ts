import { describe, expect, it } from "vitest";
import { buildSessionMarkdown, buildSessionsMarkdown, latencyStats, type SessionExportData } from "./sessionMarkdownExport";

const fixture = (): SessionExportData => ({ session: { id: "s1", started_at: "2026-10-27T18:44:00Z", tester_label: "Ulrich", environment_id: "sandbox-ulrich",
  conversation_log: [{ role: "user", content: "Où est Ava ?" }, { role: "max", spokenWith: "emma", content: "Je ne sais pas.", pipeline: { latency_origin: "text_submitted", first_sound_status: "measured", total_ms: 2000 } },
    { role: "user", content: "Et Max ?" }, { role: "max", content: "Je suis là.", pipeline: { latency_origin: "text_submitted", first_sound_status: "measured", total_ms: 4000 } }] }, telemetry: {}, warnings: [] });
describe("session Markdown report", () => {
  it("averages only available positive finite measures", () => {
    expect(latencyStats([1000, 3000, null, undefined, 0, -10, NaN, Infinity])).toEqual({ count: 2, mean: 2000, median: 2000, p95: 2900, max: 3000 });
    expect(latencyStats([null, 0])).toBeNull();
  });
  it("attributes each answer from the persisted character rather than the current session character", () => {
    const md = buildSessionMarkdown(fixture());
    expect(md).toContain("**Emma :**\n\nJe ne sais pas.");
    expect(md).toContain("**Max :**\n\nJe suis là.");
    expect(md.indexOf("Où est Ava ?")).toBeLessThan(md.indexOf("Je ne sais pas."));
  });
  it("adds a GM -> character line under each reply: injected text, or why nothing was sent", () => {
    const data = fixture();
    (data.session as Record<string, unknown>).gm_post_turn_log = [
      { turn_index: 1, character_key: "emma", execution_status: "executed", gm_mode: "full",
        injected: { text: "Laisse-la parler de sa sœur.", speechState: null, topicsCovered: [] } },
      { turn_index: 2, character_key: "max", execution_status: "skipped", execution_reason: "gm_off", gm_mode: "off",
        injected: { text: "", speechState: null, topicsCovered: [] } },
    ];
    const md = buildSessionMarkdown(data);
    expect(md).toContain("> **GM → personnage :** Laisse-la parler de sa sœur.");
    expect(md).toContain("> **GM → personnage :** rien : mode off");
    expect(md).toContain("Mode GM de la session : fort / off");
    expect(md).not.toContain("GM post-tour 2");
  });
  it("says that the character asked to hang up without printing the marker (session 3e4b9d36)", () => {
    const data = fixture();
    const reply = { role: "emma", content: "Listen, I don't want to talk to you anymore. [END_CALL]…",
      delivery: { generated: "Listen, I don't want to talk to you anymore. [END_CALL]…", status: "cancelled" } };
    (data.session.conversation_log as unknown[]).push(reply, { role: "emma", content: "Fine.", pipeline: { end_call_signal: true } });
    data.session.conversation_memory = { deliveryByCharacter: { emma: [reply.delivery] } };
    const md = buildSessionMarkdown(data);
    expect(md).not.toContain("END_CALL");
    expect(md).toContain("**Emma :**\n\nListen, I don't want to talk to you anymore.\n\n> **Signal :** Le personnage demandait à raccrocher");
    expect(md.match(/demandait à raccrocher/g)).toHaveLength(2);
    expect(reply.content).toContain("[END_CALL]");
  });
  it("reports measured first sound averages and keeps origins separate", () => {
    const data = fixture();
    (data.session.conversation_log as unknown[]).push({ role: "max", pipeline: { latency_origin: "text_submitted", first_sound_status: "failed", total_ms: 20000 } },
      { role: "emma", pipeline: { latency_origin: "ptt_finalized", first_sound_status: "measured", total_ms: 9000 } });
    const md = buildSessionMarkdown(data);
    expect(md).toContain("(text_submitted, conversation) | 2 | 3000");
    expect(md).toContain("(ptt_finalized, conversation) | 1 | 9000");
  });
  it("includes telemetry failures, fallbacks and technical failures without fabricating a diagnosis", () => {
    const data = fixture();
    data.warnings.push("audio_latencies : refus d’accès");
    data.telemetry.voice_turn_events = [{ turn_index: 2, event_name: "tts_failed", severity: "error", metadata_json: { reason: "402" } }];
    (data.session.conversation_log as unknown[]).push({ role: "emma", content: "…", gmFallback: { kind: "timeout" } });
    const md = buildSessionMarkdown(data);
    expect(md).toContain("audio_latencies : refus d’accès");
    expect(md).toContain("tts_failed");
    expect(md).toContain("repli GM");
    expect(md).toContain("402");
  });
  it("adds a readable conversational questionnaire section and leaves PRD4 answers to the raw metadata", () => {
    const data = fixture();
    const dimension = (score: number | null) => ({ question: "Q ?", answer: "Bien.", follow_up: null, score, score_source: score === null ? null : "touch", score_comment: null });
    data.session.questionnaire_responses = { version: "conversational-v2", summary: { text: "", edited_by_user: true, validated_at: "2026-11-08T12:00:00Z" },
      dimensions: { start_role: { ...dimension(4), follow_up: { question: "Pourquoi ?", answer: "Les silences." } }, interface: dimension(null), immersion: dimension(3), characters: dimension(5), technical: dimension(2) } };
    const md = buildSessionMarkdown(data);
    expect(md).toContain("## Questionnaire conversationnel");
    expect(md).toContain("| Utilisation et interface | non évalué |");
    expect(md).toContain("| Démarrage et rôle | 4/5 |");
    expect(md).toContain("**Relance :** Pourquoi ?");
    expect(md).toContain("Synthèse corrigée par la personne : oui");
    expect(md).not.toContain("### Avis global");
    // Older answers stay readable: score comment and former « dernier mot ».
    const older = data.session.questionnaire_responses as { dimensions: Record<string, { score_comment: string | null }>; choices?: unknown };
    older.dimensions.immersion.score_comment = "Un bon quatre";
    older.choices = { last_word: "Merci à tous" };
    const olderMd = buildSessionMarkdown(data);
    expect(olderMd).toContain("**Commentaire sur la note :** Un bon quatre");
    expect(olderMd).toContain("### Avis global\n\nMerci à tous");
    older.choices = { global_opinion: "Une belle idée" };
    expect(buildSessionMarkdown(data)).toContain("### Avis global\n\nUne belle idée");
    const prd4 = fixture();
    prd4.session.questionnaire_responses = { version: "prd4", answers: {}, technical: {} };
    expect(buildSessionMarkdown(prd4)).not.toContain("## Questionnaire conversationnel");
  });
  it("exports all selected reports and handles empty conversations", () => {
    const empty = { session: { id: "s2", conversation_log: [] }, telemetry: {}, warnings: [] };
    const md = buildSessionsMarkdown([fixture(), empty], "2026-10-27T18:44:00Z");
    expect(md).toContain("Session : s1");
    expect(md).toContain("Session : s2");
    expect(md).toContain("Aucun échange enregistré.");
    expect(md).toContain("2026-10-27T18:44:00Z");
  });
  it("identifies a user message with no recorded response without claiming a technical cause", () => {
    const data = fixture();
    (data.session.conversation_log as unknown[]).push({ role: "user", content: "Tu m’entends ?" });
    const md = buildSessionMarkdown(data);
    expect(md).toContain("aucune réponse personnage enregistrée");
    expect(md).toContain("Cause indéterminée");
    expect(md).toContain("Tu m’entends ?");
  });
});