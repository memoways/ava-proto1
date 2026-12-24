import { useEffect, useMemo, useRef, useState } from "react";
import { useAuditionBench, type AuditionBench } from "@/components/admin/trials/useAuditionBench";
import { useIntentTrial } from "@/components/admin/trials/useIntentTrial";
import { ChangesInBar } from "@/components/adminV2/ChangesInBar";
import { Segments } from "@/components/adminV2/Segments";
import { useFieldNames, useSettingForm } from "@/components/adminV2/settingForm";
import { useConfirm } from "@/components/adminV2/useConfirm";
import { useHoldPage } from "@/components/adminV2/useHoldPage";
import { useAdminEnvironment } from "@/contexts/AdminEnvironmentContext";
import type { SaveDraft } from "@/components/admin/unsaved/draftOptions";
import type { EnvironmentId } from "@/services/environmentContext";
import { saveSpeechPerformanceSettings, type SpeechPerformanceSettings } from "@/services/tts/speechPerformanceSettings";
import { AuditionView } from "./AuditionView";
import { completed, withCharacters } from "./gameRendering";
import { GameRenderingView } from "./GameRenderingView";
import { IntentTrialView } from "./IntentTrialView";
import { plain } from "./voiceTrialText";

type View = "emotion" | "versions" | "jeu";
const VIEWS: ReadonlyArray<{ value: View; label: string }> = [
  { value: "emotion", label: "Une émotion, plusieurs voix" },
  { value: "versions", label: "Deux versions d’une réplique" },
  { value: "jeu", label: "Rendu dans le jeu" },
];

/** « Essais voix & mémoire › Voix »: two listening benches, and the rendering the game uses. */
export default function VoiceTrialsPage() {
  const { environmentId } = useAdminEnvironment();
  return (
    <div className="adm2-stack adm2-trials" data-testid="voice-trials-page">
      {environmentId === "prod"
        ? <p className="adm2-notice adm2-notice-plain">Réservé aux bacs à sable. Choisissez-en un en haut de la page.</p>
        : <VoiceTrials key={environmentId} environment={environmentId} />}
    </div>
  );
}

function VoiceTrials({ environment }: { environment: EnvironmentId }) {
  const [view, setView] = useState<View>("emotion");
  const [problem, setProblem] = useState<string | null>(null);
  const [rereading, setRereading] = useState(false);
  const [editing, setEditing] = useState(false);
  const { confirm, dialog } = useConfirm();
  const names = useFieldNames();
  useHoldPage(rereading);

  // The save of the current admin itself: it refuses as soon as the saved version is not the one read at the opening.
  const saveChanged: SaveDraft<SpeechPerformanceSettings> = async (next, saved) => {
    setProblem(null);
    try {
      const confirmed = await saveSpeechPerformanceSettings(next, saved, environment);
      setEditing(false);
      return confirmed;
    } catch (error) {
      const reason = plain(error instanceof Error ? error.message : String((error as { message?: string } | null)?.message ?? error));
      setProblem(/^Mapping modifié/.test(reason)
        ? "Quelqu’un a changé ce rendu depuis que vous l’avez ouvert. Rien n’a été enregistré : relisez-le avant de recommencer."
        : `Enregistrement non confirmé : ${reason}. Relisez le rendu enregistré.`);
      throw error;
    }
  };
  // Both benches write in one document. Trials are only ever added, so that bench can always start from the newest one.
  const other = useRef<AuditionBench>();
  const trial = useIntentTrial({ onDocument: (document, before) => other.current?.adoptDocument(document, before) });
  const bench = useAuditionBench({ onDocument: trial.setDocument, newPairApart: true, saveChanged });
  useEffect(() => { other.current = bench; });

  const { mappingDraft, setMappingDraft, saved, characters } = bench;
  const value = useMemo(() => withCharacters(mappingDraft), [mappingDraft]);
  const start = useMemo(() => withCharacters(saved), [saved]);
  const form = useSettingForm({ value, saved: start, names, setValue: (update) => setMappingDraft((current) => completed(update(withCharacters(current)), saved, characters)) });

  const show = (next: View) => { trial.stop(); bench.stop(); setEditing(bench.mappingDirty); setView(next); };
  const reload = async () => {
    if (bench.mappingDirty && !await confirm({ title: "Relire le rendu enregistré ?", text: "Vos changements non enregistrés du rendu seront remplacés.", action: "Relire" })) return;
    setRereading(true);
    const failure = await bench.reloadMapping();
    setProblem(failure === null ? null : `Relecture impossible : ${plain(failure)}. Votre brouillon est gardé.`);
    if (failure === null) setEditing(false);
    setRereading(false);
  };
  return (
    <>
      <div className="adm2-with-tip">
        <Segments label="Ce que vous voulez faire" options={VIEWS} value={view} onChange={show} />
        {view === "jeu" ? <span className="adm2-tag adm2-tag-watch">Change le jeu de ce bac à sable</span> : <span className="adm2-tag adm2-tag-ok">Ne change rien au jeu</span>}
      </div>
      {view === "emotion" ? <IntentTrialView trial={trial} confirm={confirm} /> : null}
      {view === "versions" ? <AuditionView bench={bench} confirm={confirm} /> : null}
      {view === "jeu" ? <GameRenderingView bench={bench} form={form} problem={problem ?? (bench.ready ? null : bench.error || null)} editing={editing} onEdit={() => setEditing(true)} onReload={() => void reload()} /> : null}
      <ChangesInBar form={form} disabled={!bench.mappingDirty} />
      {dialog}
    </>
  );
}
