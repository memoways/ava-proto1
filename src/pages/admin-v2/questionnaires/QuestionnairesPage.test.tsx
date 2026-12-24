import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SessionRow } from "@/components/admin/SessionsTab";
import { callLLM } from "@/services/openRouterLLM";
import { DEFAULT_QUESTIONNAIRE_SCORE_PROMPT, defaultQuestionnaireQuestionsSettings, defaultQuestionnaireScoreSettings } from "@/services/settingsService";
import { missingSettings, openFolds, renderAdmin, saveBar, saveFromBar, TEST_ENVIRONMENT } from "@/test/adminPage";
import { failFake, fakeOtherWrites, resetFakeAdminClient, setFakeAnswer, setFakeTable } from "@/test/fakeAdminClient";
import { failFakeReads, fakeRow, fakeWrites, setFakeRow } from "@/test/fakeAdminSettings";
import QuestionnairesPage from "./QuestionnairesPage";

vi.mock("@/integrations/supabase/client", async () => ({ supabase: (await import("@/test/fakeAdminClient")).fakeAdminClient }));
vi.mock("@/services/openRouterLLM", async (original) => ({ ...(await original<object>()), callLLM: vi.fn() }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() } }));

const QUESTIONS = "ava_questionnaire_questions";
const SCORE = "ava_questionnaire_score_settings";
const KEYS = ["start_role", "interface", "characters", "immersion", "technical", "wrap_up"];

const answers = (scores: Array<number | null>, over: object = {}) => ({
  version: "conversational-v2", status: "completed", started_at: "2026-12-20T10:00:00Z",
  dimensions: Object.fromEntries(KEYS.map((key, index) => [key, {
    question: `Question ${key} ?`, answer: `Réponse ${key}`, score: scores[index] ?? null, score_comment: index === 4 ? "Un peu lent" : null,
    follow_up: index === 1 ? { question: "Pourquoi ?", answer: "Parce que" } : null,
  }])),
  summary: { text: "Une synthèse", edited_by_user: true }, choices: { age: "25-34", global_opinion: "Un avis" },
  consent: { opt_in_updates: true, opt_in_feedback: true, contact_email: "a@example.test" },
  session_context: { device_class: "desktop", call_mode: "tts", avatar_fallback: true, duration_seconds: 580, turn_count: 22, avg_latency_ms: 2100, max_latency_ms: 6400, characters_called: ["max", "emma"], end_reason: "fin", film: "pas_vu", hands_free: true, mic_errors: 0 },
  ...over,
});
const session = (id: string, questionnaire_responses: unknown, over: object = {}) => ({
  id, started_at: `2026-12-2${id.length % 3}T10:00:00Z`, tester_label: null, environment_id: TEST_ENVIRONMENT, locale: "fr", device_class: null, duration_seconds: null,
  conversation_log: null, game_over_reason: null, questionnaire_responses, ...over,
}) as unknown as SessionRow;

const LISTED = session("session-listee", answers([4, 4, 4, null, 2, null]), { tester_label: "Alix" });
const OLD = session("session-ancienne", { experience_rating: 7, open_feedback: "Bien", suggestions: "Plus long" }, { tester_label: "Bo" });
const GONE = session("session-supprimee", answers([1, 1, 1, 1, 1, 1]), { tester_label: "Camille" });
const notionRow = (sessionId: string, people: string[] = []) => ({ sessionId, pageId: `p-${sessionId}`, url: "https://example.test/ligne", title: "Ligne", status: null, people });

const onRefresh = vi.fn();
const page = (sessions = [LISTED, OLD, GONE], loadError: string | null = null) => renderAdmin(<QuestionnairesPage sessions={sessions} loadError={loadError} onRefresh={onRefresh} />);
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const list = () => screen.findByRole("button", { name: "Réponses (2)" });
const answerDialog = async (name: string) => fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name }));
const openQuestions = async () => { click("Questions"); await screen.findByRole("heading", { name: "1. Démarrage et rôle" }); };
const openScore = async () => { click("Note proposée"); await screen.findByText(/Modèles, délai et consigne/); openFolds(); };
const card = (name: string) => within(screen.getByRole("region", { name }));

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  resetFakeAdminClient([]);
  setFakeAnswer("questionnaire-notion-index", { success: true, rows: [notionRow(LISTED.id, ["Alix Test"]), notionRow(OLD.id), notionRow("ailleurs-1")], read_at: "2026-12-24T09:00:00Z" });
});
afterEach(cleanup);

