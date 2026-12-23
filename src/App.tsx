import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { lazy, Suspense } from "react";
import { createBrowserRouter, RouterProvider, Routes, Route, useLocation, useParams } from "react-router-dom";
import { ThemeProvider } from "next-themes";
import IndexPRD4 from "./pages/IndexPRD4";
import AdminAuthGate from "./components/AdminAuthGate";
import PublicAccessGate from "./components/PublicAccessGate";
import ExternalTestAccessGate from "./components/ExternalTestAccessGate";
import Auth from "./pages/Auth";
import Privacy from "./pages/Privacy";
import NotFound from "./pages/NotFound";
import DebugPanel from "./components/DebugPanel";
import OAuthConsent from "./pages/OAuthConsent";
import { debugLogger } from "./services/debugLogger";

// Init debug logger based on URL params
debugLogger.init();

const queryClient = new QueryClient();
const AdminEntry = lazy(() => import("./pages/AdminEntry"));
const LatencyTelemetryPreview = import.meta.env.DEV ? lazy(() => import("./dev/LatencyTelemetryPreview")) : null;
const RAGConfigPreview = import.meta.env.DEV ? lazy(() => import("./dev/RAGConfigPreview")) : null;
const GmSettingsPreview = import.meta.env.DEV ? lazy(() => import("./dev/GmSettingsPreview")) : null;
const VideoTriggersPreview = import.meta.env.DEV ? lazy(() => import("./dev/VideoTriggersPreview")) : null;
const CharacterVoicePreview = import.meta.env.DEV ? lazy(() => import("./dev/CharacterVoicePreview")) : null;
const AdminCataloguePreview = import.meta.env.DEV ? lazy(() => import("./dev/AdminCataloguePreview")) : null;

function RoutedThemeProvider({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const adminRoute = location.pathname === "/admin" || location.pathname.startsWith("/admin/");

  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="dark"
      enableSystem={false}
      forcedTheme={adminRoute ? undefined : "dark"}
      storageKey="ava_admin_theme"
      disableTransitionOnChange
    >
      {children}
    </ThemeProvider>
  );
}

function ExternalTestRoute() {
  const { invitationId = "" } = useParams();
  return <ExternalTestAccessGate invitationId={invitationId}><IndexPRD4 /></ExternalTestAccessGate>;
}

function AppRoutes() {
  return (
    <RoutedThemeProvider>
      <Toaster />
      <Sonner />
      <Routes>
        <Route path="/" element={<PublicAccessGate><IndexPRD4 /></PublicAccessGate>} />
        <Route path="/test/:invitationId" element={<ExternalTestRoute />} />
        <Route path="/auth" element={<Auth />} />
        <Route path="/.lovable/oauth/consent" element={<OAuthConsent />} />
        <Route path="/confidentialite" element={<Privacy />} />
        <Route
          path="/admin/*"
          element={(
            <AdminAuthGate>
              <Suspense fallback={<div className="p-6 text-sm">Chargement de l’admin…</div>}>
                <AdminEntry />
              </Suspense>
            </AdminAuthGate>
          )}
        />
        {LatencyTelemetryPreview && <Route path="/__preview/latency-telemetry" element={<Suspense fallback={null}><LatencyTelemetryPreview /></Suspense>} />}
        {RAGConfigPreview && <Route path="/__preview/rag-config" element={<Suspense fallback={null}><RAGConfigPreview /></Suspense>} />}
        {GmSettingsPreview && <Route path="/__preview/gm-settings" element={<Suspense fallback={null}><GmSettingsPreview /></Suspense>} />}
        {VideoTriggersPreview && <Route path="/__preview/video-triggers" element={<Suspense fallback={null}><VideoTriggersPreview /></Suspense>} />}
        {CharacterVoicePreview && <Route path="/__preview/character-voice" element={<Suspense fallback={null}><CharacterVoicePreview /></Suspense>} />}
        {AdminCataloguePreview && <Route path="/__preview/admin-catalogue" element={<Suspense fallback={null}><AdminCataloguePreview /></Suspense>} />}
        {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
        <Route path="*" element={<NotFound />} />
      </Routes>
      {debugLogger.enabled && <DebugPanel />}
    </RoutedThemeProvider>
  );
}

// A data router, so that the back-office can hold a navigation while a change is unsaved (`useBlocker`).
const router = createBrowserRouter([{ path: "*", element: <AppRoutes /> }]);

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <RouterProvider router={router} />
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
