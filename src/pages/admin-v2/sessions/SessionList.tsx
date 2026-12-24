import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Link } from "react-router-dom";
import { sessionDuration, sessionEndLabel } from "@/components/admin/sessions/sessionEnd";
import { SESSION_SORTS, sessionName, sessionSummary, sortSessions, type SessionSort } from "@/components/admin/sessions/sessionSearch";
import type { SessionRow } from "@/components/admin/sessions/sessionTypes";
import type { useSessionsPanel } from "@/components/admin/sessions/useSessionsPanel";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { adminSessionPath } from "@/services/adminNavigation";
import { DEVICE_CLASS_LABELS, DEVICE_CLASSES, UNKNOWN_DEVICE } from "@/services/deviceClass";
import { LOCALE_ADMIN_NAMES, LOCALES, UNKNOWN_LOCALE } from "@/services/locale/locales";
import { sessionCharacterMetadata } from "@/services/sessionCharacters";
import { displayNameForCharacter } from "@/services/characterRegistry";
import { AlertTag } from "./sessionParts";
import { CONTEXTS, dateTime, ENVIRONMENTS, many } from "./sessionWords";

export type Panel = ReturnType<typeof useSessionsPanel>;
const PAGE = 100;

function Choice({ label, all, value, onChange, options }: { label: string; all: string; value: string; onChange: (value: string) => void; options: ReadonlyArray<readonly [string, string]> }) {
  return (
    <label>{label}
      <select className="adm2-input" value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="all">{all}</option>
        {options.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
      </select>
    </label>
  );
}

export function SessionFilters({ panel }: { panel: Panel }) {
  /** Folded on a phone only. */
  const [shown, setShown] = useState(false);
  const chosen = [panel.environmentFilter, panel.contextFilter, panel.characterFilter, panel.deviceFilter, panel.localeFilter].filter((value) => value !== "all").length;
  const clear = () => {
    panel.setSearch("");
    for (const set of [panel.setEnvironmentFilter, panel.setContextFilter, panel.setCharacterFilter, panel.setDeviceFilter, panel.setLocaleFilter]) set("all");
  };
  return (
    <div className="adm2-party-filters">
      <label>Rechercher
        <input className="adm2-input" type="search" placeholder="Nom, note ou phrase" value={panel.search} onChange={(event) => panel.setSearch(event.target.value)} />
      </label>
      <button type="button" className="adm2-button adm2-party-choose" aria-expanded={shown} onClick={() => setShown(!shown)}>Filtres{chosen ? ` (${chosen})` : ""}</button>
      <div className={`adm2-party-choices${shown ? " adm2-party-choices-on" : ""}`}>
          <Choice label="Environnement" all="Tous" value={panel.environmentFilter} onChange={panel.setEnvironmentFilter} options={Object.entries(ENVIRONMENTS)} />
          <Choice label="Personnage" all="Tous" value={panel.characterFilter} onChange={panel.setCharacterFilter} options={panel.characterOptions.map(({ key, label }) => [key, label])} />
          <Choice label="Contexte" all="Tous" value={panel.contextFilter} onChange={panel.setContextFilter} options={Object.entries(CONTEXTS)} />
          <Choice label="Appareil" all="Tous" value={panel.deviceFilter} onChange={panel.setDeviceFilter} options={[...DEVICE_CLASSES.map((device) => [device, DEVICE_CLASS_LABELS[device]] as const), [UNKNOWN_DEVICE, "Inconnu"]]} />
          <Choice label="Langue" all="Toutes" value={panel.localeFilter} onChange={panel.setLocaleFilter} options={[...LOCALES.map((locale) => [locale, LOCALE_ADMIN_NAMES[locale]] as const), [UNKNOWN_LOCALE, "Inconnue"]]} />
      </div>
      {chosen || panel.search ? <button type="button" className="adm2-button adm2-button-quiet" onClick={clear}>Effacer les filtres</button> : null}
    </div>
  );
}

function SessionItem({ session, panel, open, onOpen }: { session: SessionRow; panel: Panel; open: boolean; onOpen: (id: string) => void }) {
  const { alerts, turns } = sessionSummary(session);
  const name = sessionName(session);
  const path = sessionCharacterMetadata(session).character_sequence.map(displayNameForCharacter).join(" → ") || "Aucune conversation";
  return (
    <li className="adm2-party" data-open={open || undefined}>
      <label className="adm2-check">
        <input type="checkbox" aria-label={`Sélectionner la partie ${name}, ${dateTime(session.started_at)}`} disabled={panel.exporting} checked={panel.checkedIds.has(session.id)} onChange={(event) => panel.toggleChecked(session.id, event.target.checked)} />
      </label>
      <Link
        to={adminSessionPath(session.id)}
        className="adm2-party-open"
        aria-current={open ? "true" : undefined}
        data-session={session.id}
        onClick={(event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
          event.preventDefault();
          onOpen(session.id);
        }}
      >
        <strong>{name}</strong>
        <span>{dateTime(session.started_at)}</span>
        <span>{path}</span>
        <span className="adm2-party-length">{sessionDuration(session.duration_seconds)} · {many(turns, "tour")}</span>
        <span>{sessionEndLabel(session)}</span>
        <span className="adm2-party-tags">
          {alerts[0] ? <AlertTag alert={alerts[0]} /> : null}
          {alerts.length > 1 ? <span className="adm2-tag">+ {many(alerts.length - 1, "autre alerte", "autres alertes")}</span> : null}
        </span>
      </Link>
    </li>
  );
}

interface Props {
  panel: Panel;
  total: number;
  sessions: readonly SessionRow[];
  openId: string | null;
  onOpen: (id: string) => void;
  onCompare: () => void;
  /** Nothing to list: why. */
  empty: string;
}

export function SessionList({ panel, total, sessions, openId, onOpen, onCompare, empty }: Props) {
  const [sort, setSort] = useState<SessionSort>("recentes");
  const [limit, setLimit] = useState(PAGE);
  const box = useRef<HTMLUListElement>(null);
  const { visibleSessions, checkedIds, exporting, preparedExport, bulkDeleting } = panel;
  const sorted = useMemo(() => sortSessions(visibleSessions, sort), [visibleSessions, sort]);
  const checked = sessions.filter((session) => checkedIds.has(session.id));
  const hidden = checked.filter((session) => !visibleSessions.includes(session)).length;
  const all = visibleSessions.length > 0 && visibleSessions.every((session) => checkedIds.has(session.id));

  // Beside an open session the list scrolls alone: its row stays in sight.
  useEffect(() => {
    const row = openId ? box.current?.querySelector<HTMLElement>(`[data-session="${CSS.escape(openId)}"]`)?.closest("li") : null;
    if (!row || !box.current) return;
    const { offsetTop, offsetHeight } = row;
    if (offsetTop < box.current.scrollTop || offsetTop + offsetHeight > box.current.scrollTop + box.current.clientHeight) box.current.scrollTop = offsetTop - 60;
  }, [openId]);

  const move = (event: KeyboardEvent<HTMLUListElement>) => {
    if (!(event.target instanceof HTMLAnchorElement)) return;
    const links = [...event.currentTarget.querySelectorAll<HTMLAnchorElement>("a[data-session]")];
    const at = links.indexOf(event.target);
    const next = { ArrowDown: links[at + 1], ArrowUp: links[at - 1], Home: links[0], End: links[links.length - 1] }[event.key];
    if (!next) return;
    event.preventDefault();
    next.focus();
  };

  return (
    <section className="adm2-card adm2-party-list" aria-label="Liste des parties">
      <div className="adm2-party-list-head">
        <label className="adm2-check">
          <input type="checkbox" checked={all} disabled={exporting || !visibleSessions.length} onChange={(event) => panel.setCheckedIds(event.target.checked ? new Set(visibleSessions.map((session) => session.id)) : new Set())} />
          Tout sélectionner
        </label>
        {total ? <p className="adm2-help" role="status">{checked.length} sélectionnée(s) · {visibleSessions.length} affichées sur {total}</p> : null}
        <label className="adm2-party-sort"><span className="adm2-only-read">Trier</span>
          <select className="adm2-input" value={sort} onChange={(event) => setSort(event.target.value as SessionSort)}>
            {SESSION_SORTS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
      </div>
      {checked.length ? (
        <div className="adm2-party-bulk">
          {checked.length > 1 ? <button type="button" className="adm2-button" onClick={onCompare}>Comparer ({checked.length})</button> : null}
          <button type="button" className={`adm2-button${preparedExport ? " adm2-button-main" : ""}`} disabled={exporting || bulkDeleting} onClick={() => void panel.exportChecked()}>
            {exporting ? "Préparation…" : preparedExport ? "Télécharger Markdown" : "Exporter en Markdown"}
          </button>
          <button type="button" className="adm2-button adm2-button-danger" disabled={exporting || bulkDeleting} onClick={() => void panel.deleteChecked()}>
            {bulkDeleting ? "Suppression…" : "Supprimer la sélection"}
          </button>
          {hidden ? <p className="adm2-help">Dont {hidden} hors du filtre actuel.</p> : null}
        </div>
      ) : null}
      {sorted.length ? (
        <>
          <div className="adm2-party-columns">
            <span>Partie</span><span>Date</span><span>Personnage</span><span>Durée</span><span>Fin</span>
            <span className="adm2-with-tip">Alertes <HelpTip subject="Alertes de la liste">Lues dans la conversation et les analyses du Game Master. Les pannes de voix, de micro et de vidéo se lisent en ouvrant la partie.</HelpTip></span>
          </div>
          <ul ref={box} onKeyDown={move}>
            {sorted.slice(0, limit).map((session) => <SessionItem key={session.id} session={session} panel={panel} open={session.id === openId} onOpen={onOpen} />)}
            {sorted.length > limit ? (
              <li className="adm2-party-more"><button type="button" className="adm2-button" onClick={() => setLimit(limit + PAGE)}>Montrer {Math.min(PAGE, sorted.length - limit)} parties de plus ({sorted.length - limit} restantes)</button></li>
            ) : null}
          </ul>
        </>
      ) : <p className="adm2-empty">{empty}</p>}
    </section>
  );
}
