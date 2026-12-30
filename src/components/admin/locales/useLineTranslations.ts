import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useUnsavedChanges } from "@/components/admin/unsaved/context";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";
import { supabase } from "@/integrations/supabase/client";
import { hasScriptedLines, scriptedCharacterSources } from "@/services/characterConversationContinuity";
import { PREPARED_CHARACTERS, type PreparedCharacter, type SettingCharacter } from "@/services/characterSettings";
import { displayNameForCharacter } from "@/services/characterRegistry";
import { getCharacterRuntimeReadiness, listCharacterRuntimeProfiles } from "@/services/experienceOrchestration";
import {
  CHARACTER_LINE_SCOPE, QUESTIONNAIRE_LINE_ENTITY, QUESTIONNAIRE_LINE_SCOPE, TRANSLATION_STATUS_LABELS, VIDEO_TEXT_SCOPE,
  characterLineField, characterLineRow, loadTranslationRowsForAdmin, questionnaireLineField, questionnaireLineRow, questionnaireLineSources,
  saveTranslationDrafts, setTranslationStatuses, videoTextEntity, videoTextField, videoTextRow, videoTextSources,
  type TranslatableLocale, type TranslationOrigin, type TranslationRow, type VideoTextField,
} from "@/services/locale";
import { estimateLineDrafts, generateLineDrafts, generateQuestionnaireDrafts, generateVideoTextDrafts } from "@/services/locale/translationDrafts";
import { getQuestionnaireQuestionsSettings, loadQuestionnaireQuestionsSettingsFromDB } from "@/services/settingsService";
import { listVideoTriggers, type VideoTriggerRow } from "@/services/videoTriggerService";

export const LINE_CHARACTERS = [{ key: "max", name: "Max" }, { key: "emma", name: "Emma" }] as const;
export type LineCharacter = (typeof LINE_CHARACTERS)[number]["key"];

/** A French sentence and where its translation is stored. */
interface LineSource { group: string; entity: string; stored: string; french: string }
export type TranslatedLine<S extends LineSource = LineSource> = S & { key: string; row: TranslationRow | null };

/** What the new admin adds; without it, the behaviour of the current screens. */
export interface LineOptions {
  locale: TranslatableLocale;
  /** Reads the database again when it changes; what is being typed is kept. */
  refresh?: number;
  /** Keeps what is typed for one character or video while another one is shown. */
  keepDrafts?: boolean;
  label?: string;
}

interface Definition<S extends LineSource> extends LineOptions {
  scope: string;
  /** `null` while the French sentences are being read. */
  sources: readonly S[] | null;
  /** The character or the video shown. */
  group: string | null;
  write: (source: S, value: string, origin: TranslationOrigin) => TranslationRow;
  draft: (french: string[]) => Promise<Map<string, string>>;
  label: string;
  /** « réplique(s) enregistrée(s) » */
  savedWords: string;
  /** « Réplique » */
  oneWord: string;
}

