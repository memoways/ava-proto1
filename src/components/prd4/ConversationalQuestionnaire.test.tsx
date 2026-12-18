import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ConversationalSessionContext, QuestionnaireConversationalData } from "@/types";
import { baseDimensionQuestions } from "@/services/conversationalQuestionnaire";

const stt = vi.hoisted(() => ({ create: vi.fn(), mode: "streaming" }));
vi.mock("@/services/stt", () => ({
  createConfiguredSTT: stt.create,
  resolveRuntimeSTTProvider: async () => "deepgram",
  getSTTProviderDefinition: () => ({ mode: stt.mode }),
}));

import ConversationalQuestionnaire from "./ConversationalQuestionnaire";

const context = {
  session_id: "s1", film: "vu", teaser: { seen: true, skipped: false }, starting_character: "max",
  characters_called: ["max"], handoffs: [], cinematics: [], duration_seconds: 200, turn_count: 4,
  avg_latency_ms: 1800, max_latency_ms: 3000, mic_errors: 0, hands_free: false, end_reason: "timer",
  device_class: "desktop", call_mode: "tts", avatar_fallback: false, role_profile: null, posture: null,
  transcript_available: true,
} satisfies ConversationalSessionContext;

const questions = baseDimensionQuestions(context);

const WELCOME = "Je réponds";

async function submitText(label: string, text: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value: text } });
  fireEvent.click(screen.getByRole("button", { name: "Question suivante" }));
  await waitFor(() => expect(screen.queryByLabelText(label)).not.toBeInTheDocument());
}

const answer = (text: string) => submitText("Votre réponse", text);

/** A fake session of the STT facade; `say` plays the provider's partial words. */
function fakeMicrophone() {
  const tracks = { stop: vi.fn() };
  const getUserMedia = vi.fn().mockResolvedValue({ getTracks: () => [tracks] });
  Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia } });
  let emit: (text: string, final: boolean) => void = () => {};
  let heard = "";
  const session = {
    isActive: true,
    start: vi.fn().mockResolvedValue(undefined),
    stop: vi.fn(),
    pause: vi.fn(),
    resume: vi.fn(),
    setManualMode: vi.fn(),
    flush: vi.fn(async () => { if (heard) emit(`${heard}.`, true); heard = ""; }),
  };
  stt.create.mockImplementation(async (cb: typeof emit) => { emit = cb; return session; });
  const say = (text: string) => act(() => { heard = text; emit(text, false); });
  return { session, getUserMedia, tracks, say, silent: () => { heard = ""; } };
}

const micState = () => screen.getByTestId("questionnaire-mic-status").getAttribute("data-mic");

/** Accepts the privacy notice, then passes step 0 (profile) with optional choices. */
function accept(profile: { age?: string; familiarity?: string; writing?: boolean } = {}) {
  fireEvent.click(screen.getByRole("button", { name: WELCOME }));
  if (profile.age) fireEvent.click(screen.getByRole("radio", { name: profile.age }));
  if (profile.familiarity) fireEvent.click(screen.getByRole("radio", { name: profile.familiarity }));
  fireEvent.click(screen.getByRole("button", { name: "Continuer" }));
  // The microphone is the participant's choice, made on the first question.
  if (!profile.writing) fireEvent.click(screen.getByRole("button", { name: "Activer le micro" }));
}

/** Step 6 quick choices, then the review. */
function finishQuickChoices(usage: { duration?: string; recommendation?: number } = {}) {
  if (usage.duration) fireEvent.click(screen.getByRole("radio", { name: usage.duration }));
  if (usage.recommendation) fireEvent.click(within(screen.getByRole("group", { name: "Recommandation de 1 à 5" })).getByRole("button", { name: `Note ${usage.recommendation} sur 5` }));
  fireEvent.click(screen.getByRole("button", { name: "Voir ma synthèse" }));
}

const STEPS = 6;

