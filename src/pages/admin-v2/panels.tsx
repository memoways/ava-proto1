import { lazy, type ComponentType, type ReactNode } from "react";
import type { SessionRow } from "@/components/admin/SessionsTab";
import type { useEmbeddings } from "@/components/admin/frame/useEmbeddings";
import type { useNotionSync } from "@/components/admin/frame/useNotionSync";
import type { useOutputMode } from "@/components/admin/frame/useOutputMode";

/** What the frame keeps while the person moves from tab to tab. */
export interface PanelState {
  production: boolean;
  sessions: SessionRow[];
  /** The list was received at least once. */
  sessionsRead: boolean;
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

const SessionsPage = lazy(() => import("./sessions/SessionsPage"));
const QuestionnairesPage = lazy(() => import("./questionnaires/QuestionnairesPage"));
const AccessPage = lazy(() => import("./access/AccessPage"));
const CockpitPage = lazy(() => import("./cockpit/CockpitPage"));
const NotionSyncPage = lazy(() => import("./characters/NotionSyncPage"));
const DevicesPage = lazy(() => import("./devices/DevicesPage"));
const FragmentsPage = lazy(() => import("./models/FragmentsPage"));

/** The current panels in the look of the new admin, and the pages already redone (./decisions, ./festival). One entry for each tab of `adminNavigation.ts` and each page of its own (`OWN_ADMIN_V2_TABS`). */
export const ADMIN_V2_PANELS: Readonly<Record<string, (state: PanelState) => ReactNode>> = {
  cockpit: ({ output }) => <CockpitPage outputMode={output.outputMode} />,
  "character-runtime": plain(() => import("./characters/RuntimePage")),
  "character-attitude": plain(() => import("./characters/AttitudePage")),
  "character-editor": plain(() => import("./characters/SheetsPage")),
  "character-lines": plain(() => import("./characters/ReferenceLinesPage")),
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
  sessions: ({ sessions, sessionsRead, sessionLoadError, selectedSessionId, openSession, loadSessions }) => (
    <SessionsPage sessions={sessions} alreadyRead={sessionsRead} loadError={sessionLoadError} selectedSessionId={selectedSessionId} onSelectSession={openSession} onRefresh={loadSessions} />
  ),
  questionnaires: ({ sessions, sessionsRead, sessionLoadError, loadSessions }) => <QuestionnairesPage sessions={sessions} alreadyRead={sessionsRead} loadError={sessionLoadError} onRefresh={loadSessions} />,
  "video-decisions": plain(() => import("./decisions/VideoDecisionsPage")),
  alerts: plain(() => import("./alerts/AlertsPage")),
  latency: plain(() => import("./latency/LatencyPage")),
  "latency-internes": plain(() => import("./telemetry/InternalTelemetryPage")),
  "latency-telemetry": plain(() => import("./telemetry/PosthogLatencyPage")),
  usage: plain(() => import("./costs/ModelCostsPage")),
  "voice-usage": plain(() => import("./costs/VoiceCostsPage")),
  "avatar-usage": plain(() => import("./costs/AvatarCostsPage")),
  "modes-test": plain(() => import("./testModes/TestModesPage")),
  "speech-workshop": plain(() => import("./trials/VoiceTrialsPage")),
  "max-test": plain(() => import("./trials/MemoryTrialsPage")),
  pipeline: plain(() => import("./traces/TracesPage")),
  "eval-judge": plain(() => import("./traces/ScoringPage")),
  voice: plain(() => import("./voices/VoicePage")),
  stt: plain(() => import("./voices/ListeningPage")),
  "streaming-avatar": plain(() => import("./avatars/AvatarsPage")),
  llm: plain(() => import("./models/ModelsPage")),
  rag: plain(() => import("./models/MemoryPage")),
  embeddings: ({ embeddings }) => <FragmentsPage {...embeddings} />,
  "sandbox-guide": plain(() => import("./help/GuidePage")),
  architecture: plain(() => import("./help/CallDiagramPage")),
  validator: plain(() => import("./help/OldValidatorPage")),
  metrics: plain(() => import("./help/OldMeasuresPage")),
  "compare-environments": plain(() => import("./compare/ComparePage")),
};
