import { useState, useEffect, useMemo, useRef } from "react";
import { useTheme } from "next-themes";
import { supabase } from "@/integrations/supabase/client";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { clearSystemPromptCache } from "@/agents/maxAgent";
import { hydrateAllSettings } from "@/services/settingsService";
import LLMConfigTab from "@/components/LLMConfigTab";
import RAGConfigTab from "@/components/RAGConfigTab";
import SpeechIntentWorkshop from '@/components/SpeechIntentWorkshop';
import TTSConfigTab from "@/components/TTSConfigTab";
import STTConfigTab from "@/components/STTConfigTab";
import GameMasterConfigTab from "@/components/GameMasterConfigTab";
import GameMasterSettingsTab from "@/components/GameMasterSettingsTab";
import CharacterRuntimeSettingsTab from "@/components/CharacterRuntimeSettingsTab";
import { CharacterIdentifiersPanel } from "@/components/admin/CharacterIdentifiersPanel";
import CharacterEditorTab from "@/components/CharacterEditorTab";
import VideoTriggersEditor from "@/components/VideoTriggersEditor";
import VideoDecisionsTab from "@/components/VideoDecisionsTab";
import RAGLabTab from "@/components/RAGLabTab";
import EvalJudgeTab from "@/components/admin/EvalJudgeTab";
import PipelineTraceTab from "@/components/PipelineTraceTab";
import AntiHallucinationValidatorTab from "@/components/AntiHallucinationValidatorTab";
import HallucinationMetricsTab from "@/components/HallucinationMetricsTab";
import LatencyBlockingTab from "@/components/LatencyBlockingTab";
import LatencyTelemetryTab from "@/components/LatencyTelemetryTab";
import SessionsTab from "@/components/admin/SessionsTab";
import QuestionnairesTab from "@/components/admin/QuestionnairesTab";
import LLMUsageTab from "@/components/admin/LLMUsageTab";
import VoiceUsageTab from "@/components/admin/VoiceUsageTab";
import StreamingAvatarUsageTab from "@/components/admin/StreamingAvatarUsageTab";
import VideosListTab from "@/components/admin/VideosListTab";
import VideoImportTab from "@/components/admin/VideoImportTab";
import StreamingAvatarConfigTab from "@/components/StreamingAvatarConfigTab";
import AlertsTab from "@/components/admin/AlertsTab";
import SandboxGuideTab from "@/components/admin/SandboxGuideTab";
import TestInvitationsTab from "@/components/admin/TestInvitationsTab";
import ExperienceArchitectureTab from "@/components/ExperienceArchitectureTab";
import DevicesTab from "@/components/admin/DevicesTab";
import FestivalTab from "@/components/admin/FestivalTab";
import ConcurrencyLimitsPanel from "@/components/admin/ConcurrencyLimitsPanel";
import IncidentAlertsPanel from "@/components/admin/IncidentAlertsPanel";
import LocalesTab from "@/components/admin/LocalesTab";
import EnvironmentComparisonTab from "@/components/admin/EnvironmentComparisonTab";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ExternalLink, Moon, ShieldCheck, Sun, UserPlus } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useAdminEnvironment } from "@/contexts/AdminEnvironmentContext";
import { ENVIRONMENTS, canSwitchEnvironments, type EnvironmentId } from "@/services/environmentContext";
import { LEGACY_GROUP, TAB_GROUPS } from "@/services/adminNavigation";
import { useConfirmLeave } from "@/components/admin/unsaved/context";
import { AvatarVideoSwitch } from "@/components/admin/frame/AvatarVideoSwitch";
import { EmbeddingsPanel } from "@/components/admin/frame/EmbeddingsPanel";
import { NotionSyncPanel } from "@/components/admin/frame/NotionSyncPanel";
import { PublicPasswordSetting } from "@/components/admin/frame/PublicPasswordSetting";
import { useAdminLocation } from "@/components/admin/frame/useAdminLocation";
import { useAdminSessions } from "@/components/admin/frame/useAdminSessions";
import { useEmbeddings } from "@/components/admin/frame/useEmbeddings";
import { useLegacyAccessLog } from "@/components/admin/frame/useLegacyAccessLog";
import { useNotionSync } from "@/components/admin/frame/useNotionSync";
import { useOutputMode } from "@/components/admin/frame/useOutputMode";

interface CharacterRow {
  id: string;
  name: string;
  personality: string | null;
  system_prompt: string | null;
  updated_at: string | null;
}

interface Props {
  /** Shows the new admin at the same address. Absent: no button. */
  onTryNewAdmin?: () => void;
}

