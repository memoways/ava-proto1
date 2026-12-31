import { describe, expect, it } from "vitest";
import { describeUnreadableGmOutput, extractGmJson, restoreSlippedGmJson } from "./gmJsonOutput";

describe("extractGmJson", () => {
  it("reads a plain, fenced or surrounded object", () => {
    expect(extractGmJson('{"a":1}')).toEqual({ a: 1 });
    expect(extractGmJson('```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(extractGmJson('Voici "la" décision : {"a":1} — fin.')).toEqual({ a: 1 });
  });

  it("ignores braces inside strings", () => {
    expect(extractGmJson('note {"a":"x } y { z"}')).toEqual({ a: "x } y { z" });
  });

  it("returns undefined when nothing can be read", () => {
    expect(extractGmJson("")).toBeUndefined();
    expect(extractGmJson("pas de JSON")).toBeUndefined();
    expect(extractGmJson('{"a":1,"b":')).toBeUndefined();
  });
});

describe("describeUnreadableGmOutput", () => {
  it("classifies the shape without keeping any text", () => {
    expect(describeUnreadableGmOutput("", "stop", 0)).toEqual({ output_shape: "empty", finish_reason: "stop", output_chars: 0, completion_tokens: 0 });
    expect(describeUnreadableGmOutput('{"labels":{"themes":["deuil"', "length", 950).output_shape).toBe("truncated");
    expect(describeUnreadableGmOutput('{"labels":{"themes":["deuil"', null, null).output_shape).toBe("truncated");
    expect(describeUnreadableGmOutput("Je ne peux pas évaluer ce tour.", "stop", 9).output_shape).toBe("no_object");
    expect(describeUnreadableGmOutput('{"a":1,}', "stop", 4).output_shape).toBe("syntax");
    const diagnostic = describeUnreadableGmOutput('{"notes":"secret du joueur"', "length", 12);
    expect(JSON.stringify(diagnostic)).not.toContain("secret");
  });
});

/**
 * Real outputs of 31 December 2026 (gpt-5.6-luna, finish_reason "stop"), captured by `npm run eval:gm-json`: braces,
 * key order and quotes as received, words, ids and dates replaced.
 */
const HEAD = '{"labels":{"themes":["deuil"],"topics":["sujet"],"intentions":["question"]},"engagement_delta":1,"confusion_detected":false,"role_usage_quality":"high","topics_covered":["sujet"],"transition_recommended":false,"cinematic_hint":null,"next_turn_guidance":"Reste sur la question concrète.",';
const TAIL = '"end_recommended":false,"moderation_flag":false,"notes":"Note.","trigger_video_id":"video-1","action":{"type":"cinematic","videoId":"video-1","confidence":0.9,"reason":"Raison."},"player_switch_request":null,"memory_delta":{"interlocutor":{"name":null,"role":null,"traits":[]},"userFacts":[],"maxDisclosures":["Un fait."],"commitments":[],"openThreads":[],"resolvedThreadIds":[],"topics":["sujet"],"relationship":{"depth":"surface","trust":"neutre","emotionalState":null,"tier":"contact","topicOpenness":{},"justification":"Rien de nouveau.","evidence":["precise_listening"],"sourceTurn":5,"characterKey":"max","policyVersion":"v1"},"lastExchange":"Le joueur demande ; Max répond."';
const FINAL_BRACE_MISSING = `${HEAD}"next_speech_state":"La digue cède",${TAIL}}`;
const MEMORY_BRACE_MISSING = `${HEAD}${TAIL},"next_speech_state":"Bloqué"}`;
const STRAY_QUOTE = `${HEAD}${TAIL.slice(0, -1)}","},"next_speech_state":"La digue cède"}`;

describe("restoreSlippedGmJson", () => {
  it("closes the object when only its last brace is missing", () => {
    expect(extractGmJson(FINAL_BRACE_MISSING)).toBeUndefined();
    expect(restoreSlippedGmJson(FINAL_BRACE_MISSING, "stop")).toEqual(JSON.parse(`${FINAL_BRACE_MISSING}}`));
  });

  it("closes memory_delta where it ends and gives the next field back to the root", () => {
    expect(extractGmJson(MEMORY_BRACE_MISSING)).toBeUndefined();
    expect(restoreSlippedGmJson(MEMORY_BRACE_MISSING, "stop")).toEqual(JSON.parse(`${HEAD}${TAIL}},"next_speech_state":"Bloqué"}`));
  });

  it("drops a key opened by mistake before a brace, in memory_delta or in the action", () => {
    expect(extractGmJson(STRAY_QUOTE)).toBeUndefined();
    expect(restoreSlippedGmJson(STRAY_QUOTE, "stop")).toEqual(JSON.parse(`${HEAD}${TAIL}},"next_speech_state":"La digue cède"}`));
    const inAction = `${HEAD}${TAIL}}}`.replace('"Raison."}', '"Raison.","}');
    expect(extractGmJson(inAction)).toBeUndefined();
    expect(restoreSlippedGmJson(inAction, "stop")).toEqual(JSON.parse(`${HEAD}${TAIL}}}`));
  });

  it("refuses a text whose closing quote is missing: its end would be a guess", () => {
    const real = `${HEAD}${TAIL}}}`.replace('["Un fait."]', '["Un fait.","Un autre fait.]');
    expect(extractGmJson(real)).toBeUndefined();
    expect(restoreSlippedGmJson(real, "stop")).toBeUndefined();
  });

  it("refuses two slips at once", () => {
    expect(restoreSlippedGmJson(STRAY_QUOTE.slice(0, -1), "stop")).toBeUndefined();
    expect(restoreSlippedGmJson(STRAY_QUOTE.replace('"Raison."}', '"Raison.","}'), "stop")).toBeUndefined();
  });

  it("refuses an output cut by the budget, or of unknown end", () => {
    expect(restoreSlippedGmJson(FINAL_BRACE_MISSING, "length")).toBeUndefined();
    expect(restoreSlippedGmJson(FINAL_BRACE_MISSING, null)).toBeUndefined();
  });

  it("refuses any missing brace that would move or lose a required field, an action or a memory", () => {
    const whole = `${HEAD}${TAIL}}}`;
    expect(JSON.parse(whole)).toBeTruthy();
    // Every closing brace dropped in turn: only the last two (memory_delta, root) can be told apart from a wrong nesting.
    const at = [...whole].flatMap((char, index) => char === "}" ? [index] : []);
    const read = at.map((index) => restoreSlippedGmJson(whole.slice(0, index) + whole.slice(index + 1), "stop"));
    expect(read.slice(0, -2).filter(Boolean)).toEqual([]);
    for (const value of read.slice(-2)) expect(value).toEqual(JSON.parse(whole));
    expect(restoreSlippedGmJson(whole.slice(0, -2), "stop")).toBeUndefined();
  });

  it("refuses a memory with an unknown key or a field said twice", () => {
    expect(restoreSlippedGmJson(`${HEAD}${TAIL},"action":{"type":"end","reason":"x"}}`, "stop")).toBeUndefined();
    expect(restoreSlippedGmJson(`${HEAD}"next_speech_state":null,${TAIL},"next_speech_state":"Bloqué"}`, "stop")).toBeUndefined();
  });

  it("refuses an output where a neighbour swallowed a field for want of its own brace", () => {
    const delta = '"character_state_delta":{"characterKey":"max","sourceTurn":5,"changes":{"hope":1},"reason":"Raison."}';
    const lastField = `${HEAD}${TAIL}},`;
    // Each case is a whole output, less the brace shown as `~`.
    const swallowed = [
      `${lastField}${delta.slice(0, -1)}~,"next_speech_state":"Bloqué"}`,
      `${lastField}"character_state_delta":{"characterKey":"max","sourceTurn":5,"changes":{"hope":1~,"reason":"Raison."}}`,
      // The action comes last among the required fields.
      `${HEAD}${TAIL}}`.replace(/"action":\{[^}]*\},/, "") + `,"action":{"type":"end","reason":"Fin."~,"next_speech_state":"Bloqué",${delta}}`,
      // The relationship comes last in memory_delta, with its topicOpenness left open.
      `${HEAD}${TAIL}}}`.replace(/"relationship":\{.*?\},"lastExchange":"[^"]*"/, '"lastExchange":"Échange.","relationship":{"depth":"surface","topicOpenness":{"secret":"partial"~,"justification":"Rien.","characterKey":"max"}'),
    ];
    for (const text of swallowed) {
      expect(JSON.parse(text.replace("~", "}"))).toBeTruthy();
      expect(extractGmJson(text.replace("~", ""))).toBeUndefined();
      expect(restoreSlippedGmJson(text.replace("~", ""), "stop")).toBeUndefined();
    }
  });

  it("still closes the last brace of an output whose nested objects are full", () => {
    const whole = `${HEAD}${TAIL}},"character_state_delta":{"characterKey":"max","sourceTurn":5,"changes":{"hope":1}}}`
      .replace('"topicOpenness":{}', '"topicOpenness":{"secret":"partial"}');
    expect(restoreSlippedGmJson(whole.slice(0, -1), "stop")).toEqual(JSON.parse(whole));
  });
});
