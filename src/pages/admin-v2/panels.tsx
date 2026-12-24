import { lazy, type ComponentType, type ReactNode } from "react";
import type { SessionRow } from "@/components/admin/SessionsTab";
import { EmbeddingsPanel } from "@/components/admin/frame/EmbeddingsPanel";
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
const AccessPage = lazy(() => import("./access/AccessPage"));
const CockpitPage = lazy(() => import("./cockpit/CockpitPage"));
const NotionSyncPage = lazy(() => import("./characters/NotionSyncPage"));
const DevicesPage = lazy(() => import("./devices/DevicesPage"));
const IncidentAlertsPanel = lazy(() => import("@/components/admin/IncidentAlertsPanel"));
const AlertsTab = lazy(() => import("@/components/admin/AlertsTab"));
const LLMConfigTab = lazy(() => import("@/components/LLMConfigTab"));

/** The current panels in the look of the new admin, and the pages already redone (./decisions, ./festival). One entry for each tab of `adminNavigation.ts` and each page of its own (`OWN_ADMIN_V2_TABS`). */
export const ADMIN_V2_PANELS: Readonly<Record<string, (state: PanelState) => ReactNode>> = {
  cockpit: ({ output }) => <CockpitPage outputMode={output.outputMode} />,
  "character-runtime": plain(() => import("./characters/RuntimePage")),
  "character-attitude": plain(() => import("./characters/AttitudePage")),
  "character-editor": plain(() => import("./characters/SheetsPage")),
  "character-ids": plain(() => import("./characters/IdentifiersPage")),
  sync: ({ notionSync }) => <NotionSyncPage {...notionSync} />,
  gamemaster: plain(() => import("./call/CallPage")),
  "gm-settings": plain(() => import("./gm/GameMasterPage")),
  "video-triggers": plain(() => import("./cinematics/CinematicsPage")),
  extracts: plain(() => import("./cinematics/ExtractsPage")),
  videos: plain(() => import("./cinematics/VideosPage")),
  "video-import": plain(() => import("./cinematics/ImportPage")),
  festival: plain(() => import("./festival/FestivalPage")),
  devices: ({ output }) => <DevicesPage {...output} />,
  locales: plain(() => import("./locales/LocalesPage")),
  "test-invitations": ({ production }) => <AccessPage production={production} />,
  sessions: ({ sessions, sessionLoadError, selectedSessionId, openSession, loadSessions }) => (
    <>
      {sessionLoadError && <p role="alert" className="text-sm text-destructive">{sessionLoadError}. L’historique affiché peut être incomplet.</p>}
      <SessionsTab sessions={sessions} selectedSessionId={selectedSessionId} onSelectSession={openSession} onRefresh={loadSessions} />
    </>
  ),
  questionnaires: ({ sessions, loadSessions }) => <QuestionnairesTab sessions={sessions} onRefresh={loadSessions} />,
  "video-decisions": plain(() => import("./decisions/VideoDecisionsPage")),
  alerts: () => <><IncidentAlertsPanel /><AlertsTab /></>,
  latency: plain(() => import("@/components/LatencyBlockingTab")),
  "latency-telemetry": plain(() => import("@/components/LatencyTelemetryTab")),
  usage: plain(() => import("@/components/admin/LLMUsageTab")),
  "voice-usage": plain(() => import("@/components/admin/VoiceUsageTab")),
  "avatar-usage": plain(() => import("@/components/admin/StreamingAvatarUsageTab")),
  "modes-test": plain(() => import("./testModes/TestModesPage")),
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
  "sandbox-guide": plain(() => import("./help/GuidePage")),
  architecture: plain(() => import("./help/CallDiagramPage")),
  validator: plain(() => import("./help/OldValidatorPage")),
  metrics: plain(() => import("./help/OldMeasuresPage")),
  "compare-environments": plain(() => import("./compare/ComparePage")),
};
