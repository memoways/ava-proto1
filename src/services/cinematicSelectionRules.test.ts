import { describe, expect, it } from "vitest";
import { planCinematicTurn } from "./cinematicSelectionRules";
import {
  buildOverlaySelectorMessages, OVERLAY_SELECTOR_SYSTEM_PROMPT, overlaySelectorSystemPrompt, parseOverlaySelection,
} from "./overlayVideoSelector";
import type { VideoTriggerRow } from "./videoTriggerService";

const video = (id: string, extra: Partial<VideoTriggerRow> = {}) => ({
  id, notion_id: id, title: id, type: "illustration", themes: [], video_url: "https://x", placeholder_text: null, priority: 1,
  context: null, description: null, ai_description: null, ...extra,
}) as VideoTriggerRow;

describe("planCinematicTurn", () => {
  const neutral = { userText: "Tu es où ?", replyText: "Dans la cuisine, près de la fenêtre." };

  it("allows an ambiance when the film was not seen or the reply is emotional", () => {
    const switches = { AMBIANCE_LINK: true };
    expect(planCinematicTurn({ ...neutral, switches, path: "seen" }).ambiance).toBe(false);
    expect(planCinematicTurn({ ...neutral, switches, path: "unseen" }).ambiance).toBe(true);
    expect(planCinematicTurn({ userText: "Ça va ?", replyText: "J'ai peur, maintenant.", switches, path: "seen" }).ambiance).toBe(true);
    expect(planCinematicTurn({ ...neutral, switches: {}, path: "unseen" }).ambiance).toBe(false);
  });

  it("does not let AMBIANCE_LINK change the ambiance of the two story rules, which replace it", () => {
    const emotional = { userText: "Ça va ?", replyText: "J'ai peur." };
    for (const rule of [{ MEMORY_LINK: true }, { TOLD_MOMENT: true }]) for (const AMBIANCE_LINK of [false, true]) {
      const switches = { ...rule, AMBIANCE_LINK, PRESENTATION: "overlay" };
      expect(planCinematicTurn({ ...emotional, switches, path: "seen" }).ambiance).toBe(true);
      expect(planCinematicTurn({ ...neutral, switches, path: "unseen" }).ambiance).toBe(false);
    }
  });
});

describe("selector with the lot 7 options", () => {
  const forest = video("forest", { themes: ["secrets"], emotions: ["peur"], ai_description: "Max court dans la neige" });
  const reply = "J'ai tellement peur dans cette cuisine.";
  const answer = (value: object) => JSON.stringify(value);

  it("leaves the prompt untouched with no option", () => {
    expect(overlaySelectorSystemPrompt()).toBe(OVERLAY_SELECTOR_SYSTEM_PROMPT);
    const [system, user] = buildOverlaySelectorMessages({ replyText: reply, userMessage: "?", characterName: "Max", candidates: [forest] });
    expect(system.content).toBe(OVERLAY_SELECTOR_SYSTEM_PROMPT);
    expect(user.content).not.toContain("émotions=");
  });

  it("describes the labels and the second link when an ambiance is allowed", () => {
    const [system, user] = buildOverlaySelectorMessages({ replyText: reply, userMessage: "?", characterName: "Max", candidates: [forest], ambiance: true });
    expect(system.content).toContain("AMBIANCE");
    expect(system.content).not.toContain("Un thème commun ou une ambiance ne suffisent pas");
    expect(system.content).not.toContain("Si aucun lien concret n'existe");
    expect(system.content).not.toContain("Il faut un lien CONCRET");
    expect(system.content).toContain('"mood"');
    expect(user.content).toContain("émotions=[peur]");
  });

  it("accepts an ambiance only on a label of the video and only when allowed", () => {
    const raw = answer({ videoId: "v1", confidence: 0.82, replyCue: "tellement peur", videoCue: "peur", link: "ambiance", mood: "Peur" });
    expect(parseOverlaySelection(raw, [forest], reply, [], { ambiance: true })).toMatchObject({ status: "selected", link: "ambiance" });
    expect(parseOverlaySelection(raw, [forest], reply).status).toBe("weak_link");
    expect(parseOverlaySelection(raw, [video("forest", { emotions: ["tristesse"] })], reply, [], { ambiance: true }))
      .toMatchObject({ status: "weak_link", detail: "mood_not_on_video" });
  });
});
