import type { RefObject } from "react";
import { useTheme } from "next-themes";
import { Link } from "react-router-dom";
import { ExternalLink, GitCompareArrows, Menu, Moon, Search, Sun, UserPlus } from "lucide-react";
import { useConfirmLeave } from "@/components/admin/unsaved/context";
import { useAdminEnvironment } from "@/contexts/AdminEnvironmentContext";
import { adminTabPath } from "@/services/adminNavigation";
import { ENVIRONMENTS, canSwitchEnvironments, type EnvironmentId } from "@/services/environmentContext";
import { SEARCH_SHORTCUT } from "./searchShortcut";

interface Props {
  menuOpen: boolean;
  menuButton: RefObject<HTMLButtonElement>;
  comparing: boolean;
  onOpenMenu: () => void;
  onOpenSearch: () => void;
}

export function AdminV2Header({ menuOpen, menuButton, comparing, onOpenMenu, onOpenSearch }: Props) {
  const { resolvedTheme, setTheme } = useTheme();
  const { profile, environmentId, selectEnvironment } = useAdminEnvironment();
  const confirmLeave = useConfirmLeave();
  const production = environmentId === "prod";
  const environment = ENVIRONMENTS.find((candidate) => candidate.id === environmentId);
  const switches = canSwitchEnvironments(profile);
  const themeLabel = resolvedTheme === "light" ? "Activer le mode sombre" : "Activer le mode clair";

  return (
    <header className="adm2-top">
      <button ref={menuButton} type="button" className="adm2-icon adm2-narrow" aria-label="Ouvrir le menu" aria-expanded={menuOpen} aria-controls="adm2-menu" onClick={onOpenMenu}>
        <Menu aria-hidden />
      </button>
      <button type="button" className="adm2-search-button" aria-label="Rechercher une page ou un réglage" onClick={onOpenSearch}>
        <Search aria-hidden /><span>Rechercher une page ou un réglage</span><kbd aria-hidden>{SEARCH_SHORTCUT}</kbd>
      </button>
      {/* Which data is being edited. */}
      <div className={production ? "adm2-env adm2-env-prod" : "adm2-env"}>
        <i aria-hidden />
        <span data-testid="environment-badge" className={switches ? "adm2-only-read" : undefined}>
          {production ? "PRODUCTION" : `SANDBOX — ${environment?.label.toUpperCase()}`}
        </span>
        {switches ? (
          <select value={environmentId} aria-label="Environnement actif" onChange={(event) => {
            const next = event.target.value as EnvironmentId;
            confirmLeave(() => selectEnvironment(next));
          }}>
            {ENVIRONMENTS.map(({ id, label, type }) => <option key={id} value={id}>{type === "production" ? "Production" : `Sandbox — ${label}`}</option>)}
          </select>
        ) : null}
      </div>
      <Link className="adm2-icon" to={adminTabPath("compare-environments")} aria-label="Comparer les environnements" title="Comparer les environnements" aria-current={comparing ? "page" : undefined}>
        <GitCompareArrows aria-hidden />
      </Link>
      <a className="adm2-icon" href={`/?env=${encodeURIComponent(environmentId)}`} target="_blank" rel="noreferrer" aria-label="Tester moi-même (nouvel onglet)" title="Tester moi-même">
        <ExternalLink aria-hidden />
      </a>
      <Link className="adm2-icon" to={adminTabPath("test-invitations")} aria-label="Inviter un testeur" title="Inviter un testeur"><UserPlus aria-hidden /></Link>
      <button type="button" className="adm2-icon" aria-label={themeLabel} title={themeLabel} onClick={() => setTheme(resolvedTheme === "light" ? "dark" : "light")}>
        {resolvedTheme === "light" ? <Moon aria-hidden /> : <Sun aria-hidden />}
      </button>
    </header>
  );
}