export default function Admin({ onTryNewAdmin }: Props) {
  const { resolvedTheme, setTheme } = useTheme();
  const { profile, environmentId, selectEnvironment } = useAdminEnvironment();
  const [characters, setCharacters] = useState<CharacterRow[]>([]);
  const [editingChar, setEditingChar] = useState<CharacterRow | null>(null);
  const [editPrompt, setEditPrompt] = useState("");
  const [savingChar, setSavingChar] = useState(false);
  const { activeGroup, activeTab, selectedSessionId, searchParams, navigateToTab, openSession } = useAdminLocation();
  const initialAdminTab = useRef(activeTab);
  const { outputMode, changeOutputMode } = useOutputMode();
  const { sessions, sessionLoadError, loadSessions } = useAdminSessions();
  const { loadEmbeddings, ...embeddingsView } = useEmbeddings();
  const { embeddings } = embeddingsView;
  const notionSync = useNotionSync(loadEmbeddings);
  const legacyVisible = searchParams.get("legacy") === "1"
    || activeGroup === "legacy";
  const availableGroups = useMemo(
    () => legacyVisible ? [...TAB_GROUPS, LEGACY_GROUP] : TAB_GROUPS,
    [legacyVisible],
  );

  useLegacyAccessLog(activeGroup, activeTab);

  const confirmLeave = useConfirmLeave();

  useEffect(() => {
    void hydrateAllSettings({ readOnly: initialAdminTab.current === "speech-workshop" });
    void loadEmbeddings();
    loadCharacters();
  }, [loadEmbeddings]);

  async function loadCharacters() {
    const { data } = await supabase
      .from("characters")
      .select("id, name, personality, system_prompt, updated_at")
      .order("name");
    setCharacters(data || []);
  }

  // Short stable hash (FNV-1a 32-bit) for visual fingerprint of a string
  function promptHash(text: string | null | undefined): string {
    if (!text) return "00000000";
    let h = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
    }
    return h.toString(16).padStart(8, "0");
  }

  async function saveCharacterPrompt() {
    if (!editingChar) return;
    setSavingChar(true);
    try {
      const { error } = await supabase
        .from("characters")
        .update({ system_prompt: editPrompt })
        .eq("id", editingChar.id)
        .select();
      if (error) {
        console.error("[Admin] Save error:", error);
        toast.error("Erreur: " + error.message);
      } else {
        // Verify the save by re-reading from DB
        const { data: verifyData } = await supabase
          .from("characters")
          .select("system_prompt, updated_at")
          .eq("id", editingChar.id)
          .single();


        if (verifyData?.system_prompt === editPrompt) {
          console.log("[Admin] Prompt verified in DB ✓", editPrompt.length, "chars");
          toast.success(`System prompt de ${editingChar.name} sauvegardé et vérifié ✓`);
        } else {
          console.warn("[Admin] Prompt verification mismatch!");
          toast.warning("Prompt sauvegardé mais vérification incertaine — rafraîchis la page");
        }

        clearSystemPromptCache();
        const newUpdatedAt = verifyData?.updated_at || new Date().toISOString();
        setEditingChar({ ...editingChar, system_prompt: editPrompt, updated_at: newUpdatedAt });
        setCharacters(prev => prev.map(c => c.id === editingChar.id ? { ...c, system_prompt: editPrompt, updated_at: newUpdatedAt } : c));
      }
    } catch (err) {
      console.error("[Admin] Save exception:", err);
      toast.error("Erreur inattendue lors de la sauvegarde");
    }
    setSavingChar(false);
  }

  const currentGroup = availableGroups.find(g => g.id === activeGroup);
  const sandboxLabel = environmentId === "prod"
    ? null
    : ENVIRONMENTS.find((environment) => environment.id === environmentId)?.label.toUpperCase();

  return (
    <div className="min-h-screen bg-background text-foreground p-4 md:p-8">
      <div className="max-w-[1800px] mx-auto">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-4 md:pr-80">
          <div>
            <h1 className="text-2xl font-bold mb-1">🔧 Admin — Où est Ava ?</h1>
            <p className="text-muted-foreground text-sm">
              Pilotage complet de l'expérience narrative · {profile.display_name}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label={resolvedTheme === "light" ? "Activer le mode sombre" : "Activer le mode clair"}
                  onClick={() => setTheme(resolvedTheme === "light" ? "dark" : "light")}
                >
                  {resolvedTheme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                {resolvedTheme === "light" ? "Mode sombre" : "Mode clair"}
              </TooltipContent>
            </Tooltip>
            {/* Which data is being edited: filled colour for a sandbox, outline for production. */}
            {sandboxLabel ? (
              <span data-testid="environment-badge" className="rounded-full bg-fuchsia-600 px-4 py-2 text-sm font-bold tracking-wide text-white">
                SANDBOX — {sandboxLabel}
              </span>
            ) : (
              <span data-testid="environment-badge" className="flex items-center gap-2 rounded-full border border-slate-500/60 bg-slate-500/10 px-4 py-2 text-sm font-semibold tracking-wide">
                <ShieldCheck className="h-4 w-4" /> PRODUCTION
              </span>
            )}
            {canSwitchEnvironments(profile) ? (
              <Select value={environmentId} onValueChange={(value) => confirmLeave(() => selectEnvironment(value as EnvironmentId))}>
                <SelectTrigger className={`w-[210px] ${sandboxLabel ? "border-fuchsia-500" : ""}`} aria-label="Environnement actif">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ENVIRONMENTS.map((environment) => (
                    <SelectItem key={environment.id} value={environment.id}>
                      {environment.type === "production" ? "Production" : `Sandbox — ${environment.label}`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : null}

            <Button variant="outline" asChild>
              <a href={`/?env=${encodeURIComponent(environmentId)}`} target="_blank" rel="noreferrer">
                Tester moi-même <ExternalLink className="ml-2 h-4 w-4" />
              </a>
            </Button>
            <Button variant="outline" onClick={() => navigateToTab("test-invitations")}>
              Inviter un testeur <UserPlus className="ml-2 h-4 w-4" />
            </Button>
            {onTryNewAdmin ? <Button variant="outline" onClick={onTryNewAdmin}>Essayer le nouvel admin</Button> : null}
          </div>
        </div>

        {/* ===== GROUP SELECTOR ===== */}
        <div className="scroll-tabs -mx-4 mb-4 flex gap-2 px-4 tablet:mx-0 tablet:flex-wrap tablet:px-0">
          {availableGroups.map((group) => (
            <button
              key={group.id}
              title={group.description}
              onClick={() => {
                navigateToTab(group.tabs[0].id);
              }}
              className={`shrink-0 whitespace-nowrap rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors ${
                activeGroup === group.id
                  ? "bg-primary/10 border-primary text-primary"
                  : "bg-muted/30 border-transparent text-muted-foreground hover:bg-muted/50"
              }`}
            >
              {group.label}
            </button>
          ))}
        </div>


        {/* ===== TABS WITHIN GROUP ===== */}
        {/* Manual activation: a tab that only receives focus back (leave dialog) must not ask again. */}
        <Tabs value={activeTab} onValueChange={navigateToTab} activationMode="manual" className="w-full">
          {activeGroup === "tech" && (
            <div className="mb-4 space-y-4 rounded-lg border bg-muted/20 px-4 py-3">
              <AvatarVideoSwitch outputMode={outputMode} changeOutputMode={changeOutputMode} />
              {environmentId === "prod" ? <PublicPasswordSetting /> : null}
            </div>
          )}
          {activeGroup === "legacy" && (
            <div className="mb-4 rounded-lg border border-amber-700/50 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:bg-amber-950/20 dark:text-amber-100">
              Accès legacy temporaire journalisé. Ces vues décrivent l’ancien validateur, absent du pipeline PRD4 live.
            </div>
          )}
          {currentGroup && currentGroup.tabs.length > 1 && (
            <div className="scroll-tabs -mx-4 mb-4 px-4 tablet:mx-0 tablet:px-0">
              <TabsList className="h-auto w-max justify-start p-1">
                {currentGroup.tabs.map((tab) => {
                  let count = "";
                  if (tab.id === "sessions") count = ` (${sessions.length})`;
                  if (tab.id === "questionnaires") count = ` (${sessions.filter(s => s.questionnaire_responses).length})`;
                  if (tab.id === "characters") count = ` (${characters.length})`;
                  if (tab.id === "embeddings") count = ` (${embeddings.length})`;
                  return (
                    <TabsTrigger
                      key={tab.id}
                      value={tab.id}
                      title={tab.description}
                      ref={(node) => {
                        if (node && tab.id === activeTab) {
                          node.scrollIntoView({ block: "nearest", inline: "nearest" });
                        }
                      }}
                      className="min-h-10 shrink-0 whitespace-nowrap"
                    >
                      {tab.label}{count}
                    </TabsTrigger>
                  );
                })}
              </TabsList>
            </div>
          )}


          {/* ==================== ACCOUNT / SANDBOX GUIDE ==================== */}
          <TabsContent value="sandbox-guide">
            <SandboxGuideTab />
          </TabsContent>

          <TabsContent value="test-invitations">
            <TestInvitationsTab />
          </TabsContent>

          <TabsContent value="architecture">
            <ExperienceArchitectureTab />
          </TabsContent>

          {/* ==================== SESSIONS ==================== */}
          <TabsContent value="sessions">
            {sessionLoadError && <p role="alert" className="text-sm text-destructive">{sessionLoadError}. L’historique affiché peut être incomplet.</p>}
            <SessionsTab
              sessions={sessions}
              selectedSessionId={selectedSessionId}
              onSelectSession={openSession}
              onRefresh={loadSessions}
            />
          </TabsContent>

          {/* ==================== EMBEDDINGS ==================== */}
          <TabsContent value="videos">
            <VideosListTab />
          </TabsContent>

          <TabsContent value="embeddings">
            <EmbeddingsPanel {...embeddingsView} />
          </TabsContent>

          {/* ==================== CHARACTER EDITOR ==================== */}
          <TabsContent value="character-editor">
            <CharacterEditorTab />
          </TabsContent>

          <TabsContent value="character-ids">
            {activeTab === "character-ids" && <CharacterIdentifiersPanel />}
          </TabsContent>

          {/* ==================== QUESTIONNAIRES ==================== */}
          <TabsContent value="questionnaires">
            <QuestionnairesTab sessions={sessions} onRefresh={loadSessions} />
          </TabsContent>

          {/* ==================== CONVERSATION / VIDÉO / DIFFUSION ==================== */}
          <TabsContent value="speech-workshop">
            {activeTab === "speech-workshop" && <SpeechIntentWorkshop />}
          </TabsContent>

          <TabsContent value="gamemaster">
            {activeTab === "gamemaster" && <ConcurrencyLimitsPanel />}
            <GameMasterConfigTab />
          </TabsContent>

          <TabsContent value="gm-settings">
            <GameMasterSettingsTab />
          </TabsContent>

          <TabsContent value="character-runtime">
            <CharacterRuntimeSettingsTab />
          </TabsContent>

          <TabsContent value="devices">
            {activeTab === "devices" && <DevicesTab />}
          </TabsContent>

          <TabsContent value="festival">
            {activeTab === "festival" && <FestivalTab />}
          </TabsContent>

          <TabsContent value="locales">
            {activeTab === "locales" && <LocalesTab />}
          </TabsContent>

          <TabsContent value="compare-environments">
            {activeTab === "compare-environments" && <EnvironmentComparisonTab />}
          </TabsContent>

          <TabsContent value="video-triggers">
            <VideoTriggersEditor />
          </TabsContent>

          <TabsContent value="extracts">
            {activeTab === "extracts" && <VideoTriggersEditor scope="extracts" />}
          </TabsContent>

          <TabsContent value="video-decisions">
            {activeTab === "video-decisions" && <VideoDecisionsTab />}
          </TabsContent>

          <TabsContent value="video-import">
            {activeTab === "video-import" && <VideoImportTab />}
          </TabsContent>





          <TabsContent value="validator">
            <AntiHallucinationValidatorTab />
          </TabsContent>

          <TabsContent value="metrics">
            <HallucinationMetricsTab />
          </TabsContent>

          <TabsContent value="latency">
            <LatencyBlockingTab />
          </TabsContent>
          <TabsContent value="alerts">
            {activeTab === "alerts" && <IncidentAlertsPanel />}
            <AlertsTab />
          </TabsContent>
          <TabsContent value="latency-telemetry">
            <LatencyTelemetryTab />
          </TabsContent>

          <TabsContent value="max-test">
            <RAGLabTab />
          </TabsContent>

          <TabsContent value="eval-judge">
            <EvalJudgeTab />
          </TabsContent>

          <TabsContent value="pipeline">
            <PipelineTraceTab />
          </TabsContent>

          {/* ==================== LLM CONFIG ==================== */}
          <TabsContent value="rag">
            <RAGConfigTab />
          </TabsContent>

          <TabsContent value="llm">
            <LLMConfigTab />
          </TabsContent>

          {/* ==================== TTS CONFIG ==================== */}
          <TabsContent value="voice">
            {activeTab === "voice" && <TTSConfigTab />}
          </TabsContent>

          <TabsContent value="streaming-avatar">
            <StreamingAvatarConfigTab />
          </TabsContent>

          {/* ==================== STT CONFIG ==================== */}
          <TabsContent value="stt">
            <STTConfigTab />
          </TabsContent>

          {/* ==================== LLM USAGE / CONSUMPTION ==================== */}
          <TabsContent value="usage">
            <LLMUsageTab />
          </TabsContent>

          {/* ==================== VOICE USAGE ==================== */}
          <TabsContent value="voice-usage">
            <VoiceUsageTab />
          </TabsContent>

          {/* ============ STREAMING AVATAR USAGE ============ */}
          <TabsContent value="avatar-usage">
            <StreamingAvatarUsageTab />
          </TabsContent>

          {/* ==================== NOTION SYNC ==================== */}
          <TabsContent value="sync">
            <NotionSyncPanel {...notionSync} />
          </TabsContent>

        </Tabs>
      </div>
    </div>
  );
}
