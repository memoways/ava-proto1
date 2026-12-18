import { describe, expect, it } from "vitest";
import type { ConversationalDimensionKey } from "@/types";
import { baseDimensionQuestions } from "./conversationalQuestionnaire";
import type { Locale } from "./locale/locales";
import {
  followUpAboutUnseenVideo, mentionsShownVideos, planVideoQuestions, questionsForSeenVideos, videoDoubt, workedShare,
  type SeenVideo, type VideoFacts,
} from "./questionnaireVideoQuestions";
import { defaultQuestionnaireQuestionsSettings } from "./settingsService";

const seen = (id: string, over: Partial<SeenVideo> = {}): SeenVideo => ({ id, partial: false, confidence: null, rating: null, ...over });
const facts = (id: string, over: Partial<VideoFacts> = {}): VideoFacts => ({ id, nature: "cinematic", ...over });
const plan = (count: number, videos: SeenVideo[], known: VideoFacts[], locale?: Locale) =>
  planVideoQuestions({ count, seen: videos, facts: known, locale });

const FACTS = [
  facts("snow", { ai_description: "Max marche dans la neige.", on_screen: ["Max"] }),
  facts("phone", { ai_description: "Emma regarde son smartphone.", on_screen: ["Emma"] }),
  facts("fire", { ai_description: "Une bougie éclaire la pièce." }),
  facts("car", { ai_description: "Une voiture roule.", nature: "extract" }),
  facts("rain", { ai_description: "La pluie tombe.", nature: "extract" }),
];

describe("planVideoQuestions", () => {
  it("asks nothing without a video, whatever the slider says", () => {
    expect(plan(4, [], FACTS)).toEqual([]);
  });

  it("asks nothing when the slider is at 0", () => {
    expect(plan(0, [seen("snow")], FACTS)).toEqual([]);
  });

  it("names one cinematic by what the image shows, in the three languages", () => {
    const ask = (locale: "fr" | "en" | "de") => plan(1, [seen("snow")], FACTS, locale)[0].question;
    expect(ask("fr")).toBe("Une vidéo est apparue pendant la conversation : Max, dans la neige. Qu'en avez-vous pensé à ce moment-là ?");
    expect(ask("en")).toBe("A video appeared during the conversation: Max, in the snow. What did you think of it at that moment?");
    expect(ask("de")).toBe("Während des Gesprächs ist ein Video erschienen: Max, im Schnee. Was haben Sie in diesem Moment darüber gedacht?");
  });

  it("says « extrait du film » for an extract, and « le début » for a video cut before its end", () => {
    expect(plan(1, [seen("car")], FACTS)[0].question).toContain("Un extrait du film est apparu pendant la conversation : une scène avec une voiture.");
    expect(plan(1, [seen("car", { partial: true })], FACTS)[0].question).toContain("Le début d'un extrait du film");
    expect(plan(1, [seen("snow", { partial: true })], FACTS)[0].question).toContain("Le début d'une vidéo");
  });

  it("takes the most doubtful first, then those that worked", () => {
    const videos = [
      seen("snow", { rating: 5 }), seen("phone", { partial: true }), seen("fire", { rating: 4 }),
      seen("car", { rating: 0 }), seen("rain", { confidence: 0.9 }),
    ];
    const ids = (count: number) => plan(count, videos, FACTS).map((item) => `${item.videoId}:${item.reason}`);
    expect(ids(1)).toEqual(["car:doubtful"]);
    expect(ids(2)).toEqual(["car:doubtful", "snow:worked"]);
    expect(ids(3)).toEqual(["car:doubtful", "phone:doubtful", "snow:worked"]);
    expect(ids(4)).toEqual(["car:doubtful", "phone:doubtful", "snow:worked", "fire:worked"]);
  });

  it("never asks more questions than videos, nor twice about the same one", () => {
    const planned = plan(4, [seen("snow"), seen("phone")], FACTS);
    expect(planned.map((item) => item.videoId).sort()).toEqual(["phone", "snow"]);
  });

  it("uses the place in the call when nothing describes the video or the catalogue is unreadable", () => {
    expect(plan(1, [seen("x")], [])[0].question).toBe("Une vidéo est apparue pendant la conversation. Qu'en avez-vous pensé à ce moment-là ?");
    const questions = plan(4, [seen("a"), seen("b"), seen("c")], []).map((item) => item.question).join(" ");
    expect(questions).toContain("première vidéo");
    expect(questions).toContain("dernière vidéo");
    expect(plan(4, [seen("a"), seen("b"), seen("c")], [])).toHaveLength(2);
  });

  it("leaves out a video that reads like one already named", () => {
    const twins = [1, 2, 3].map((n) => facts(`t${n}`, { ai_description: "La neige tombe." }));
    const planned = plan(4, twins.map((item) => seen(item.id)), twins);
    expect(new Set(planned.map((item) => item.question.split(" ? ")[0])).size).toBe(planned.length);
  });

  it("never shows the title, another name or an event of the story", () => {
    const secret = [{
      ...facts("s", { ai_description: "Peter est tué par Agotha près d'une voiture.", description: "Max tue un protogyne à l'hôtel.", on_screen: ["Peter", "Agotha"] }),
      title: "Max tue un protogyne à l'hôtel",
    }];
    for (const locale of ["fr", "en", "de", "es"] as const) {
      const question = plan(1, [seen("s")], secret, locale)[0].question;
      expect(question).not.toMatch(/Peter|Agotha|tue|tué|protogyne|hôtel/i);
    }
  });
});