describe("Questionnaires, réponses", () => {
  it("montre tous les réglages de l'inventaire et n'écrit rien en s'ouvrant", async () => {
    page();
    await list();
    await openQuestions();
    await openScore();
    expect(missingSettings("questionnaires", screen.getByTestId("questionnaires-page"))).toEqual([]);
    expect(screen.getAllByLabelText("Question principale")).toHaveLength(6);
    expect(screen.getAllByLabelText("Questions complémentaires")).toHaveLength(6);
    expect(fakeWrites()).toEqual([]);
    expect(fakeOtherWrites()).toEqual([]);
  });

  it("suit Notion : une ligne supprimée là-bas est masquée, montrée sur demande et hors des moyennes", async () => {
    page();
    await list();
    expect(screen.getByText(/1 réponse masquée \(supprimée dans Notion\) · 1 ligne Notion sans réponse/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Ouvrir le questionnaire de Camille" })).toBeNull();
    click("Moyennes et paroles");
    expect(screen.getByText(/Questionnaire conversationnel \(1 réponse\)/).textContent).toContain("non compté : 1 ancien questionnaire, 1 réponse absente de Notion");
    const row = (name: string) => within(screen.getByTestId("means-view")).getByRole("rowheader", { name }).closest("tr")!.textContent;
    expect(row("Démarrage et rôle")).toBe("Démarrage et rôle4,0/510");
    expect(row("Bilan")).toBe("Bilanaucune note01");
    click("Réponses (2)");
    click("Voir aussi les absents de Notion (1)");
    expect(screen.getByRole("button", { name: "Ouvrir le questionnaire de Camille" })).toBeTruthy();
    click("Moyennes et paroles");
    expect(row("Démarrage et rôle")).toBe("Démarrage et rôle2,5/520");
    fireEvent.click(within(screen.getByRole("group", { name: "Filtrer par appareil" })).getByRole("button", { name: "Tablette" }));
    expect(screen.getByText("Aucune réponse conversationnelle pour ce filtre.")).toBeTruthy();
  });

  it("n'efface que les lignes affichées, après avoir dit lesquelles", async () => {
    setFakeTable("sessions", [{ id: LISTED.id }, { id: OLD.id }, { id: GONE.id }]);
    page();
    await list();
    click("Voir aussi les absents de Notion (1)");
    fireEvent.click(screen.getByLabelText("Tout sélectionner"));
    expect(screen.getByRole("button", { name: "Supprimer (3)" })).toBeTruthy();
    click("Masquer les absents de Notion");
    click("Supprimer (2)");
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog.textContent).toContain("Alix Test");
    expect(dialog.textContent).not.toContain("Camille");
    await answerDialog("Annuler");
    expect(fakeOtherWrites()).toEqual([]);
    click("Supprimer (2)");
    await answerDialog("Supprimer (2)");
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("2 questionnaire(s) effacé(s)"));
    const [write] = fakeOtherWrites();
    expect(write).toMatchObject({ table: "sessions", op: "update", value: { questionnaire_responses: null } });
    expect([...(write.filters[0][1] as string[])].sort()).toEqual([OLD.id, LISTED.id].sort());
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  it("dit quand la base n'a pas tout effacé", async () => {
    setFakeTable("sessions", [{ id: LISTED.id }]);
    page();
    await list();
    fireEvent.click(screen.getByLabelText("Tout sélectionner"));
    click("Supprimer (2)");
    await answerDialog("Supprimer (2)");
    await waitFor(() => expect(toast.warning).toHaveBeenCalledWith("1 questionnaire(s) effacé(s) sur 2 : la base a refusé les autres."));
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("dit chaque lecture ratée, jamais « aucun »", async () => {
    failFake("questionnaire-notion-index", "panne Notion");
    failFake("llm_usage");
    page([LISTED], "coupure");
    expect(await screen.findByText(/Notion non lu \(panne Notion\)/)).toBeTruthy();
    expect(screen.getByText(/Sessions lues en partie ou pas du tout \(coupure\)/)).toBeTruthy();
    expect(await screen.findByText(/Traces non lues, ou lues en partie : appels au modèle/)).toBeTruthy();
    expect(screen.queryByText("aucun")).toBeNull();
  });

  it("ne dit pas « aucune réponse » avant d'avoir reçu les sessions", () => {
    page([]);
    expect(screen.getByRole("button", { name: "Réponses (…)" })).toBeTruthy();
    expect(screen.getAllByText(/Lecture des parties/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/0 réponse/)).toBeNull();
  });

  it("ouvre une réponse, sa fiche et ses bugs, puis revient à la ligne", async () => {
    setFakeTable("voice_error_events", [{ session_id: LISTED.id, created_at: "2026-12-20T10:01:00Z", component: "tts", provider: "test", error_type: "timeout", error_message: "délai", turn_index: 3 }]);
    setFakeTable("voice_turn_events", [{ session_id: LISTED.id, created_at: "2026-12-20T10:02:00Z", event_name: "voice_turn_completed", severity: "critical", turn_index: 5, voice_ready_ms: 6400 }]);
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    page();
    await list();
    await screen.findByText("1 panne");
    click("Ouvrir le questionnaire de Alix Test");
    const detail = within(screen.getByTestId("answer-detail"));
    expect(document.activeElement?.textContent).toBe("Alix Test");
    const text = screen.getByTestId("answer-detail").textContent!;
    for (const said of ["moy. 3,5/5", "moyenne des thèmes notés", "« Réponse interface »", "« Parce que »", "Sur la note : Un peu lent", "Synthèse corrigée par la personne", "Un avis", "actualités · feedback détaillé", "Non évalué : Immersion et émotion"]) expect(text).toContain(said);
    for (const [name, value] of [["Mode", "Voix seule (repli voix)"], ["Personnages", "Max, Emma"], ["Fin", "fin"], ["Film", "Pas vu"], ["Mains libres", "Oui"], ["Erreurs micro", "0"], ["Âge", "25-34"], ["Testeur", "Alix"], ["Session", "session-"]]) {
      expect(detail.getByText(name, { selector: "dt" }).nextSibling?.textContent).toBe(value);
    }
    fireEvent.click(detail.getByRole("button", { name: /^Bugs de la session/ }));
    expect(detail.getByText(/Répliques lentes \(1\)/)).toBeTruthy();
    expect(detail.getByRole("link", { name: "Pipeline des répliques" }).getAttribute("href")).toContain(`?session=${LISTED.id}`);
    fireEvent.click(detail.getByRole("button", { name: "Copier pour diagnostic" }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Texte de diagnostic copié"));
    expect(writeText.mock.calls[0][0]).toContain("PANNE");
    click("Toutes les réponses");
    await waitFor(() => expect(document.activeElement?.textContent).toBe("Alix Test"));
    click("Ouvrir le questionnaire de Bo");
    const old = screen.getByTestId("answer-detail").textContent!;
    for (const said of ["7/10", "Immersion histoirenon renseigné", "Retour libre", "Bien", "Suggestions", "Plus long"]) expect(old).toContain(said);
  });

  describe("lecture en français", () => {
    const FOREIGN = session("session-allemande", answers([4, 4, 4, 4, 4, 4]), { tester_label: "Dana", locale: "de" });
    const open = async () => {
      setFakeAnswer("questionnaire-notion-index", { success: true, rows: [notionRow(FOREIGN.id)] });
      page([FOREIGN]);
      fireEvent.click(await screen.findByRole("button", { name: "Ouvrir le questionnaire de Dana" }));
    };

    it("dit le coût et où elle est écrite, puis l'enregistre pour l'équipe", async () => {
      vi.mocked(callLLM).mockResolvedValue(JSON.stringify(Object.fromEntries(Array.from({ length: 40 }, (_, index) => [String(index + 1), `Texte ${index + 1}`]))));
      setFakeAnswer("sync-questionnaire", { success: true });
      await open();
      fireEvent.click(await screen.findByRole("button", { name: /^Lire en français/ }));
      const dialog = await screen.findByRole("alertdialog");
      expect(dialog.textContent).toMatch(/coût estimé.*gardée pour toute l’équipe et écrite dans la ligne Notion/);
      expect(callLLM).not.toHaveBeenCalled();
      await answerDialog("Traduire");
      expect(await screen.findByText("Lu en français")).toBeTruthy();
      expect(screen.getAllByText(/^FR : Texte/).length).toBeGreaterThan(6);
      expect(fakeOtherWrites()).toMatchObject([{ table: "questionnaire_french_readings", op: "upsert", value: { session_id: FOREIGN.id, locale: "de" } }]);
    });

    it("prévient quand les traductions de l'équipe ne sont pas lues, et n'enregistre pas une réponse illisible", async () => {
      vi.mocked(callLLM).mockResolvedValue("illisible");
      failFake("questionnaire_french_readings");
      await open();
      fireEvent.click(await screen.findByRole("button", { name: /^Lire en français/ }));
      expect((await screen.findByRole("alertdialog")).textContent).toContain("peut-être déjà traduits");
      await answerDialog("Traduire");
      await waitFor(() => expect(toast.error).toHaveBeenCalledWith(expect.stringContaining("Rien n’est enregistré")));
      expect(fakeOtherWrites()).toEqual([]);
    });
  });
});

describe("Questionnaires, questions", () => {
  it("enregistre l'objet de l'écran actuel et garde le changement d'un collègue", async () => {
    const base = defaultQuestionnaireQuestionsSettings();
    setFakeRow(QUESTIONS, TEST_ENVIRONMENT, base);
    page();
    await openQuestions();
    const step = card("1. Démarrage et rôle");
    fireEvent.change(step.getByLabelText("Question principale"), { target: { value: "Nouvelle question ?" } });
    fireEvent.change(step.getByLabelText("Questions complémentaires"), { target: { value: "Une ?\n\n Deux ? " } });
    expect(step.getByText(/à retraduire dans Langues/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Réponse courte : nombre de mots"), { target: { value: "12" } });
    fireEvent.change(screen.getByLabelText("Questions sur les vidéos vues"), { target: { value: "3" } });
    expect(card("Vidéos vues").getByRole("status").textContent).toContain("3 questions au plus");
    // Another view and back: the draft is still there.
    click("Réponses");
    click("Questions");
    setFakeRow(QUESTIONS, TEST_ENVIRONMENT, { ...base, questions: { ...base.questions, technical: "Question d'un collègue ?" } });
    await saveFromBar();
    expect(fakeRow(QUESTIONS, TEST_ENVIRONMENT)).toEqual({
      questions: { ...base.questions, start_role: "Nouvelle question ?", technical: "Question d'un collègue ?" },
      complementary: { ...base.complementary, start_role: ["Une ?", "Deux ?"] }, shortAnswerMaxWords: 12, videoQuestions: 3,
    });
  });

  it("demande avant de remettre les questions d'origine, sans toucher aux complémentaires", async () => {
    const base = defaultQuestionnaireQuestionsSettings();
    setFakeRow(QUESTIONS, TEST_ENVIRONMENT, { ...base, questions: { ...base.questions, interface: "Autre ?" }, complementary: { ...base.complementary, interface: ["Gardée ?"] } });
    page();
    await openQuestions();
    const step = card("2. Utilisation et interface");
    click("Questions principales par défaut");
    expect((await screen.findByRole("alertdialog")).textContent).toContain("Utilisation et interface");
    await answerDialog("Annuler");
    expect((step.getByLabelText("Question principale") as HTMLTextAreaElement).value).toBe("Autre ?");
    click("Questions principales par défaut");
    await answerDialog("Remplacer");
    await waitFor(() => expect((step.getByLabelText("Question principale") as HTMLTextAreaElement).value).toBe(base.questions.interface));
    expect((step.getByLabelText("Questions complémentaires") as HTMLTextAreaElement).value).toBe("Gardée ?");
    expect(fakeWrites()).toEqual([]);
    expect(await saveBar()).toBeTruthy();
  });

  it("dit que les réglages ne sont pas lus et n'en montre aucun", async () => {
    failFakeReads(() => true);
    page();
    click("Questions");
    expect(await screen.findByText(/Questions : réglages non lus \(lecture refusée\)\. Rien ne peut être enregistré\./)).toBeTruthy();
    expect(screen.queryByLabelText("Question principale")).toBeNull();
  });
});

describe("Questionnaires, note proposée", () => {
  it("enregistre l'objet de l'écran actuel et garde le changement d'un collègue", async () => {
    setFakeRow(SCORE, TEST_ENVIRONMENT, defaultQuestionnaireScoreSettings());
    page();
    await openScore();
    fireEvent.change(screen.getByLabelText("Modèle qui propose la note"), { target: { value: "modele/un" } });
    fireEvent.change(screen.getByLabelText("Attente maximum par essai"), { target: { value: "3000" } });
    expect(screen.getByText(/attend 6 s/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Consigne pour proposer la note"), { target: { value: "Consigne de test" } });
    setFakeRow(SCORE, TEST_ENVIRONMENT, { ...defaultQuestionnaireScoreSettings(), fallbackModel: "modele/collegue" });
    await saveFromBar();
    expect(fakeRow(SCORE, TEST_ENVIRONMENT)).toEqual({ prompt: "Consigne de test", timeoutMs: 3000, model: "modele/un", fallbackModel: "modele/collegue" });
    click("Consigne par défaut");
    await answerDialog("Remplacer");
    await waitFor(() => expect((screen.getByLabelText("Consigne pour proposer la note") as HTMLTextAreaElement).value).toBe(DEFAULT_QUESTIONNAIRE_SCORE_PROMPT));
  });
});
