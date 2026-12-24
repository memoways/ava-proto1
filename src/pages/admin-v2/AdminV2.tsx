import { Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import "@/components/adminV2/admin-v2.css";
import "@/components/adminV2/admin-v2-panels.css";
import { useAdminV2Root } from "@/components/adminV2/useAdminV2Root";
import { useAdminLocation } from "@/components/admin/frame/useAdminLocation";
import { useAdminSessions } from "@/components/admin/frame/useAdminSessions";
import { useEmbeddings } from "@/components/admin/frame/useEmbeddings";
import { useLegacyAccessLog } from "@/components/admin/frame/useLegacyAccessLog";
import { useNotionSync } from "@/components/admin/frame/useNotionSync";
import { useOutputMode } from "@/components/admin/frame/useOutputMode";
import { useAdminEnvironment } from "@/contexts/AdminEnvironmentContext";
import { adminV2PageOf, adminV2TabPath, ownAdminV2Tab } from "@/services/adminV2Menu";
import { hydrateAllSettings } from "@/services/settingsService";
import { AdminErrorBoundary } from "./AdminErrorBoundary";
import { AdminV2Header } from "./AdminV2Header";
import { AdminV2Menu } from "./AdminV2Menu";
import { AdminV2Search } from "./AdminV2Search";
import { HoldPage } from "@/components/adminV2/HoldPage";
import { NOTION_SYNC_WORDS } from "./characters/NotionSyncWords";
import { ADMIN_V2_PANELS } from "./panels";
import { PAGES_WITH_GAPS, TABS_WITHOUT_SETTINGS } from "./production/pages";
import { ProductionGaps } from "./production/ProductionGaps";

const WIDE_SCREEN = "(min-width: 1081px)";

interface Props {
  /** Back to the current admin, at the same address. */
  onLeave: () => void;
}

/** Frame of the new admin: menu, top bar, search. The content is the current panels, one at a time. */
export default function AdminV2({ onLeave }: Props) {
  useAdminV2Root();
  const navigate = useNavigate();
  const { environmentId } = useAdminEnvironment();
  const { activeGroup, activeTab, selectedSessionId, openSession } = useAdminLocation(ownAdminV2Tab);
  const page = adminV2PageOf(activeTab);
  const tab = page.tabs.find((candidate) => candidate.id === activeTab)!;

  const output = useOutputMode();
  const { sessions, sessionsRead, sessionLoadError, loadSessions } = useAdminSessions(activeTab === "sessions" || activeTab === "questionnaires");
  const { loadEmbeddings, ...embeddings } = useEmbeddings({ counted: true });
  const embeddingsWanted = useRef(false);
  const notionSync = useNotionSync(useCallback(() => { if (embeddingsWanted.current) void loadEmbeddings(); }, [loadEmbeddings]), NOTION_SYNC_WORDS);
  useLegacyAccessLog(activeGroup, activeTab);

  // Opening the admin only reads.
  useEffect(() => { void hydrateAllSettings({ readOnly: true }); }, []);
  useEffect(() => {
    if (activeTab !== "embeddings" || embeddingsWanted.current) return;
    embeddingsWanted.current = true;
    void loadEmbeddings();
  }, [activeTab, loadEmbeddings]);

  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const content = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  /** The menu drawer gives the focus to the page it opens. */
  const focusTitle = useRef(false);

  const shownTab = useRef(activeTab);
  useLayoutEffect(() => {
    if (shownTab.current === activeTab) return;
    shownTab.current = activeTab;
    window.scrollTo(0, 0);
    setMenuOpen(false);
    if (focusTitle.current) {
      // The drawer closes with this render: its page can take the focus right now.
      if (content.current) content.current.inert = false;
      title.current?.focus();
    }
    focusTitle.current = false;
  }, [activeTab]);

  // Below 1081 px the menu covers the page: the page behind it cannot be reached.
  useLayoutEffect(() => {
    if (!menuOpen) return;
    const node = content.current;
    if (node) node.inert = true;
    const wide = window.matchMedia(WIDE_SCREEN);
    const close = () => { if (wide.matches) setMenuOpen(false); };
    wide.addEventListener("change", close);
    return () => {
      if (node) node.inert = false;
      focusTitle.current = false;
      wide.removeEventListener("change", close);
    };
  }, [menuOpen]);

  const closeMenu = () => {
    setMenuOpen(false);
    requestAnimationFrame(() => menuButton.current?.focus());
  };
  const openTab = (tabId: string) => {
    setSearchOpen(false);
    // From one session, « Parties » goes back to the list, as the menu does.
    if (tabId !== activeTab || selectedSessionId) navigate(adminV2TabPath(tabId));
  };

  const answered = sessions.filter((session) => session.questionnaire_responses).length;
  const count = sessionsRead ? { sessions: sessions.length, questionnaires: answered }[activeTab] : undefined;
  const renderPanel = ADMIN_V2_PANELS[activeTab];

  return (
    <div className="adm2-shell">
      <button type="button" className="adm2-skip" onClick={() => title.current?.focus()}>Aller au contenu</button>
      <AdminV2Menu
        activePage={page.id}
        open={menuOpen}
        onClose={closeMenu}
        onChoose={() => { focusTitle.current = menuOpen; }}
        onSamePage={() => { if (menuOpen) closeMenu(); }}
        onLeave={onLeave}
      />
      {menuOpen ? <div className="adm2-scrim" onClick={closeMenu} aria-hidden /> : null}
      <div ref={content} className="adm2-content">
        <AdminV2Header
          menuOpen={menuOpen}
          menuButton={menuButton}
          comparing={activeTab === "compare-environments"}
          onOpenMenu={() => setMenuOpen(true)}
          onOpenSearch={() => setSearchOpen(true)}
        />
        <main className="adm2-main">
          <div className="adm2-head">
            <h1 ref={title} tabIndex={-1}>{page.title}</h1>
            {count === undefined ? null : <span className="adm2-tag" data-testid="adm2-count">{count}</span>}
            <p>{page.description}</p>
          </div>
          {page.tabs.length > 1 ? (
            <nav className="adm2-subs" aria-label={`Pages de ${page.title}`}>
              {page.tabs.map(({ id, label }) => (
                <Link key={id} to={adminV2TabPath(id)} aria-current={id === activeTab ? "page" : undefined}>{label}</Link>
              ))}
            </nav>
          ) : null}
          {activeGroup === "legacy" ? (
            <p className="adm2-notice">Accès legacy temporaire journalisé. Ces vues décrivent l’ancien validateur, absent du pipeline PRD4 live.</p>
          ) : null}
          {environmentId !== "prod" && PAGES_WITH_GAPS.includes(page.id) && !TABS_WITHOUT_SETTINGS.includes(activeTab) ? <ProductionGaps key={`gaps ${page.id}`} page={page.id} environment={environmentId} /> : null}
          <section className="adm2-panel" aria-label={tab.label} data-panel={activeTab} key={activeTab}>
            <HoldPage>
            <AdminErrorBoundary fallback={<p role="alert" className="adm2-notice">Cette page ne s’affiche pas. Le reste de l’admin fonctionne : rechargez, ou ouvrez-la dans l’admin classique.</p>}>
              <Suspense fallback={<p className="adm2-help" role="status">Chargement…</p>}>
                {renderPanel({
                  production: environmentId === "prod",
                  sessions,
                  sessionsRead,
                  sessionLoadError,
                  selectedSessionId,
                  loadSessions,
                  openSession,
                  embeddings,
                  notionSync,
                  output,
                })}
              </Suspense>
            </AdminErrorBoundary>
            </HoldPage>
          </section>
        </main>
      </div>
      <AdminV2Search open={searchOpen} onOpenChange={setSearchOpen} onChoose={openTab} pageTitle={title} />
    </div>
  );
}
