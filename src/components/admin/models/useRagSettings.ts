import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { useUnsavedChanges } from "@/components/admin/unsaved/context";
import type { Confirm, SaveDraft } from "@/components/admin/unsaved/draftOptions";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";
import {
  activateExistingRagProfile, buildAndActivateRagProfile, loadRagIndexDashboardData, RAG_EMBEDDING_PROFILES,
  type RagEmbeddingProfileId, type RagIndexDashboardData, type RagMetricsPeriod,
} from "@/services/ragIndexService";
import { getGameplaySettings, loadGameplaySettingsFromDB, saveGameplaySettingsToDB, type GameplaySettings } from "@/services/settingsService";
import { memoryBudget } from "./ragText";

interface Options {
  initialDashboard?: RagIndexDashboardData;
  initialGameplay?: GameplaySettings;
  previewMode?: boolean;
  saveChanged?: SaveDraft<GameplaySettings>;
  confirm?: Confirm;
}

const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** Index and search of the memories, shared by the two admins. */
export function useRagSettings({ initialDashboard, initialGameplay, previewMode = false, saveChanged, confirm }: Options = {}) {
  const initialSettings = initialGameplay ?? getGameplaySettings();
  const [gameplay, setGameplay] = useState<GameplaySettings>(initialSettings);
  const [saved, setSaved] = useState<GameplaySettings>(initialSettings);
  const [loading, setLoading] = useState(!previewMode);
  const [dashboard, setDashboard] = useState<RagIndexDashboardData | null>(initialDashboard ?? null);
  const [dashboardError, setDashboardError] = useState("");
  const [targetProfile, setTargetProfile] = useState<RagEmbeddingProfileId>("voyage-4-realtime");
  const [metricsPeriod, setMetricsPeriod] = useState<RagMetricsPeriod>("30d");
  const [saving, setSaving] = useState(false);
  const [loadingDashboard, setLoadingDashboard] = useState(!previewMode);
  const [buildingProfile, setBuildingProfile] = useState(false);
  const [activatingProfile, setActivatingProfile] = useState(false);
  /** A build or an activation without a clear answer: stays on the new page until the next reading. */
  const [indexOutcome, setIndexOutcome] = useState("");
  const asked = useRef(0);
  const ownPage = Boolean(saveChanged);

  const refreshDashboard = useCallback(async (): Promise<RagIndexDashboardData | null> => {
    if (previewMode) return null;
    const mine = ++asked.current;
    setLoadingDashboard(true);
    try {
      const data = await loadRagIndexDashboardData(metricsPeriod);
      if (mine !== asked.current) return data;
      setDashboard(data);
      setDashboardError("");
      if (data.state?.active_profile) setTargetProfile(data.state.active_profile);
      return data;
    } catch (error) {
      if (mine !== asked.current) return null;
      setDashboardError(message(error));
      toast.error(`État de l’index indisponible : ${message(error)}`);
      return null;
    } finally {
      if (mine === asked.current) setLoadingDashboard(false);
    }
  }, [metricsPeriod, previewMode]);

  const loadGameplay = useCallback(() => {
    void loadGameplaySettingsFromDB().then((settings) => {
      setGameplay(settings);
      setSaved(settings);
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    if (previewMode) return;
    // The current admin reads the settings again with each period, which erases a draft: the new page does not.
    if (!ownPage) loadGameplay();
    void refreshDashboard();
  }, [previewMode, ownPage, loadGameplay, refreshDashboard]);
  useEffect(() => { if (ownPage) loadGameplay(); }, [ownPage, loadGameplay]);

  const hasChanges = JSON.stringify(gameplay) !== JSON.stringify(saved);
  const activeProfile = dashboard?.state
    ? RAG_EMBEDDING_PROFILES[dashboard.state.active_profile]
    : RAG_EMBEDDING_PROFILES["voyage-3-legacy"];
  const selectedProfile = RAG_EMBEDDING_PROFILES[targetProfile];
  const budget = useMemo(() => memoryBudget(gameplay.MAX_PROMPT_VARIANT), [gameplay.MAX_PROMPT_VARIANT]);

  function update(patch: Partial<GameplaySettings>) {
    setGameplay((current) => ({ ...current, ...patch }));
  }

  async function handleSave() {
    setSaving(true);
    try {
      if (saveChanged) {
        const kept = hasChanges ? await saveChanged(gameplay, saved) : saved;
        setGameplay(kept);
        setSaved(kept);
      } else {
        if (!previewMode) await saveGameplaySettingsToDB(gameplay);
        setSaved({ ...gameplay });
      }
      toast.success("Réglages de récupération enregistrés ✓");
    } catch (error) {
      return toastSaveError(error);
    } finally {
      setSaving(false);
    }
  }

  const cancel = () => setGameplay({ ...saved });
  useUnsavedChanges({ dirty: hasChanges, label: "Réglages de récupération RAG", saving, save: handleSave, ...(ownPage ? { discard: cancel } : {}) });

  // A build lasts minutes: the period may have changed since, and the reading must be the one now on screen.
  const latestRefresh = useRef(refreshDashboard);
  latestRefresh.current = refreshDashboard;
  const refreshAfterAction = () => (ownPage ? latestRefresh.current() : refreshDashboard());

  /** The connection may drop while the server goes on, up to activating the index for production. */
  async function sayUnclearResult(what: "Construction" | "Activation", profileId: RagEmbeddingProfileId, error: unknown) {
    const now = await refreshAfterAction();
    const active = now?.state && !now.migrationMissing ? now.state.active_profile : null;
    const text = !active
      ? `Résultat inconnu : ${message(error)}. L’état de l’index n’a pas pu être relu : le relire avant de recommencer.`
      : active === profileId
        ? `${what} : la réponse a manqué (${message(error)}), mais « ${RAG_EMBEDDING_PROFILES[active].label} » est bien l’index utilisé maintenant.`
        : `${what} sans confirmation : ${message(error)}. Index utilisé maintenant : « ${RAG_EMBEDDING_PROFILES[active].label} ». Le serveur continue peut-être : relire l’état avant de recommencer.`;
    setIndexOutcome(text);
    toast.error(text);
  }

  /** For the question: what the index is now, not when the page was opened. */
  async function readIndexNow(): Promise<{ counts: RagIndexDashboardData["profileCounts"]; active: string } | null> {
    const now = await loadRagIndexDashboardData(metricsPeriod).catch(() => null);
    if (now && !now.migrationMissing) {
      return { counts: now.profileCounts, active: now.state ? `Index utilisé maintenant : « ${RAG_EMBEDDING_PROFILES[now.state.active_profile].label} ».` : "Aucun index n’est déclaré actif." };
    }
    toast.error("État de l’index non relu : rien n’est lancé. Réessayez.");
    return null;
  }

  async function askToBuild(profileId: RagEmbeddingProfileId): Promise<boolean> {
    const { label, provider } = RAG_EMBEDDING_PROFILES[profileId];
    if (confirm) {
      const now = await readIndexNow();
      return now !== null && confirm({
        title: `Construire puis activer « ${label} » pour tout le monde ?`,
        text: `L’index est commun à tous les environnements, production comprise : le public change d’index dès que la construction réussit. ${now.active} Il reste utilisé jusqu’à la réussite complète, puis il est gardé pour un retour arrière. La construction relit toutes les fiches Notion et recalcule leurs textes chez ${provider === "voyage" ? "Voyage" : "OpenAI"}, un service payant.`,
        action: "Construire et activer",
      });
    }
    return window.confirm(
      `Construire puis activer « ${label} » dans Lovable Cloud ?\n\n` +
      "L’index actuellement actif restera utilisé jusqu’à la réussite complète du rebuild.",
    );
  }

  async function handleBuildProfile(profileId: RagEmbeddingProfileId = targetProfile) {
    const { label } = RAG_EMBEDDING_PROFILES[profileId];
    if (!(await askToBuild(profileId))) return;
    setIndexOutcome("");
    setBuildingProfile(true);
    try {
      const result = await buildAndActivateRagProfile(profileId);
      toast.success(`${label} activé · ${result.profile_embeddings_in_db} chunks`);
      await refreshAfterAction();
    } catch (error) {
      if (ownPage) await sayUnclearResult("Construction", profileId, error);
      else toast.error(`Rebuild non activé : ${message(error)}`);
    } finally {
      setBuildingProfile(false);
    }
  }

  async function askToActivate(profileId: RagEmbeddingProfileId): Promise<boolean> {
    const { label } = RAG_EMBEDDING_PROFILES[profileId];
    if (confirm) {
      const now = await readIndexNow();
      if (!now) return false;
      const count = now.counts[profileId];
      return confirm({
        title: `Activer tout de suite « ${label} » pour tout le monde ?`,
        text: `L’index est commun à tous les environnements, production comprise : le public change d’index tout de suite. ${now.active} Il est gardé pour un retour arrière. « ${label} » ${count === undefined ? "n’a pas pu être recompté" : `contient ${count.toLocaleString("fr-CH")} textes`}.`,
        action: "Activer pour tous",
      });
    }
    const existingChunks = dashboard?.profileCounts[profileId] || 0;
    return window.confirm(
      `Activer immédiatement « ${label} » avec ses ${existingChunks} chunks existants ?\n\n` +
      "Le profil actif actuel deviendra le profil de rollback.",
    );
  }

  async function handleActivateExistingProfile(profileId: RagEmbeddingProfileId = targetProfile) {
    const { label } = RAG_EMBEDDING_PROFILES[profileId];
    if (!(await askToActivate(profileId))) return;
    setIndexOutcome("");
    setActivatingProfile(true);
    try {
      await activateExistingRagProfile(profileId);
      toast.success(`${label} activé sans rebuild`);
      await refreshAfterAction();
    } catch (error) {
      if (ownPage) await sayUnclearResult("Activation", profileId, error);
      else toast.error(`Activation impossible : ${message(error)}`);
    } finally {
      setActivatingProfile(false);
    }
  }

  return {
    gameplay, setGameplay, saved, loading, update, hasChanges, saving, handleSave, cancel, ...budget,
    dashboard, dashboardError, loadingDashboard, refreshDashboard, metricsPeriod, setMetricsPeriod, indexOutcome, setIndexOutcome,
    activeProfile, selectedProfile, targetProfile, setTargetProfile, buildingProfile, activatingProfile, handleBuildProfile, handleActivateExistingProfile,
  };
}