/** The three lists of spoken or read sentences: same statuses, same table, same actions. */
function useLineTranslations<S extends LineSource>({ locale, refresh, keepDrafts = false, scope, sources, group, write, draft, label, savedWords, oneWord }: Definition<S>) {
  const [rows, setRows] = useState<TranslationRow[]>([]);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState(false);

  const reload = useCallback(async () => {
    try {
      setRows(await loadTranslationRowsForAdmin(scope as never));
      setLoadError(false);
    } catch {
      setLoadError(true);
    }
  }, [scope]);

  useEffect(() => { void reload(); }, [reload, refresh]);
  useEffect(() => { if (!keepDrafts) setEdits({}); }, [locale, group, keepDrafts]);

  const allLines = useMemo<TranslatedLine<S>[]>(() => (sources ?? []).map((source) => ({
    ...source,
    key: `${source.entity}:${source.stored}`,
    row: rows.find((row) => row.locale === locale && row.entity_id === source.entity && row.field === source.stored) ?? null,
  })), [sources, rows, locale]);
  const lines = useMemo(() => allLines.filter((line) => line.group === group), [allLines, group]);
  const missing = useMemo(() => lines.filter((line) => !line.row), [lines]);
  const estimate = useMemo(() => estimateLineDrafts(missing.map((line) => line.french)), [missing]);
  const pending = allLines.filter((line) => {
    const value = edits[line.key];
    return value !== undefined && value.trim() !== "" && value.trim() !== (line.row?.value ?? "");
  });

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
    } catch (error) {
      toastSaveError(error);
    } finally {
      // The list always shows what the database holds, after a failure too.
      await reload();
      setBusy(false);
    }
  };

  const writeEdits = async () => {
    await saveTranslationDrafts(pending.map((line) => write(line, edits[line.key], "human")));
    setEdits({});
    toast.success(`${pending.length} ${savedWords} en brouillon`);
  };

  useUnsavedChanges({
    dirty: pending.length > 0,
    label,
    saving: busy,
    save: async () => { try { await writeEdits(); await reload(); return true; } catch (error) { return toastSaveError(error); } },
  });

  const generate = () => run(async () => {
    const drafts = await draft(missing.map((line) => line.french));
    const written = missing.flatMap((line) => {
      const value = drafts.get(line.french);
      return value ? [write(line, value, "llm")] : [];
    });
    await saveTranslationDrafts(written);
    toast.success(`${written.length} brouillon(s) IA enregistré(s)`);
  });

  const changeStatus = (row: TranslationRow, status: "reviewed" | "validated") => run(async () => {
    const { data } = await supabase.auth.getUser();
    const result = await setTranslationStatuses([row], status, data.user?.id ?? null);
    if (result.failed.length) toast.error(result.failed[0].reason);
    else toast.success(`${oneWord} : ${TRANSLATION_STATUS_LABELS[status].toLowerCase()}`);
  });

  return {
    ready: sources !== null, lines, allLines, missing, estimate, pending, busy, loadError,
    /** Text of a line as shown in its field. */
    textOf: (line: TranslatedLine<S>) => edits[line.key] ?? line.row?.value ?? "",
    isEdited: (line: TranslatedLine<S>) => edits[line.key] !== undefined && edits[line.key].trim() !== (line.row?.value ?? ""),
    setText: (line: TranslatedLine<S>, text: string) => setEdits((current) => ({ ...current, [line.key]: text })),
    saveEdits: () => run(writeEdits),
    generate, changeStatus,
  };
}

const ownOpeningLines = async (): Promise<Record<PreparedCharacter, string | null>> => {
  const profiles = await listCharacterRuntimeProfiles();
  return Object.fromEntries(PREPARED_CHARACTERS.map((key) => [key, profiles.find((profile) => profile.character_key === key)?.opening_line?.trim() || null])) as Record<PreparedCharacter, string | null>;
};

/**
 * Lines a character says without any model call (lot M4). `everyone` (new admin): Ava and Léo too, with their
 * lines when written (`hasScriptedLines`), else only their own opening line.
 */
