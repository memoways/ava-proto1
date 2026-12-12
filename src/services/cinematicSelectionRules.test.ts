import { describe, expect, it } from "vitest";
import { planCinematicTurn } from "./cinematicSelectionRules";
import { readPastRecount } from "./pastRecount";
import {
  buildOverlaySelectorMessages, OVERLAY_SELECTOR_SYSTEM_PROMPT, overlaySelectorSystemPrompt, parseOverlaySelection,
} from "./overlayVideoSelector";
import type { VideoTriggerRow } from "./videoTriggerService";

const video = (id: string, extra: Partial<VideoTriggerRow> = {}) => ({
  id, notion_id: id, title: id, type: "illustration", themes: [], video_url: "https://x", placeholder_text: null, priority: 1,
  context: null, description: null, ai_description: null, ...extra,
}) as VideoTriggerRow;

// No imparfait here: only the words the old pattern mistakes for one.
const FALSE_PAST = "Je n'aurai jamais cru ça de lui. Tout serait parfait sans ce silence. Il faudrait partir tout de suite.";
const ACCOUNT = "On est arrivés devant le chalet. La porte était ouverte et la neige tombait sur la voiture.";

describe("past recount, false positives (lot 7)", () => {
  it("holds on conditionals and look-alikes only while the switch is off", () => {
    const input = { userText: "Alors ?", replyText: FALSE_PAST };
    expect(readPastRecount(input).holds).toBe(true);
    expect(readPastRecount({ ...input, fixFalsePositives: true }).holds).toBe(false);
  });

  it("still holds a real account", () => {
    expect(readPastRecount({ userText: "Et puis", replyText: ACCOUNT, fixFalsePositives: true }).holds).toBe(true);
    expect(readPastRecount({ userText: "Et puis", replyText: "Il pleurait sans bruit. Elle serrait le fusil contre elle.", fixFalsePositives: true }).holds).toBe(true);
  });
});

describe("planCinematicTurn", () => {
  const base = { userText: "Et puis", replyText: ACCOUNT, path: "seen" as const };

  it("keeps the previous behaviour with every switch off", () => {
    expect(planCinematicTurn({ ...base, switches: {} })).toMatchObject({ held: true, strongLinkOnly: false, ambiance: false });
  });

  it("lets a strong link through an account only for a player who saw the film", () => {
    const switches = { RECOUNT_ALLOWS_STRONG_LINK: true, AMBIANCE_LINK: true };
    expect(planCinematicTurn({ ...base, switches })).toMatchObject({ held: false, strongLinkOnly: true, ambiance: false });
    expect(planCinematicTurn({ ...base, switches, path: "unseen" })).toMatchObject({ held: true, strongLinkOnly: false });
    expect(planCinematicTurn({ ...base, switches, path: null })).toMatchObject({ held: true });
  });

  it("allows an ambiance when the film was not seen or the reply is emotional", () => {
    const switches = { AMBIANCE_LINK: true };
    const neutral = { userText: "Tu es où ?", replyText: "Dans la cuisine, près de la fenêtre." };
    expect(planCinematicTurn({ ...neutral, switches, path: "seen" }).ambiance).toBe(false);
    expect(planCinematicTurn({ ...neutral, switches, path: "unseen" }).ambiance).toBe(true);
    expect(planCinematicTurn({ userText: "Ça va ?", replyText: "J'ai peur, maintenant.", switches, path: "seen" }).ambiance).toBe(true);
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

  it("asks a shared word and a high confidence during an account", () => {
    const shared = { videoId: "v1", replyCue: "la neige", videoCue: "la neige" };
    expect(parseOverlaySelection(answer({ ...shared, confidence: 0.9 }), [forest], "La neige tombait.", [], { strongLinkOnly: true }).status).toBe("selected");
    expect(parseOverlaySelection(answer({ ...shared, confidence: 0.75 }), [forest], "La neige tombait.", [], { strongLinkOnly: true }))
      .toMatchObject({ detail: "account_needs_strong_link" });
    expect(parseOverlaySelection(answer({ videoId: "v1", confidence: 0.95, replyCue: "la forêt", videoCue: "neige" }), [forest], "La forêt.", [], { strongLinkOnly: true }))
      .toMatchObject({ detail: "no_shared_word" });
  });
});