describe("order of the videos", () => {
  it("lets a score given during the call decide, else a cut then a hesitation", () => {
    expect(videoDoubt(seen("a", { rating: 0 }))).toBeGreaterThan(videoDoubt(seen("a", { partial: true, confidence: 0.1 })));
    expect(videoDoubt(seen("a", { partial: true }))).toBeGreaterThan(videoDoubt(seen("a", { confidence: 0.2 })));
    expect(videoDoubt(seen("a", { confidence: 0.5 }))).toBeGreaterThan(videoDoubt(seen("a", { confidence: 0.95 })));
    expect([0, 1, 2, 3, 4].map(workedShare)).toEqual([0, 0, 1, 1, 2]);
  });
});

describe("the author's questions", () => {
  const base = defaultQuestionnaireQuestionsSettings();
  const aboutVideos = "Est-ce que les vidéos intercalaires ont aidé ?";
  const aboutAvatar = "L'avatar vidéo était-il fluide ?";
  const settings = {
    ...base,
    questions: { ...base.questions, immersion: "Les extraits du film vous ont-ils touché ?" },
    complementary: { ...base.complementary, immersion: [aboutVideos, "Avez-vous ri ?"], technical: [aboutAvatar] },
  };

  it("recognizes the videos of the conversation, not the introduction nor the live avatar", () => {
    expect(mentionsShownVideos(aboutVideos)).toBe(true);
    expect(mentionsShownVideos("Which film clip did you prefer?")).toBe(true);
    expect(mentionsShownVideos("Welcher Filmausschnitt war gut?")).toBe(true);
    expect(mentionsShownVideos(aboutAvatar)).toBe(false);
    expect(mentionsShownVideos("La vidéo d'introduction était-elle claire ?")).toBe(false);
  });

  it("removes those about videos when none was seen", () => {
    const kept = questionsForSeenVideos(settings, 0);
    expect(kept.questions.immersion).toBe(baseDimensionQuestions().immersion);
    expect(kept.complementary.immersion).toEqual(["Avez-vous ri ?"]);
    expect(kept.complementary.technical).toEqual([aboutAvatar]);
  });

  it("replaces the general ones when adapted ones are asked, and keeps all at 0", () => {
    const kept = questionsForSeenVideos(settings, 2);
    expect(kept.questions.immersion).toBe(settings.questions.immersion);
    expect(kept.complementary.immersion).toEqual(["Avez-vous ri ?"]);
    expect(questionsForSeenVideos({ ...settings, videoQuestions: 0 }, 2).complementary.immersion).toEqual([aboutVideos, "Avez-vous ri ?"]);
  });

  it("leaves the default questions free of any video, in every step", () => {
    for (const question of Object.values(baseDimensionQuestions())) expect(mentionsShownVideos(question)).toBe(false);
  });

  it("refuses a model question about videos nobody saw", () => {
    const about = (dimension: ConversationalDimensionKey, call_mode: "tts" | "streaming_avatar", cinematics: never[] | [{ id: string; partial: boolean }]) =>
      followUpAboutUnseenVideo("Que pensez-vous de la vidéo ?", dimension, { call_mode, cinematics });
    expect(about("immersion", "tts", [])).toBe(true);
    expect(about("immersion", "tts", [{ id: "a", partial: false }])).toBe(false);
    expect(about("start_role", "tts", [])).toBe(false);
    expect(about("technical", "streaming_avatar", [])).toBe(false);
  });
});
