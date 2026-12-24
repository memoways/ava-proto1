import { useCallback, useState } from "react";
import { toast } from "sonner";
import { useUnsavedChanges } from "@/components/admin/unsaved/context";
import type { SaveDraft } from "@/components/admin/unsaved/draftOptions";
import { getGameplaySettings, getVideoTriggerSettings, type GameplaySettings, type VideoTriggerSettings } from "@/services/settingsService";
import type { TestMode } from "./testModes";

export interface TestModeSettings { gameplay: GameplaySettings; video: VideoTriggerSettings }
type Source = TestMode["source"];

/** The two settings objects the test modes belong to, as the person knows them. */
const PARTS: Record<Source, string> = { gameplay: "Voix et interruptions", video: "Vidéos" };
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * One draft and one save for the test modes, stored in two settings objects. Each part is saved on its own:
 * the one that fails keeps its draft, and `problem` names it.
 */
export function useTestModeSettings(savers: { gameplay: SaveDraft<GameplaySettings>; video: SaveDraft<VideoTriggerSettings> }) {
  const [value, setValue] = useState<TestModeSettings>(() => ({ gameplay: getGameplaySettings(), video: getVideoTriggerSettings() }));
  const [saved, setSaved] = useState(value);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const receive = useCallback((next: TestModeSettings) => {
    setValue(next);
    setSaved(next);
    setProblem(null);
  }, []);

  const savePart = async <S extends Source>(source: S, saver: SaveDraft<TestModeSettings[S]>) => {
    if (same(value[source], saved[source])) return null;
    try {
      const kept = await saver(value[source], saved[source]);
      setValue((current) => ({ ...current, [source]: kept }));
      setSaved((current) => ({ ...current, [source]: kept }));
      return { part: PARTS[source], error: null };
    } catch (error) {
      return { part: PARTS[source], error: error instanceof Error ? error.message : String(error) };
    }
  };

  const save = async () => {
    setSaving(true);
    setProblem(null);
    const results = await Promise.all([savePart("gameplay", savers.gameplay), savePart("video", savers.video)]);
    setSaving(false);
    const done = results.flatMap((result) => (result && result.error === null ? [result.part] : []));
    const failed = results.flatMap((result) => (result && result.error !== null ? [`« ${result.part} » n’est pas enregistré : ${result.error}`] : []));
    if (failed.length === 0) {
      toast.success("Modes de test enregistrés");
      return true;
    }
    const message = `${failed.join(" ")}${done.length ? ` « ${done.join(" », « ")} » est bien enregistré.` : ""}`;
    setProblem(message);
    toast.error(message);
    return false;
  };

  useUnsavedChanges({ dirty: !same(value, saved), label: "Modes de test", saving, save });

  return { value, saved, setValue, receive, saving, save, problem };
}
