import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ConversationalSessionContext, QuestionnaireConversationalData } from "@/types";
import { baseDimensionQuestions } from "@/services/conversationalQuestionnaire";

const stt = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock("@/services/stt", () => ({ createConfiguredSTT: stt.create }));

import ConversationalQuestionnaire from "./ConversationalQuestionnaire";

const context = {
  session_id: "s1", film: "vu", teaser: { seen: true, skipped: false }, starting_character: "max",
  characters_called: ["max"], handoffs: [], cinematics: [], duration_seconds: 200, turn_count: 4,
  avg_latency_ms: 1800, max_latency_ms: 3000, mic_errors: 0, hands_free: false, end_reason: "timer",
  device_class: "desktop", call_mode: "tts", avatar_fallback: false, role_profile: null, posture: null,
  transcript_available: true,
} satisfies ConversationalSessionContext;

const questions = baseDimensionQuestions(context);

function answer(text: string) {
  fireEvent.change(screen.getByLabelText("Votre réponse"), { target: { value: text } });
  fireEvent.click(screen.getByRole("button", { name: "Valider ma réponse" }));
}

/** Accepts the privacy notice of the welcome screen. */
function accept() {
  fireEvent.click(screen.getByRole("button", { name: "D'accord" }));
}

const STEPS = 6;

