import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useUnsavedChanges } from "@/components/admin/unsaved/context";
import type { SaveDraft } from "@/components/admin/unsaved/draftOptions";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";
import { useAdminEnvironment } from "@/contexts/AdminEnvironmentContext";
import { CONVERSATIONAL_DIMENSIONS } from "@/services/conversationalQuestionnaire";
import {
  defaultQuestionnaireQuestionsSettings, loadQuestionnaireQuestionsSettingsFromDB, loadQuestionnaireScoreSettingsFromDB,
  mergeQuestionnaireQuestionsSettings, saveQuestionnaireQuestionsSettingsToDB, saveQuestionnaireScoreSettingsToDB,
  type QuestionnaireQuestionsSettings, type QuestionnaireScoreSettings,
} from "@/services/settingsService";
import type { ConversationalDimensionKey } from "@/types";

/** Text as typed: complementary questions one per line, normalised only on save. */
export interface QuestionsText {
  questions: Record<ConversationalDimensionKey, string>;
  complementary: Record<ConversationalDimensionKey, string>;
  words: string;
  videoQuestions: number;
}

function toDraft(settings: QuestionnaireQuestionsSettings): QuestionsText {
  return {
    questions: { ...settings.questions },
    complementary: Object.fromEntries(
      CONVERSATIONAL_DIMENSIONS.map((key) => [key, settings.complementary[key].join("\n")]),
    ) as QuestionsText["complementary"],
    words: String(settings.shortAnswerMaxWords),
    videoQuestions: settings.videoQuestions,
  };
}

function fromDraft(draft: QuestionsText): QuestionnaireQuestionsSettings {
  const words = draft.words.trim() === "" ? undefined : Number(draft.words);
  return mergeQuestionnaireQuestionsSettings(defaultQuestionnaireQuestionsSettings(), {
    questions: draft.questions,
    complementary: Object.fromEntries(
      CONVERSATIONAL_DIMENSIONS.map((key) => [key, draft.complementary[key].split("\n")]),
    ) as QuestionnaireQuestionsSettings["complementary"],
    shortAnswerMaxWords: words,
    videoQuestions: draft.videoQuestions,
  });
}

interface Source<T> {
  /** Name in the bar of unsaved changes. */
  label: string;
  done: string;
  load: () => Promise<T>;
  /** Returns the draft once saved. */
  save: (draft: T) => Promise<T>;
}

interface Options<T> {
  saveChanged?: SaveDraft<T>;
  /** Throws when the database cannot be read: the loaders of the settings never do, they fall back on this browser. */
  check?: () => Promise<unknown>;
}

const QUESTIONS = { label: "Questions du questionnaire", done: "Questions enregistrées ✓" };
const QUESTIONS_TEXT: Source<QuestionsText> = {
  ...QUESTIONS,
  load: async () => toDraft(await loadQuestionnaireQuestionsSettingsFromDB()),
  save: async (draft) => {
    const settings = fromDraft(draft);
    await saveQuestionnaireQuestionsSettingsToDB(settings);
    return toDraft(settings);
  },
};
const QUESTIONS_VALUE: Source<QuestionnaireQuestionsSettings> = {
  ...QUESTIONS,
  load: loadQuestionnaireQuestionsSettingsFromDB,
  save: async (value) => { await saveQuestionnaireQuestionsSettingsToDB(value); return loadQuestionnaireQuestionsSettingsFromDB(); },
};
const SCORE: Source<QuestionnaireScoreSettings> = {
  label: "Note proposée du questionnaire",
  done: "Note proposée enregistrée ✓",
  load: loadQuestionnaireScoreSettingsFromDB,
  save: async (value) => { await saveQuestionnaireScoreSettingsToDB(value); return loadQuestionnaireScoreSettingsFromDB(); },
};

function useSettingDraft<T>(source: Source<T>, { saveChanged, check }: Options<T> = {}) {
  const { environmentId } = useAdminEnvironment();
  const [draft, setDraft] = useState<T | null>(null);
  const [saved, setSaved] = useState<T | null>(null);
  const [saving, setSaving] = useState(false);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const turn = useRef(0);

  const reload = useCallback(async () => {
    const mine = ++turn.current;
    setReading(true);
    try {
      await check?.();
      const settings = await source.load();
      if (mine !== turn.current) return;
      setDraft(settings);
      setSaved(settings);
      setError(null);
    } catch (cause) {
      if (mine === turn.current) setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      if (mine === turn.current) setReading(false);
    }
  }, [source, check]);

  useEffect(() => {
    setDraft(null);
    void reload();
    return () => { turn.current += 1; };
  }, [environmentId, reload]);

  const dirty = !!draft && JSON.stringify(draft) !== JSON.stringify(saved);

  async function save() {
    if (!draft || !saved) return false;
    setSaving(true);
    try {
      const confirmed = saveChanged ? await saveChanged(draft, saved) : await source.save(draft);
      setDraft(confirmed);
      setSaved(confirmed);
      toast.success(source.done);
      return true;
    } catch (err) {
      return toastSaveError(err);
    } finally {
      setSaving(false);
    }
  }

  useUnsavedChanges({ dirty, label: source.label, saving, save });

  return { environmentId, draft, saved, setDraft, dirty, saving, save, reading, error, reload };
}

/** The questions as the current admin types them. */
export const useQuestionsText = () => useSettingDraft(QUESTIONS_TEXT);
/** The questions as they are stored, for the new admin. */
export const useQuestionsSettings = (options: Options<QuestionnaireQuestionsSettings>) => useSettingDraft(QUESTIONS_VALUE, options);
/** The proposed note, shared by the two admins. */
export const useScoreSettings = (options?: Options<QuestionnaireScoreSettings>) => useSettingDraft(SCORE, options);