export function useCharacterLines({ label = "Répliques des personnages", everyone = false, ...options }: LineOptions & { everyone?: boolean }) {
  const [character, setCharacter] = useState<SettingCharacter>("max");
  /** `null`: read, and refused. */
  const [prepared, setPrepared] = useState<Record<PreparedCharacter, string | null> | null | undefined>();
  const [openingLines, setOpeningLines] = useState<Record<LineCharacter, string | null> | null>(null);

  useEffect(() => {
    let active = true;
    void Promise.all(LINE_CHARACTERS.map(({ key }) => getCharacterRuntimeReadiness(key).catch(() => null)))
      .then(([max, emma]) => { if (active) setOpeningLines({ max: max?.openingLine ?? null, emma: emma?.openingLine ?? null }); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!everyone) return;
    let active = true;
    void ownOpeningLines().catch(() => null).then((lines) => { if (active) setPrepared(lines); });
    return () => { active = false; };
  }, [everyone]);

  const sources = useMemo(() => {
    if (!openingLines || (everyone && prepared === undefined)) return null;
    const source = (key: SettingCharacter, french: string) => ({ group: key as string, entity: key as string, stored: characterLineField(french), french, character: key });
    return [
      ...LINE_CHARACTERS.flatMap(({ key }) => scriptedCharacterSources(key, openingLines[key]).map((french) => source(key, french))),
      // A prepared character with written lines lists them all; else only its own opening line.
      ...PREPARED_CHARACTERS.flatMap((key) => (hasScriptedLines(key)
        ? scriptedCharacterSources(key, prepared?.[key] ?? null)
        : prepared?.[key] ? [prepared[key]] : []).map((french) => source(key, french))),
    ];
  }, [openingLines, prepared, everyone]);

  const state = useLineTranslations({
    ...options, label, scope: CHARACTER_LINE_SCOPE, sources, group: character,
    write: (line, value, origin) => characterLineRow({ character: line.character, french: line.french, locale: options.locale, value, origin }),
    draft: (french) => generateLineDrafts(french, displayNameForCharacter(character), options.locale),
    savedWords: "réplique(s) enregistrée(s)", oneWord: "Réplique",
  });
  const unread = prepared === null && PREPARED_CHARACTERS.some((key) => key === character);
  return { character, setCharacter, ...state, loadError: state.loadError || unread };
}

const QUESTIONS = "questions";

/** Questions of the spoken questionnaire (lot M8). */
export function useQuestionnaireLines({ label = "Questions du questionnaire traduites", ...options }: LineOptions) {
  const [sources, setSources] = useState<LineSource[] | null>(null);

  useEffect(() => {
    let active = true;
    void loadQuestionnaireQuestionsSettingsFromDB()
      .catch(() => getQuestionnaireQuestionsSettings())
      .then((settings) => {
        if (active) setSources(questionnaireLineSources(settings).map((french) => ({ group: QUESTIONS, entity: QUESTIONNAIRE_LINE_ENTITY, stored: questionnaireLineField(french), french })));
      });
    return () => { active = false; };
  }, []);

  return useLineTranslations({
    ...options, label, scope: QUESTIONNAIRE_LINE_SCOPE, sources, group: QUESTIONS,
    write: ({ french }, value, origin) => questionnaireLineRow({ french, locale: options.locale, value, origin }),
    draft: (french) => generateQuestionnaireDrafts(french, options.locale),
    savedWords: "question(s) enregistrée(s)", oneWord: "Question",
  });
}

interface VideoSource extends LineSource { video: VideoTriggerRow; field: VideoTextField }

/** Texts of the videos as the selectors read them (lot M6). */
export function useVideoTexts({ label = "Textes des vidéos traduits", ...options }: LineOptions) {
  const [videos, setVideos] = useState<VideoTriggerRow[] | null>(null);
  const [videosError, setVideosError] = useState(false);
  const [videoId, setVideoId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void listVideoTriggers()
      .then((list) => { if (active) setVideos(list); })
      .catch(() => { if (active) { setVideos([]); setVideosError(true); } });
    return () => { active = false; };
  }, []);

  const sources = useMemo<VideoSource[] | null>(() => videos && videos.flatMap((video) => videoTextSources(video).map(({ field, french }) => ({
    group: video.id, entity: videoTextEntity(video), stored: videoTextField(field, french), french, video, field,
  }))), [videos]);
  const selected = videos?.find((video) => video.id === videoId) ?? videos?.[0] ?? null;

  const state = useLineTranslations({
    ...options, label, scope: VIDEO_TEXT_SCOPE, sources, group: selected?.id ?? null,
    write: (line, value, origin) => videoTextRow({ video: line.video, field: line.field, french: line.french, locale: options.locale, value, origin }),
    draft: (french) => generateVideoTextDrafts(french, options.locale),
    savedWords: "texte(s) de vidéo enregistré(s)", oneWord: "Texte",
  });
  const { allLines } = state;
  const missingByVideo = useMemo(() => {
    const counts = new Map<string, number>();
    for (const line of allLines) if (!line.row) counts.set(line.group, (counts.get(line.group) ?? 0) + 1);
    return counts;
  }, [allLines]);
  return { ...state, loadError: state.loadError || videosError, videos, selected, setVideoId, missingByVideo };
}
