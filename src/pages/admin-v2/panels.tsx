import { lazy, type ComponentType, type ReactNode } from "react";
import type { SessionRow } from "@/components/admin/SessionsTab";
import { AvatarVideoSwitch } from "@/components/admin/frame/AvatarVideoSwitch";
import { EmbeddingsPanel } from "@/components/admin/frame/EmbeddingsPanel";
import { NotionSyncPanel } from "@/components/admin/frame/NotionSyncPanel";
import { PublicPasswordSetting } from "@/components/admin/frame/PublicPasswordSetting";
import type { useEmbeddings } from "@/components/admin/frame/useEmbeddings";
import type { useNotionSync } from "@/components/admin/frame/useNotionSync";
import type { useOutputMode } from "@/components/admin/frame/useOutputMode";

/** What the frame keeps while the person moves from tab to tab. */
export interface PanelState {
  production: boolean;
  sessions: SessionRow[];
  sessionLoadError: string | null;
  selectedSessionId: string | null;
  loadSessions: () => void;
  openSession: (sessionId: string | null) => void;
  embeddings: Omit<ReturnType<typeof useEmbeddings>, "loadEmbeddings">;
  notionSync: ReturnType<typeof useNotionSync>;
  output: ReturnType<typeof useOutputMode>;
}

const plain = (load: () => Promise<{ default: ComponentType }>) => {
  const Panel = lazy(load);
  return () => <Panel />;
};

const SessionsTab = lazy(() => import("@/components/admin/SessionsTab"));
const QuestionnairesTab = lazy(() => import("@/components/admin/QuestionnairesTab"));
const TestInvitationsTab = lazy(() => import("@/components/admin/TestInvitationsTab"));
const ConcurrencyLimitsPanel = lazy(() => import("@/components/admin/ConcurrencyLimitsPanel"));
const FestivalTab = lazy(() => import("@/components/admin/FestivalTab"));
const DevicesTab = lazy(() => import("@/components/admin/DevicesTab"));
const IncidentAlertsPanel = lazy(() => import("@/components/admin/IncidentAlertsPanel"));
const AlertsTab = lazy(() => import("@/components/admin/AlertsTab"));
const VideoTriggersEditor = lazy(() => import("@/components/VideoTriggersEditor"));
const LLMConfigTab = lazy(() => import("@/components/LLMConfigTab"));

/** The current panels, shown as they are. One entry for each tab of `adminNavigation.ts`. */
export const ADMIN_V2_PANELS: Readonly<Record<string, (state: PanelState) => ReactNode>> = {
  "character-runtime": plain(() => import("@/components/CharacterRuntimeSettingsTab")),
  "character-editor": plain(() => import("@/components/CharacterEditorTab")),
  "character-ids": plain(() => import("@/components/admin/CharacterIdentifiersPanel").then((module) => ({ default: module.CharacterIdentifiersPanel }))),
  sync: ({ notionSync }) => <NotionSyncPanel {...notionSync} />,
  gamemaster: plain(() => import("@/components/GameMasterConfigTab")),
  "gm-settings": plain(() => import("@/components/GameMasterSettingsTab")),
  "video-triggers": () => <VideoTriggersEditor />,
  extracts: () => <VideoTriggersEditor scope="extracts" />,
  videos: plain(() => import("@/components/admin/VideosListTab")),
  "video-import": plain(() => import("@/components/admin/VideoImportTab")),
  // The places sit above « Orchestration » in the current admin.
  festival: () => <><ConcurrencyLimitsPanel /><FestivalTab /></>,
  // The general switch sits above every « Technique avancée » tab in the current admin.
  devices: ({ output }) => <><div className="adm2-general"><AvatarVideoSwitch {...output} /></div><DevicesTab /></>,
  locales: plain(() => import("@/components/admin/LocalesTab")),
  "test-invitations": ({ production }) => (
    <><TestInvitationsTab />{production ? <div className="adm2-general"><PublicPasswordSetting /></div> : null}</>
  ),
  sessions: ({ sessions, sessionLoadError, selectedSessionId, openSession, loadSessions }) => (
    <>
      {sessionLoadError && <p role="alert" className="text-sm text-destructive">{sessionLoadError}. L’historique affiché peut être incomplet.</p>}
      <SessionsTab sessions={sessions} selectedSessionId={selectedSessionId} onSelectSession={openSession} onRefresh={loadSessions} />
    </>
  ),
  questionnaires: ({ sessions, loadSessions }) => <QuestionnairesTab sessions={sessions} onRefresh={loadSessions} />,
  "video-decisions": plain(() => import("@/components/VideoDecisionsTab")),
  alerts: () => <><IncidentAlertsPanel /><AlertsTab /></>,
  latency: plain(() => import("@/components/LatencyBlockingTab")),
  "latency-telemetry": plain(() => import("@/components/LatencyTelemetryTab")),
  usage: plain(() => import("@/components/admin/LLMUsageTab")),
  "voice-usage": plain(() => import("@/components/admin/VoiceUsageTab")),
  "avatar-usage": plain(() => import("@/components/admin/StreamingAvatarUsageTab")),
  "speech-workshop": plain(() => import("@/components/SpeechIntentWorkshop")),
  "max-test": plain(() => import("@/components/RAGLabTab")),
  pipeline: plain(() => import("@/components/PipelineTraceTab")),
  "eval-judge": plain(() => import("@/components/admin/EvalJudgeTab")),
  voice: plain(() => import("@/components/TTSConfigTab")),
  stt: plain(() => import("@/components/STTConfigTab")),
  "streaming-avatar": plain(() => import("@/components/StreamingAvatarConfigTab")),
  // Opening the new admin saves nothing: this panel otherwise rewrites the settings it reads.
  llm: () => <LLMConfigTab readOnlyLoad />,
  rag: plain(() => import("@/components/RAGConfigTab")),
  embeddings: ({ embeddings }) => <EmbeddingsPanel {...embeddings} />,
  "sandbox-guide": plain(() => import("@/components/admin/SandboxGuideTab")),
  architecture: plain(() => import("@/components/ExperienceArchitectureTab")),
  validator: plain(() => import("@/components/AntiHallucinationValidatorTab")),
  metrics: plain(() => import("@/components/HallucinationMetricsTab")),
  "compare-environments": plain(() => import("@/components/admin/EnvironmentComparisonTab")),
};