describe("ConversationalQuestionnaire", () => {
  afterEach(() => {
    stt.create.mockReset();
    stt.mode = "streaming";
    Reflect.deleteProperty(navigator, "mediaDevices");
    Reflect.deleteProperty(document, "visibilityState");
  });

  it("opens no microphone at the start: the participant writes, or chooses « Activer le micro » on the first question", async () => {
    const mic = fakeMicrophone();
    render(<ConversationalQuestionnaire questions={questions} sessionContext={context} requestFollowUp={vi.fn().mockResolvedValue(null)} onSave={vi.fn()} />);
    expect(screen.queryByRole("button", { name: /voix/ })).not.toBeInTheDocument();
    accept({ writing: true });
    // Invitation to speak, writing stays possible, nothing was opened.
    expect(screen.getByTestId("questionnaire-mic-invite")).toBeInTheDocument();
    expect(mic.getUserMedia).not.toHaveBeenCalled();
    const field = screen.getByLabelText("Votre réponse");
    fireEvent.change(field, { target: { value: "Écrit sans micro" } });
    expect(screen.getByRole("button", { name: "Question suivante" })).toBeEnabled();
    expect(mic.getUserMedia).not.toHaveBeenCalled();
    // Choosing the microphone afterwards starts the listening.
    fireEvent.click(screen.getByRole("button", { name: "Activer le micro" }));
    await waitFor(() => expect(micState()).toBe("listening"));
    expect(mic.getUserMedia).toHaveBeenCalledTimes(1);
  });

  it("offers the complementary list to a short answer only, and shows the chosen question", async () => {
    const list = ["À quel moment avez-vous hésité ?"];
    const requestFollowUp = vi.fn(async (request: { complementary?: readonly string[] }) => request.complementary?.[0] ?? null);
    const complementary = {
      complementary: { start_role: list, interface: list, characters: [], immersion: [], technical: [], wrap_up: [] },
      shortAnswerMaxWords: 8,
    };
    render(<ConversationalQuestionnaire questions={{ ...questions, start_role: "Ma question réécrite" }} complementary={complementary} sessionContext={context} requestFollowUp={requestFollowUp} onSave={vi.fn()} />);
    accept();
    expect(screen.getByText("Ma question réécrite")).toBeInTheDocument();
    await answer("Plutôt facile.");
    expect(await screen.findByText(list[0])).toBeInTheDocument();
    await submitText("Votre réponse à cette question", "Au début.");
    fireEvent.click(await screen.findByRole("button", { name: "Je préfère ne pas noter" }));
    fireEvent.click(screen.getByRole("button", { name: "Question suivante" }));
    await answer("Assez facile, mais j'ai cherché le micro un long moment au début.");
    await screen.findByRole("button", { name: "Je préfère ne pas noter" });
    expect(requestFollowUp.mock.calls.map(([request]) => request.complementary)).toEqual([list, []]);
  });

  it("asks the planned video questions in the immersion step instead of the follow-up, « Passer » included", async () => {
    const requestFollowUp = vi.fn().mockResolvedValue(null);
    const onSave = vi.fn<(data: QuestionnaireConversationalData) => void>();
    const videoQuestions = [
      { videoId: "v1", question: "La vidéo dans la neige ?", reason: "doubtful" as const },
      { videoId: "v2", question: "La vidéo sous la pluie ?", reason: "worked" as const },
    ];
    render(<ConversationalQuestionnaire questions={questions} videoQuestions={videoQuestions} sessionContext={context} requestFollowUp={requestFollowUp} onSave={onSave} />);
    accept({ writing: true });
    for (let i = 0; i < STEPS; i += 1) {
      await answer(`Réponse ${i + 1}`);
      if (i === 3) {
        expect(screen.getByRole("heading", { name: "La vidéo dans la neige ?" })).toBeInTheDocument();
        expect(screen.getByText(/1\/2/)).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText("Votre réponse à cette question"), { target: { value: "Trop longue." } });
        fireEvent.click(screen.getByRole("button", { name: "Question suivante" }));
        expect(await screen.findByRole("heading", { name: "La vidéo sous la pluie ?" })).toBeInTheDocument();
        // The first answer does not stay in the field of the second question.
        expect(screen.getByLabelText("Votre réponse à cette question")).toHaveValue("");
        fireEvent.click(screen.getByRole("button", { name: /^Passer/ }));
      }
      fireEvent.click(await screen.findByRole("button", { name: "Je préfère ne pas noter" }));
      fireEvent.click(screen.getByRole("button", { name: "Question suivante" }));
    }
    expect(requestFollowUp.mock.calls.map(([request]) => request.dimension)).not.toContain("immersion");
    expect(requestFollowUp).toHaveBeenCalledTimes(STEPS - 1);
    finishQuickChoices();
    fireEvent.click(screen.getByRole("button", { name: "Valider et envoyer" }));
    expect(onSave).toHaveBeenCalledOnce();
    const { immersion } = onSave.mock.calls[0][0].dimensions;
    expect(immersion.video_questions?.map((item) => [item.video_id, item.answer])).toEqual([["v1", "Trop longue."], ["v2", ""]]);
    expect(immersion.follow_up).toEqual({ question: "La vidéo dans la neige ?", answer: "Trop longue." });
  });

  it("runs steps 0–6 by keyboard, skips a failed follow-up and validates and sends the edited summary", async () => {
    const requestFollowUp = vi.fn().mockRejectedValue(new Error("proxy-llm down"));
    const onSave = vi.fn<(data: QuestionnaireConversationalData) => void>();
    render(<ConversationalQuestionnaire questions={questions} sessionContext={context} requestFollowUp={requestFollowUp} onSave={onSave} />);
    expect(screen.queryByText(/\/6/)).not.toBeInTheDocument();
    accept({ age: "36–50", familiarity: "Souvent" });

    const scores = ["4", null, "3", "5", "2", "4"];
    for (let i = 0; i < STEPS; i += 1) {
      expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuetext", `Dimension ${i + 1} sur 6`);
      expect(screen.queryByText(/\d\/6/)).not.toBeInTheDocument();
      await answer(`Réponse ${i + 1}`);
      // No automatic advance: the score must be chosen and confirmed.
      const next = await screen.findByRole("button", { name: "Question suivante" });
      expect(next).toBeDisabled();
      if (scores[i]) fireEvent.click(screen.getByRole("button", { name: `Note ${scores[i]} sur 5` }));
      else fireEvent.click(screen.getByRole("button", { name: "Je préfère ne pas noter" }));
      fireEvent.click(next);
    }
    expect(requestFollowUp).toHaveBeenCalledTimes(STEPS);
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuetext", "Dimension 6 sur 6");
    expect(screen.queryByText("6/6")).not.toBeInTheDocument();
    expect(screen.getByTestId("questionnaire-wrap-up-choices")).toBeInTheDocument();
    finishQuickChoices({ duration: "Juste", recommendation: 5 });
    // Step 6 choices come before the final validation.
    expect(onSave).not.toHaveBeenCalled();

    // Final validation: radar with the not-rated dimension apart, nothing validated yet.
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByTestId("radar-not-rated")).toHaveTextContent("Utilisation et interface");
    expect(screen.queryByTestId("radar-point-interface")).not.toBeInTheDocument();
    expect(screen.queryByTestId("radar-point-wrap_up")).not.toBeInTheDocument();
    expect(screen.getByTestId("radar-point-start_role")).toBeInTheDocument();
    // Consent was given on the welcome screen: no checkbox left, the send button is ready.
    expect(screen.queryByRole("checkbox", { name: /transcription de mes réponses/ })).not.toBeInTheDocument();
    const save = screen.getByRole("button", { name: "Valider et envoyer" });
    expect(save).toBeEnabled();

    // Opt-ins need an email; an invalid email blocks the send.
    const updates = screen.getByRole("checkbox", { name: /Nouvelles de Gamiways/ });
    expect(updates).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Votre email (facultatif)"), { target: { value: "pas-un-email" } });
    expect(save).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Votre email (facultatif)"), { target: { value: "lea@example.com" } });
    expect(updates).toBeEnabled();
    fireEvent.click(updates);

    // Edit a text, change a score by an explicit tap.
    fireEvent.change(screen.getByLabelText("Votre réponse — Conversation avec les personnages"), { target: { value: "Réponse 3 corrigée" } });
    fireEvent.click(screen.getAllByRole("button", { name: "Modifier la note" })[1]);
    fireEvent.click(screen.getByRole("button", { name: "Utilisation et interface : 2 sur 5" }));
    expect(screen.getByTestId("review-score-interface")).toHaveTextContent("2/5");

    fireEvent.click(save);
    const data = onSave.mock.calls[0][0];
    expect(data.dimensions.start_role).toMatchObject({ answer: "Réponse 1", follow_up: null, score: 4, score_source: "touch" });
    expect(data.dimensions.interface).toMatchObject({ score: 2, score_source: "touch" });
    expect(data.dimensions.characters.answer).toBe("Réponse 3 corrigée");
    expect(data.dimensions.wrap_up).toMatchObject({ answer: "Réponse 6", score: 4 });
    expect(data).toMatchObject({ version: "conversational-v2", status: "completed", last_step: 6 });
    expect(data.choices).toEqual({
      age: "36–50", familiarity: "Souvent", duration: "Juste", recommendation: 5,
    });
    expect(data.summary.edited_by_user).toBe(true);
    expect(data.summary.text).toContain("Conversation avec les personnages — 3/5 · Réponse 3 corrigée");
    expect(data.consent).toEqual({ transcript_storage: true, contact_email: "lea@example.com", opt_in_updates: true, opt_in_feedback: false });
    expect(stt.create).not.toHaveBeenCalled();
  });

  it("shows a single follow-up and a spoken score validated by « Question suivante »", async () => {
    const requestFollowUp = vi.fn().mockResolvedValue("Qu'est-ce qui accrochait ?");
    render(<ConversationalQuestionnaire questions={questions} sessionContext={context} requestFollowUp={requestFollowUp} onSave={vi.fn()} />);
    accept();
    await answer("Bof, je dirais 2.");
    expect(await screen.findByText("Qu'est-ce qui accrochait ?")).toBeInTheDocument();
    await submitText("Votre réponse à cette question", "Les silences.");
    expect(screen.getByText("Vous avez parlé de 2/5. Changez la note si besoin.")).toBeInTheDocument();
    // The spoken score is selected: « Question suivante » validates it as is.
    expect(screen.getByRole("button", { name: "Note 2 sur 5" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "Question suivante" }));
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuetext", "Dimension 2 sur 6");
    expect(screen.queryByText("2/6")).not.toBeInTheDocument();
    expect(requestFollowUp).toHaveBeenCalledTimes(1);
  });

  it("allows the microphone once and keeps it open from question to question, without losing the last words", async () => {
    const mic = fakeMicrophone();
    const onProgress = vi.fn();
    render(<ConversationalQuestionnaire questions={questions} sessionContext={context} requestFollowUp={vi.fn().mockResolvedValue(null)} onSave={vi.fn()} onProgress={onProgress} />);
    accept();
    await waitFor(() => expect(micState()).toBe("listening"));
    expect(screen.queryByRole("button", { name: /J'ai fini de parler|Valider ma réponse|Répondre à la voix/ })).not.toBeInTheDocument();
    const next = () => screen.getByRole("button", { name: "Question suivante" });
    expect(next()).toBeDisabled();

    for (let i = 0; i < STEPS; i += 1) {
      await waitFor(() => expect(micState()).toBe("listening"));
      mic.say(`Réponse dite ${i + 1}`);
      expect(screen.getByLabelText("Votre réponse")).toHaveValue(`Réponse dite ${i + 1}`);
      fireEvent.click(next());
      // Score screen: the microphone is paused.
      fireEvent.click(await screen.findByRole("button", { name: "Note 3 sur 5" }));
      expect(micState()).toBe("paused");
      fireEvent.click(next());
    }
    // The final wording of the flush is what gets saved.
    expect(onProgress.mock.calls.at(-1)![0].dimensions.wrap_up.answer).toBe("Réponse dite 6.");
    expect(onProgress.mock.calls.at(-1)![0].dimensions.start_role.answer).toBe("Réponse dite 1.");
    expect(mic.getUserMedia).toHaveBeenCalledTimes(1);
    // One session per answer on the same microphone, never paused and resumed.
    expect(stt.create).toHaveBeenCalledTimes(STEPS);
    expect(mic.session.setManualMode).toHaveBeenCalledWith(true);
    expect(mic.session.flush).toHaveBeenCalledTimes(STEPS);
    expect(mic.session.stop).toHaveBeenCalledTimes(STEPS);
    expect(mic.session.pause).not.toHaveBeenCalled();
    expect(mic.session.resume).not.toHaveBeenCalled();
    // Between two answers the microphone stays allowed.
    expect(mic.tracks.stop).not.toHaveBeenCalled();
    finishQuickChoices();
    // Released at the review.
    await waitFor(() => expect(mic.tracks.stop).toHaveBeenCalled());
  });

  it("pauses listening when the text is touched, keeps the words, and resumes on request", async () => {
    const mic = fakeMicrophone();
    render(<ConversationalQuestionnaire questions={questions} sessionContext={context} requestFollowUp={vi.fn().mockResolvedValue(null)} onSave={vi.fn()} />);
    accept();
    await waitFor(() => expect(micState()).toBe("listening"));
    mic.say("Ça a bien marché");
    fireEvent.focus(screen.getByLabelText("Votre réponse"));
    await waitFor(() => expect(screen.getByLabelText("Votre réponse")).toHaveValue("Ça a bien marché."));
    expect(micState()).toBe("editing");
    expect(mic.session.stop).toHaveBeenCalledTimes(1);
    fireEvent.change(screen.getByLabelText("Votre réponse"), { target: { value: "Ça a très bien marché." } });
    fireEvent.click(screen.getByRole("button", { name: "Reprendre le micro" }));
    await waitFor(() => expect(micState()).toBe("listening"));
    mic.say("Vraiment");
    expect(screen.getByLabelText("Votre réponse")).toHaveValue("Ça a très bien marché. Vraiment");
    expect(mic.getUserMedia).toHaveBeenCalledTimes(1);
  });

  it("keeps the words already shown when the provider returns no final text", async () => {
    const mic = fakeMicrophone();
    const requestFollowUp = vi.fn().mockResolvedValue(null);
    render(<ConversationalQuestionnaire questions={questions} sessionContext={context} requestFollowUp={requestFollowUp} onSave={vi.fn()} />);
    accept();
    await waitFor(() => expect(micState()).toBe("listening"));
    mic.say("J'étais un peu perdu");
    mic.silent();
    fireEvent.click(screen.getByRole("button", { name: "Question suivante" }));
    await waitFor(() => expect(requestFollowUp).toHaveBeenCalled());
    expect(requestFollowUp.mock.calls[0][0].answer).toBe("J'étais un peu perdu");
  });

  it("« Passer » a follow-up drops what was being said", async () => {
    const mic = fakeMicrophone();
    const onProgress = vi.fn();
    render(<ConversationalQuestionnaire questions={questions} sessionContext={context} requestFollowUp={vi.fn().mockResolvedValue("Et le rôle ?")} onSave={vi.fn()} onProgress={onProgress} />);
    accept();
    await waitFor(() => expect(micState()).toBe("listening"));
    mic.say("Début");
    fireEvent.click(screen.getByRole("button", { name: "Question suivante" }));
    await screen.findByLabelText("Votre réponse à cette question");
    await waitFor(() => expect(micState()).toBe("listening"));
    mic.say("Euh non");
    fireEvent.click(screen.getByRole("button", { name: "Passer" }));
    fireEvent.click(await screen.findByRole("button", { name: "Note 3 sur 5" }));
    fireEvent.click(screen.getByRole("button", { name: "Question suivante" }));
    expect(onProgress.mock.calls.at(-1)![0].dimensions.start_role.follow_up).toEqual({ question: "Et le rôle ?", answer: "" });
    await waitFor(() => expect(screen.getByLabelText("Votre réponse")).toHaveValue(""));
  });

  it("stays off after « Couper le micro » until it is resumed", async () => {
    const mic = fakeMicrophone();
    render(<ConversationalQuestionnaire questions={questions} sessionContext={context} requestFollowUp={vi.fn().mockResolvedValue(null)} onSave={vi.fn()} />);
    accept();
    await waitFor(() => expect(micState()).toBe("listening"));
    mic.say("Un début");
    fireEvent.click(screen.getByRole("button", { name: "Couper le micro" }));
    await waitFor(() => expect(micState()).toBe("cut"));
    expect(screen.getByLabelText("Votre réponse")).toHaveValue("Un début.");
    expect(mic.tracks.stop).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Question suivante" }));
    fireEvent.click(await screen.findByRole("button", { name: "Note 3 sur 5" }));
    fireEvent.click(screen.getByRole("button", { name: "Question suivante" }));
    expect(micState()).toBe("cut");
    expect(stt.create).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Reprendre le micro" }));
    await waitFor(() => expect(micState()).toBe("listening"));
    expect(mic.getUserMedia).toHaveBeenCalledTimes(2);
  });

  it("releases the microphone in the background and waits for « Reprendre le micro »", async () => {
    const mic = fakeMicrophone();
    render(<ConversationalQuestionnaire questions={questions} sessionContext={context} requestFollowUp={vi.fn().mockResolvedValue(null)} onSave={vi.fn()} />);
    accept();
    await waitFor(() => expect(micState()).toBe("listening"));
    mic.say("Avant de partir");
    Object.defineProperty(document, "visibilityState", { configurable: true, value: "hidden" });
    act(() => { document.dispatchEvent(new Event("visibilitychange")); });
    await waitFor(() => expect(micState()).toBe("background"));
    await waitFor(() => expect(mic.tracks.stop).toHaveBeenCalled());
    expect(mic.session.stop).toHaveBeenCalled();
    expect(screen.getByLabelText("Votre réponse")).toHaveValue("Avant de partir");
    expect(screen.getByRole("button", { name: "Reprendre le micro" })).toBeEnabled();
  });

  it("releases the microphone with the exit cross", async () => {
    const mic = fakeMicrophone();
    render(<ConversationalQuestionnaire questions={questions} sessionContext={context} requestFollowUp={vi.fn().mockResolvedValue(null)} onSave={vi.fn()} onSkip={vi.fn()} />);
    accept();
    await waitFor(() => expect(micState()).toBe("listening"));
    fireEvent.click(screen.getByRole("button", { name: "Quitter le questionnaire" }));
    await waitFor(() => expect(mic.tracks.stop).toHaveBeenCalled());
    expect(mic.session.stop).toHaveBeenCalled();
  });

  it("falls back to writing when the microphone is refused", async () => {
    const getUserMedia = vi.fn().mockRejectedValue(new DOMException("refusé", "NotAllowedError"));
    Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia } });
    render(<ConversationalQuestionnaire questions={questions} sessionContext={context} requestFollowUp={vi.fn().mockResolvedValue(null)} onSave={vi.fn()} />);
    accept();
    expect(await screen.findByRole("alert")).toHaveTextContent("Micro refusé");
    expect(micState()).toBe("error");
    await answer("Par écrit.");
    expect(await screen.findByRole("button", { name: "Note 3 sur 5" })).toBeInTheDocument();
    expect(stt.create).not.toHaveBeenCalled();
  });

  it("says it is listening only once the connection takes the audio", async () => {
    const mic = fakeMicrophone();
    mic.session.isActive = false;
    render(<ConversationalQuestionnaire questions={questions} sessionContext={context} requestFollowUp={vi.fn().mockResolvedValue(null)} onSave={vi.fn()} />);
    accept();
    await waitFor(() => expect(mic.session.start).toHaveBeenCalled());
    expect(micState()).toBe("starting");
    mic.session.isActive = true;
    await waitFor(() => expect(micState()).toBe("listening"));
  });

  it("with a batch provider, opens « Question suivante » while listening, before any text", async () => {
    stt.mode = "batch";
    const mic = fakeMicrophone();
    let emit: (text: string, final: boolean) => void = () => {};
    mic.session.flush.mockImplementation(async () => { emit("Transcrit après coup.", true); });
    stt.create.mockImplementation(async (cb: typeof emit) => { emit = cb; return mic.session; });
    const requestFollowUp = vi.fn().mockResolvedValue(null);
    render(<ConversationalQuestionnaire questions={questions} sessionContext={context} requestFollowUp={requestFollowUp} onSave={vi.fn()} />);
    accept();
    await waitFor(() => expect(micState()).toBe("listening"));
    fireEvent.click(screen.getByRole("button", { name: "Question suivante" }));
    fireEvent.click(await screen.findByRole("button", { name: "Note 3 sur 5" }));
    expect(requestFollowUp.mock.calls[0][0].answer).toBe("Transcrit après coup.");
    fireEvent.click(screen.getByRole("button", { name: "Question suivante" }));
    await waitFor(() => expect(stt.create).toHaveBeenCalledTimes(2));
    expect(mic.getUserMedia).toHaveBeenCalledTimes(1);
  });

  it("docks the microphone and validation at the bottom on a phone and folds the review", async () => {
    const phone = { ...context, device_class: "smartphone" as const };
    const onSave = vi.fn<(data: QuestionnaireConversationalData) => void>();
    const { container } = render(<ConversationalQuestionnaire questions={questions} sessionContext={phone} requestFollowUp={vi.fn().mockResolvedValue(null)} onSave={onSave} />);
    expect(container.querySelector('[data-questionnaire-layout="phone"]')).not.toBeNull();
    const bar = container.querySelector('[data-docked="true"]')!;
    expect(bar).not.toBeNull();
    expect(within(bar as HTMLElement).getByRole("button", { name: WELCOME })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: WELCOME }));
    expect(within(container.querySelector('[data-docked="true"]') as HTMLElement).getByRole("button", { name: "Continuer" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Continuer" }));
    const docked = container.querySelector('[data-docked="true"]')!;
    expect(within(docked as HTMLElement).getByTestId("questionnaire-mic-invite")).toBeInTheDocument();
    expect(within(docked as HTMLElement).getByRole("button", { name: "Question suivante" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Votre réponse"), { target: { value: "Texte" } });
    expect(within(container.querySelector('[data-docked="true"]') as HTMLElement).getByRole("button", { name: "Question suivante" })).toBeEnabled();

    for (let i = 0; i < STEPS; i += 1) {
      await answer(`Réponse ${i + 1}`);
      fireEvent.click(await screen.findByRole("button", { name: `Note ${(i % 5) + 1} sur 5` }));
      const next = screen.getByRole("button", { name: "Question suivante" });
      expect(next.closest('[data-docked="true"]')).not.toBeNull();
      fireEvent.click(next);
    }
    expect(screen.getByRole("button", { name: "Voir ma synthèse" }).closest('[data-docked="true"]')).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Voir ma synthèse" }));
    // Folded cards: a summary line, the editor opens on demand.
    expect(screen.queryByLabelText("Votre réponse — Immersion et émotion")).not.toBeInTheDocument();
    expect(screen.getByTestId("review-score-immersion")).toHaveTextContent("4/5");
    fireEvent.click(screen.getByRole("button", { name: /Relire ou corriger — Immersion et émotion/ }));
    expect(screen.getByLabelText("Votre réponse — Immersion et émotion")).toHaveValue("Réponse 4");
    const send = screen.getByRole("button", { name: "Valider et envoyer" });
    expect(send.closest('[data-docked="true"]')).not.toBeNull();
    fireEvent.click(send);
    expect(onSave.mock.calls[0][0].summary.edited_by_user).toBe(false);
  });

  it("puts the question and the transcript side by side on desktop", () => {
    const { container } = render(<ConversationalQuestionnaire questions={questions} sessionContext={context} requestFollowUp={vi.fn().mockResolvedValue(null)} onSave={vi.fn()} />);
    accept();
    expect(container.querySelector('[data-questionnaire-layout="desktop"]')).not.toBeNull();
    expect(screen.getByTestId("questionnaire-step").className).toContain("grid-cols-2");
    expect(container.querySelector('[data-docked="true"]')).toBeNull();
  });

  it("shows the follow-up as the prominent question, with the earlier answer one tap away", async () => {
    render(<ConversationalQuestionnaire questions={questions} sessionContext={context} requestFollowUp={vi.fn().mockResolvedValue("Qu'est-ce qui accrochait ?")} onSave={vi.fn()} />);
    accept();
    await answer("Ma première réponse");
    const box = await screen.findByTestId("questionnaire-follow-up");
    expect(box).toHaveTextContent("Qu'est-ce qui accrochait ?");
    expect(screen.getByText("Revoir ma question et ma réponse").closest("details")).not.toHaveAttribute("open");
  });

  it("puts the optional email and the send button before the answers summary", async () => {
    render(<ConversationalQuestionnaire questions={questions} sessionContext={context} requestFollowUp={vi.fn().mockResolvedValue(null)} onSave={vi.fn()} />);
    accept();
    for (let i = 0; i < STEPS; i += 1) {
      await answer(`Réponse ${i + 1}`);
      fireEvent.click(await screen.findByRole("button", { name: "Note 3 sur 5" }));
      fireEvent.click(screen.getByRole("button", { name: "Question suivante" }));
    }
    finishQuickChoices();
    const panel = screen.getByTestId("review-send-panel");
    const firstCard = screen.getByTestId("review-start_role");
    expect(panel.compareDocumentPosition(firstCard) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole("button", { name: "Valider et envoyer" })).toBeEnabled();
  });

  it("opens on the privacy notice, then introduces the first question only", async () => {
    render(<ConversationalQuestionnaire questions={questions} sessionContext={context} requestFollowUp={vi.fn().mockResolvedValue(null)} onSave={vi.fn()} />);
    const welcome = screen.getByTestId("questionnaire-welcome");
    const points = screen.getByTestId("questionnaire-privacy-points").querySelectorAll("li");
    expect(points).toHaveLength(5);
    expect(welcome).toHaveTextContent(/enregistrées au fur et à mesure, sous forme de texte/);
    expect(welcome).toHaveTextContent(/nous ne gardons aucun enregistrement audio/);
    // Nothing the code cannot back: no duration, no "anonyme", no "aucun tiers".
    expect(welcome).not.toHaveTextContent(/minutes|anonyme|tiers|jamais/i);
    expect(welcome).toHaveTextContent(/liées à votre session de test.*email \(facultatif\), il est enregistré/);
    expect(screen.getByRole("link", { name: "Détail de la confidentialité" })).toHaveAttribute("href", "/confidentialite");
    expect(screen.queryByLabelText("Votre réponse")).not.toBeInTheDocument();
    accept();
    expect(screen.getByTestId("questionnaire-intro")).toHaveTextContent("Répondez librement, comme si vous racontiez à quelqu'un, à voix haute ou par écrit");
    await answer("Réponse 1");
    fireEvent.click(await screen.findByRole("button", { name: "Note 3 sur 5" }));
    fireEvent.click(screen.getByRole("button", { name: "Question suivante" }));
    expect(screen.queryByTestId("questionnaire-intro")).not.toBeInTheDocument();
  });

  it("reports the opening and each validated answer, and keeps an abandoned questionnaire « en cours »", async () => {
    const onProgress = vi.fn();
    render(<ConversationalQuestionnaire questions={questions} sessionContext={context} requestFollowUp={vi.fn().mockResolvedValue(null)} onSave={vi.fn()} onProgress={onProgress} />);
    expect(onProgress).not.toHaveBeenCalled();
    accept();
    // Opening (« D'accord ») then the validated profile (step 0).
    expect(onProgress).toHaveBeenCalledTimes(2);
    expect(onProgress.mock.calls[0][0]).toMatchObject({ version: "conversational-v2", status: "in_progress", last_step: null });
    expect(onProgress.mock.calls[1][0]).toMatchObject({ status: "in_progress", last_step: 0 });
    await answer("Le rôle était clair.");
    fireEvent.click(await screen.findByRole("button", { name: "Note 4 sur 5" }));
    fireEvent.click(screen.getByRole("button", { name: "Question suivante" }));
    const last = onProgress.mock.calls.at(-1)![0];
    expect(last).toMatchObject({ status: "in_progress", last_step: 1 });
    expect(last.dimensions.start_role).toMatchObject({ answer: "Le rôle était clair.", score: 4 });
    // Abandon here: nothing else is sent, the last snapshot stays « en cours » at step 1.
    expect(onProgress.mock.calls.every(([p]) => p.status === "in_progress")).toBe(true);
  });

  it("proposes the inferred score, validated implicitly, and keeps the proposal as « note IA »", async () => {
    const requestScore = vi.fn().mockResolvedValue({ score: 4, confidence: 0.9 });
    const onProgress = vi.fn();
    render(<ConversationalQuestionnaire questions={questions} sessionContext={context} requestFollowUp={vi.fn().mockResolvedValue("Et votre rôle ?")}
      requestScore={requestScore} onSave={vi.fn()} onProgress={onProgress} />);
    accept();
    await answer("La vidéo était claire.");
    await screen.findByLabelText("Votre réponse à cette question");
    await submitText("Votre réponse à cette question", "Rôle clair aussi.");
    expect(await screen.findByText("D'après votre réponse, je propose 4/5. Ajustez si besoin.")).toBeInTheDocument();
    expect(requestScore.mock.calls[0][0]).toMatchObject({
      dimension: "start_role",
      text: "La vidéo était claire.\n\nRelance — Et votre rôle ?\nRôle clair aussi.",
    });
    // No 1–5 pastilles and no « C'est correct »: « Question suivante » validates the proposal.
    expect(screen.queryByRole("button", { name: "Note 3 sur 5" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /C'est correct/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Question suivante" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Question suivante" }));
    expect(onProgress.mock.calls.at(-1)![0].dimensions.start_role).toMatchObject({ score: 4, score_source: "ai_confirmed", ai_score: 4, ai_confidence: 0.9 });
  });

  it("adjusts the proposal with − / +, or records « ne pas noter » as null, never 0", async () => {
    const requestScore = vi.fn().mockResolvedValue({ score: 4, confidence: 0.9 });
    const onProgress = vi.fn();
    render(<ConversationalQuestionnaire questions={questions} sessionContext={context} requestFollowUp={vi.fn().mockResolvedValue(null)}
      requestScore={requestScore} onSave={vi.fn()} onProgress={onProgress} />);
    accept();
    await answer("Plutôt bien.");
    await screen.findByText("D'après votre réponse, je propose 4/5. Ajustez si besoin.");
    fireEvent.click(screen.getByRole("button", { name: /Augmenter la note/ }));
    expect(screen.getByTestId("questionnaire-score-value")).toHaveTextContent("5/5");
    expect(screen.getByRole("button", { name: /Augmenter la note/ })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: /Diminuer la note/ }));
    fireEvent.click(screen.getByRole("button", { name: /Diminuer la note/ }));
    expect(screen.getByText("Votre note : 3/5")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Question suivante" }));
    expect(onProgress.mock.calls.at(-1)![0].dimensions.start_role).toMatchObject({ score: 3, score_source: "ai_adjusted", ai_score: 4 });

    await answer("Je ne sais pas.");
    await screen.findByText("D'après votre réponse, je propose 4/5. Ajustez si besoin.");
    fireEvent.click(screen.getByRole("button", { name: "Je préfère ne pas noter" }));
    fireEvent.click(screen.getByRole("button", { name: "Question suivante" }));
    expect(onProgress.mock.calls.at(-1)![0].dimensions.interface).toMatchObject({ score: null, score_source: null, ai_score: 4 });
  });

  it("asks the score directly when the confidence is low", async () => {
    render(<ConversationalQuestionnaire questions={questions} sessionContext={context} requestFollowUp={vi.fn().mockResolvedValue(null)}
      requestScore={vi.fn().mockResolvedValue({ score: 2, confidence: 0.3 })} onSave={vi.fn()} />);
    accept();
    await answer("Mouais.");
    expect(await screen.findByRole("button", { name: "Note 2 sur 5" })).toBeInTheDocument();
    expect(screen.queryByTestId("questionnaire-score-proposal")).not.toBeInTheDocument();
    expect(screen.getByText(/Quelle note donneriez-vous au démarrage/)).toBeInTheDocument();
  });

  it("goes from the step-6 choices straight to the review, without usage or global opinion", async () => {
    const onSave = vi.fn<(data: QuestionnaireConversationalData) => void>();
    render(<ConversationalQuestionnaire questions={questions} sessionContext={context} requestFollowUp={vi.fn().mockResolvedValue(null)} onSave={onSave} />);
    accept({ age: "< 18" });
    for (let i = 0; i < STEPS; i += 1) {
      await answer(`Réponse ${i + 1}`);
      fireEvent.click(await screen.findByRole("button", { name: "Note 3 sur 5" }));
      fireEvent.click(screen.getByRole("button", { name: "Question suivante" }));
    }
    finishQuickChoices({ duration: "Trop court" });
    expect(screen.queryByText(/Usage et suite|Et pour la suite|Dans quel contexte|avis sur l'ensemble/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Valider et envoyer" }));
    expect(onSave.mock.calls[0][0].choices).toEqual({ age: "< 18", familiarity: null, duration: "Trop court", recommendation: null });
  });

  it("opens on an explicit welcome button without « Passer le questionnaire », then offers a discreet exit cross", () => {
    const onSkip = vi.fn();
    render(<ConversationalQuestionnaire questions={questions} sessionContext={context} requestFollowUp={vi.fn().mockResolvedValue(null)} onSave={vi.fn()} onSkip={onSkip} />);
    expect(screen.queryByText("Passer le questionnaire")).not.toBeInTheDocument();
    expect(screen.queryByText("Votre retour")).not.toBeInTheDocument();
    accept();
    // Dimension name as the title, with a progress bar and the « X/6 » marker.
    expect(screen.getByTestId("questionnaire-dimension")).toHaveTextContent("Démarrage et rôle");
    expect(screen.getByRole("progressbar", { name: "Progression du questionnaire" })).toHaveAttribute("aria-valuenow", "1");
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuetext", "Dimension 1 sur 6");
    expect(screen.queryByText("1/6")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Quitter le questionnaire" }));
    expect(onSkip).toHaveBeenCalledTimes(1);
  });

  it("validates the score step with « Question suivante » only once a score or « ne pas noter » is chosen when nothing is proposed", async () => {
    render(<ConversationalQuestionnaire questions={questions} sessionContext={context} requestFollowUp={vi.fn().mockResolvedValue(null)} onSave={vi.fn()} />);
    accept();
    await answer("Réponse");
    const next = await screen.findByRole("button", { name: "Question suivante" });
    expect(next).toBeDisabled();
    // No typed comment on the score any more (v2 lot 7).
    expect(screen.queryByRole("button", { name: "Ajouter un mot sur la note" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Je préfère ne pas noter" }));
    expect(next).toBeEnabled();
  });

});