describe("ConversationalQuestionnaire", () => {
  it("runs six steps by keyboard, skips a failed follow-up and validates and sends the edited summary", async () => {
    const requestFollowUp = vi.fn().mockRejectedValue(new Error("proxy-llm down"));
    const onSave = vi.fn<(data: QuestionnaireConversationalData) => void>();
    render(<ConversationalQuestionnaire questions={questions} sessionContext={context} requestFollowUp={requestFollowUp} onSave={onSave} />);
    accept();

    const scores = ["4", null, "3", "5", "2", "4"];
    for (let i = 0; i < STEPS; i += 1) {
      expect(screen.getByText(`${i + 1}/${STEPS}`)).toBeInTheDocument();
      answer(`Réponse ${i + 1}`);
      // No automatic advance: the score must be chosen and confirmed.
      const next = await screen.findByRole("button", { name: i === STEPS - 1 ? "Terminer" : "Question suivante" });
      expect(next).toBeDisabled();
      if (scores[i]) fireEvent.click(screen.getByRole("button", { name: `Note ${scores[i]} sur 5` }));
      else fireEvent.click(screen.getByRole("button", { name: "Je préfère ne pas noter" }));
      fireEvent.click(next);
    }
    expect(requestFollowUp).toHaveBeenCalledTimes(STEPS);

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
    expect(data.summary.edited_by_user).toBe(true);
    expect(data.summary.text).toContain("Conversation avec les personnages — 3/5 · Réponse 3 corrigée");
    expect(data.consent).toEqual({ transcript_storage: true, contact_email: "lea@example.com", opt_in_updates: true, opt_in_feedback: false });
    expect(stt.create).not.toHaveBeenCalled();
  });

  it("shows a single follow-up and a spoken score that needs confirmation", async () => {
    const requestFollowUp = vi.fn().mockResolvedValue("Qu'est-ce qui accrochait ?");
    render(<ConversationalQuestionnaire questions={questions} sessionContext={context} requestFollowUp={requestFollowUp} onSave={vi.fn()} />);
    accept();
    answer("Bof, je dirais 2.");
    expect(await screen.findByText("Qu'est-ce qui accrochait ?")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Votre précision"), { target: { value: "Les silences." } });
    fireEvent.click(screen.getByRole("button", { name: "Valider ma précision" }));
    expect(screen.getByText("Vous avez parlé de 2/5. Confirmez-vous cette note ?")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Question suivante" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Confirmer 2/5" }));
    fireEvent.click(screen.getByRole("button", { name: "Question suivante" }));
    expect(screen.getByText("2/6")).toBeInTheDocument();
    expect(requestFollowUp).toHaveBeenCalledTimes(1);
  });

  it("dictates through the STT facade, shows words live and keeps them editable", async () => {
    let emit: (text: string, final: boolean) => void = () => {};
    const session = {
      isActive: true,
      start: vi.fn().mockResolvedValue(undefined),
      stop: vi.fn(),
      pause: vi.fn(),
      resume: vi.fn(),
      setManualMode: vi.fn(),
      flush: vi.fn(async () => { emit("Ça a bien marché", true); }),
    };
    stt.create.mockImplementation(async (cb: typeof emit) => { emit = cb; return session; });
    Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia: vi.fn().mockResolvedValue({ getTracks: () => [] }) } });
    render(<ConversationalQuestionnaire questions={questions} sessionContext={context} requestFollowUp={vi.fn().mockResolvedValue(null)} onSave={vi.fn()} />);
    accept();

    fireEvent.click(screen.getByRole("button", { name: "Répondre à la voix" }));
    await screen.findByRole("button", { name: "J'ai fini de parler" });
    act(() => emit("Ça a bien", false));
    expect(screen.getByLabelText("Votre réponse")).toHaveValue("Ça a bien");
    expect(screen.getByRole("button", { name: "Valider ma réponse" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "J'ai fini de parler" }));
    await waitFor(() => expect(screen.getByLabelText("Votre réponse")).toHaveValue("Ça a bien marché"));
    expect(session.setManualMode).toHaveBeenCalledWith(true);
    fireEvent.change(screen.getByLabelText("Votre réponse"), { target: { value: "Ça a très bien marché" } });
    expect(screen.getByRole("button", { name: "Valider ma réponse" })).toBeEnabled();
  });

  it("keeps the words already shown when the provider returns no final text", async () => {
    let emit: (text: string, final: boolean) => void = () => {};
    const session = {
      isActive: true,
      start: vi.fn().mockResolvedValue(undefined),
      stop: vi.fn(),
      pause: vi.fn(),
      resume: vi.fn(),
      setManualMode: vi.fn(),
      flush: vi.fn(async () => { /* no final text */ }),
    };
    stt.create.mockImplementation(async (cb: typeof emit) => { emit = cb; return session; });
    Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia: vi.fn().mockResolvedValue({ getTracks: () => [] }) } });
    render(<ConversationalQuestionnaire questions={questions} sessionContext={context} requestFollowUp={vi.fn().mockResolvedValue(null)} onSave={vi.fn()} />);
    accept();

    fireEvent.change(screen.getByLabelText("Votre réponse"), { target: { value: "Début." } });
    fireEvent.click(screen.getByRole("button", { name: "Répondre à la voix" }));
    await screen.findByRole("button", { name: "J'ai fini de parler" });
    act(() => emit("J'étais un peu perdu", false));
    fireEvent.click(screen.getByRole("button", { name: "J'ai fini de parler" }));
    await waitFor(() => expect(screen.getByLabelText("Votre réponse")).toHaveValue("Début. J'étais un peu perdu"));
    expect(screen.getByRole("button", { name: "Valider ma réponse" })).toBeEnabled();
  });

  it("docks the microphone and validation at the bottom on a phone and folds the review", async () => {
    const phone = { ...context, device_class: "smartphone" as const };
    const onSave = vi.fn<(data: QuestionnaireConversationalData) => void>();
    const { container } = render(<ConversationalQuestionnaire questions={questions} sessionContext={phone} requestFollowUp={vi.fn().mockResolvedValue(null)} onSave={onSave} />);
    expect(container.querySelector('[data-questionnaire-layout="phone"]')).not.toBeNull();
    const bar = container.querySelector('[data-docked="true"]')!;
    expect(bar).not.toBeNull();
    expect(within(bar as HTMLElement).getByRole("button", { name: "D'accord" })).toBeInTheDocument();
    accept();
    const docked = container.querySelector('[data-docked="true"]')!;
    expect(within(docked as HTMLElement).getByRole("button", { name: "Répondre à la voix" })).toBeInTheDocument();
    expect(within(docked as HTMLElement).getByRole("button", { name: "Valider ma réponse" })).toBeInTheDocument();

    for (let i = 0; i < STEPS; i += 1) {
      answer(`Réponse ${i + 1}`);
      fireEvent.click(await screen.findByRole("button", { name: `Note ${(i % 5) + 1} sur 5` }));
      const next = screen.getByRole("button", { name: i === STEPS - 1 ? "Terminer" : "Question suivante" });
      expect(next.closest('[data-docked="true"]')).not.toBeNull();
      fireEvent.click(next);
    }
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
    answer("Ma première réponse");
    const box = await screen.findByTestId("questionnaire-follow-up");
    expect(box).toHaveTextContent("Qu'est-ce qui accrochait ?");
    expect(screen.getByText("Revoir ma question et ma réponse").closest("details")).not.toHaveAttribute("open");
  });

  it("puts the optional email and the send button before the answers summary", async () => {
    render(<ConversationalQuestionnaire questions={questions} sessionContext={context} requestFollowUp={vi.fn().mockResolvedValue(null)} onSave={vi.fn()} />);
    accept();
    for (let i = 0; i < STEPS; i += 1) {
      answer(`Réponse ${i + 1}`);
      fireEvent.click(await screen.findByRole("button", { name: "Note 3 sur 5" }));
      fireEvent.click(screen.getByRole("button", { name: i === STEPS - 1 ? "Terminer" : "Question suivante" }));
    }
    const panel = screen.getByTestId("review-send-panel");
    const firstCard = screen.getByTestId("review-start_role");
    expect(panel.compareDocumentPosition(firstCard) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole("button", { name: "Valider et envoyer" })).toBeEnabled();
  });

  it("opens on the privacy notice, then introduces the first question only", async () => {
    render(<ConversationalQuestionnaire questions={questions} sessionContext={context} requestFollowUp={vi.fn().mockResolvedValue(null)} onSave={vi.fn()} />);
    expect(screen.getByTestId("questionnaire-welcome")).toHaveTextContent(/enregistrées au fur et à mesure.*L'audio n'est jamais enregistré/);
    expect(screen.queryByLabelText("Votre réponse")).not.toBeInTheDocument();
    accept();
    expect(screen.getByTestId("questionnaire-intro")).toHaveTextContent("Répondez à voix haute, librement");
    answer("Réponse 1");
    fireEvent.click(await screen.findByRole("button", { name: "Note 3 sur 5" }));
    fireEvent.click(screen.getByRole("button", { name: "Question suivante" }));
    expect(screen.queryByTestId("questionnaire-intro")).not.toBeInTheDocument();
  });

  it("reports the opening and each validated answer, and keeps an abandoned questionnaire « en cours »", async () => {
    const onProgress = vi.fn();
    render(<ConversationalQuestionnaire questions={questions} sessionContext={context} requestFollowUp={vi.fn().mockResolvedValue(null)} onSave={vi.fn()} onProgress={onProgress} />);
    expect(onProgress).not.toHaveBeenCalled();
    accept();
    expect(onProgress).toHaveBeenCalledTimes(1);
    expect(onProgress.mock.calls[0][0]).toMatchObject({ version: "conversational-v2", status: "in_progress", last_step: 0 });
    answer("Le rôle était clair.");
    fireEvent.click(await screen.findByRole("button", { name: "Note 4 sur 5" }));
    fireEvent.click(screen.getByRole("button", { name: "Question suivante" }));
    const last = onProgress.mock.calls.at(-1)![0];
    expect(last).toMatchObject({ status: "in_progress", last_step: 1 });
    expect(last.dimensions.start_role).toMatchObject({ answer: "Le rôle était clair.", score: 4 });
    // Abandon here: nothing else is sent, the last snapshot stays « en cours » at step 1.
    expect(onProgress.mock.calls.every(([p]) => p.status === "in_progress")).toBe(true);
  });
});
