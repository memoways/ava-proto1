import { useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity, AudioLines, Bell, BookOpen, ChevronRight, Clapperboard, ClipboardList, Coins, Compass, Cpu, FlaskConical, Gauge, Globe,
  KeyRound, LogOut, MessageSquareText, MicVocal, MonitorSmartphone, Phone, Route, ScanFace, Undo2, Users, Waypoints, X,
  type LucideIcon,
} from "lucide-react";
import { useAdminEnvironment } from "@/contexts/AdminEnvironmentContext";
import { AdminLogoutContext } from "@/contexts/adminLogout";
import { ADMIN_V2_FOLDED_GROUPS, ADMIN_V2_GROUPS, SHOWN_ADMIN_V2_PAGES, adminV2TabPath, type AdminV2Group, type AdminV2Page } from "@/services/adminV2Menu";

const ICONS: Record<string, LucideIcon> = {
  cockpit: Activity, personnages: Users, appel: Phone, gm: Compass, cinematiques: Clapperboard, festival: Gauge, appareils: MonitorSmartphone, langues: Globe,
  acces: KeyRound, parties: MessageSquareText, questionnaires: ClipboardList, decisions: Route, alertes: Bell, couts: Coins,
  essais: AudioLines, traces: Waypoints, voix: MicVocal, avatars: ScanFace, modeles: Cpu, aide: BookOpen,
};

const OPEN_GROUPS_KEY = "ava_admin_menu_open";

function readOpenGroups(): string[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(OPEN_GROUPS_KEY) ?? "[]");
    return Array.isArray(stored) ? stored.filter((name): name is string => typeof name === "string") : [];
  } catch {
    return [];
  }
}

function storeOpenGroups(groups: string[]): void {
  try {
    localStorage.setItem(OPEN_GROUPS_KEY, JSON.stringify(groups));
  } catch {
    // Storage refused: the groups fold again at the next visit.
  }
}

interface Props {
  activePage: string;
  /** Narrow screens: the menu is a drawer. */
  open: boolean;
  onClose: () => void;
  /** Before leaving for another page. */
  onChoose: () => void;
  onSamePage: () => void;
  onLeave: () => void;
}

export function AdminV2Menu({ activePage, open, onClose, onChoose, onSamePage, onLeave }: Props) {
  const account = useContext(AdminLogoutContext);
  const { profile } = useAdminEnvironment();
  const [openGroups, setOpenGroups] = useState(readOpenGroups);
  const closeButton = useRef<HTMLButtonElement>(null);
  const nav = useRef<HTMLElement>(null);
  const activeGroup = SHOWN_ADMIN_V2_PAGES.find((page) => page.id === activePage)?.group;

  // The group of the shown page opens by itself, without changing what the browser remembers.
  useEffect(() => {
    if (activeGroup && (ADMIN_V2_FOLDED_GROUPS as readonly string[]).includes(activeGroup)) {
      setOpenGroups((groups) => (groups.includes(activeGroup) ? groups : [...groups, activeGroup]));
    }
  }, [activeGroup]);
  // Small windows: the entry of the shown page is brought into the visible part of the menu.
  const activeShown = !activeGroup || openGroups.includes(activeGroup);
  useEffect(() => {
    const list = nav.current;
    const entry = list?.querySelector<HTMLElement>("a[aria-current]");
    if (!list || !entry) return;
    const [box, item] = [list.getBoundingClientRect(), entry.getBoundingClientRect()];
    if (item.bottom > box.bottom) list.scrollTop += item.bottom - box.bottom + 8;
    else if (item.top < box.top) list.scrollTop -= box.top - item.top + 8;
  }, [activePage, activeShown]);
  useLayoutEffect(() => { if (open) closeButton.current?.focus(); }, [open]);

  const toggle = (group: AdminV2Group) => {
    const opening = !openGroups.includes(group);
    setOpenGroups(opening ? [...openGroups, group] : openGroups.filter((name) => name !== group));
    const remembered = readOpenGroups().filter((name) => name !== group);
    storeOpenGroups(opening ? [...remembered, group] : remembered);
  };

  const link = (page: AdminV2Page) => {
    const Icon = ICONS[page.id] ?? FlaskConical;
    const current = page.id === activePage;
    return (
      <Link key={page.id} to={adminV2TabPath(page.tabs[0].id)} aria-current={current ? "page" : undefined} title={page.description} onClick={current ? onSamePage : onChoose}>
        <Icon aria-hidden />{page.title}
      </Link>
    );
  };

  return (
    <aside
      id="adm2-menu"
      className={open ? "adm2-side adm2-side-open" : "adm2-side"}
      onKeyDown={(event) => { if (open && event.key === "Escape") onClose(); }}
    >
      <div className="adm2-brand">
        <span className="adm2-logo" aria-hidden>A</span>
        <span><b>Ava</b>Console</span>
        <button ref={closeButton} type="button" className="adm2-icon adm2-narrow" aria-label="Fermer le menu" onClick={onClose}><X aria-hidden /></button>
      </div>
      <nav ref={nav} className="adm2-nav" aria-label="Menu de l’admin">
        {SHOWN_ADMIN_V2_PAGES.filter((page) => page.group === undefined).map(link)}
        {ADMIN_V2_GROUPS.map((group) => {
          const pages = SHOWN_ADMIN_V2_PAGES.filter((page) => page.group === group);
          if (!ADMIN_V2_FOLDED_GROUPS.includes(group)) {
            return <div key={group} role="group" aria-label={group}><p aria-hidden>{group}</p>{pages.map(link)}</div>;
          }
          const shown = openGroups.includes(group);
          return (
            <div key={group} role="group" aria-label={group}>
              <button type="button" aria-expanded={shown} onClick={() => toggle(group)}>{group}<ChevronRight aria-hidden /></button>
              {shown ? pages.map(link) : null}
            </div>
          );
        })}
      </nav>
      <div className="adm2-foot">
        {SHOWN_ADMIN_V2_PAGES.filter((page) => page.group === "Pied").map(link)}
        <button type="button" onClick={onLeave}><Undo2 aria-hidden />Revenir à l’admin classique</button>
        {account ? (
          <button type="button" onClick={account.logout}>
            <LogOut aria-hidden /><span>Déconnexion <small>{[profile.display_name, account.email].filter(Boolean).join(" · ")}</small></span>
          </button>
        ) : null}
      </div>
    </aside>
  );
}
