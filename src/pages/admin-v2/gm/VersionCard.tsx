import { useCallback, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { countGmSessions, gmDay } from "@/components/admin/gm/gmVersions";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { SettingField } from "@/components/adminV2/SettingField";
import { useRead } from "@/components/adminV2/useRead";
import { adminTabPath } from "@/services/adminNavigation";
import type { ExperienceOrchestrationVersion } from "@/services/experienceOrchestration";
import { gmField } from "./gmFields";
import type { SharedGmDraft } from "./useSharedGmDraft";

type Status = ExperienceOrchestrationVersion["status"];
const STATUS: Record<Status, string> = { draft: "Brouillon", published: "En ligne", archived: "Archivée" };
const TONE: Record<Status, string> = { draft: " adm2-tag-watch", published: " adm2-tag-ok", archived: "" };
const games = (count: number | undefined) => (count === undefined ? "parties non lues" : `${count} ${count > 1 ? "parties" : "partie"}`);

function useSessionCounts(ids: string) {
  return useRead(useCallback(() => countGmSessions(ids ? ids.split(" ") : []), [ids]));
}

/** What cannot be read is said, and nothing is lost: the page keeps what it already shows. */
export function VersionsError({ shared: { gm } }: { shared: SharedGmDraft }) {
  if (!gm.loadError) return null;
  return (
    <div role="alert" className="adm2-notice adm2-notice-bad">
      <p>Versions du Game Master non lues ({gm.loadError}). {gm.versions.length > 0 ? "Ce qui est affiché peut dater." : "Rien ne peut être modifié."}</p>
      <button type="button" className="adm2-button" onClick={() => gm.confirmLeave(() => void gm.load())}>Réessayer</button>
    </div>
  );
}

/** Which version plays, which one is open. `full`: with its name and what can be done with it (page Game Master). */
export function VersionCard({ shared, full = false, children }: { shared: SharedGmDraft; full?: boolean; children?: ReactNode }) {
  const { gm, form, locked, published, openDraft } = shared;
  const { versions, selected, saving, confirmLeave, latest } = gm;
  const counts = useSessionCounts(versions.map(({ id }) => id).join(" "));
  const count = (id: string) => (counts.value ? counts.value[id] ?? 0 : undefined);
  const status = selected?.status;

  if (!selected) {
    return gm.loadError ? null : (
      <section className="adm2-card adm2-line" aria-label="Version">
        <p><span className="adm2-tag">Aucune version publiée</span> Aucune version. Créez le premier brouillon.</p>
        <button type="button" className="adm2-button adm2-button-main" disabled={saving} onClick={() => void gm.createDraft(null)}>Créer le premier brouillon</button>
      </section>
    );
  }
  const newDraft = (label: string, main: boolean) => (
    <button type="button" className={`adm2-button${main ? " adm2-button-main" : ""}`} disabled={saving} onClick={() => confirmLeave(() => void latest.current.createDraft())}>{label}</button>
  );
  return (
    <section className="adm2-card" aria-label="Version">
      <div className="adm2-line">
        <div className="adm2-with-tip">
          {published ? <span className="adm2-tag adm2-tag-ok" title={`Publiée le ${gmDay(published.published_at)}`}>En ligne : version {published.version_number}</span> : <span className="adm2-tag adm2-tag-bad">Aucune version publiée</span>}
          <select className="adm2-input" style={{ width: "min(330px, 100%)" }} aria-label="Version affichée" value={selected.id} disabled={saving}
            onChange={(event) => {
              const version = versions.find(({ id }) => id === event.target.value);
              if (version) confirmLeave(() => gm.selectVersion(version));
            }}>
            {versions.map((version) => (
              <option key={version.id} value={version.id}>
                Version {version.version_number} · {version.name}, {STATUS[version.status].toLowerCase()}{counts.value ? `, ${games(count(version.id))}` : ""}
              </option>
            ))}
          </select>
          <span className={`adm2-tag${TONE[status!]}`}>{STATUS[status!]}</span>
          <span className="adm2-help" title={counts.error ?? undefined}>{counts.error ? "nombre de parties non lu" : counts.value ? games(count(selected.id)) : ""}</span>
          <HelpTip subject="Versions">
            Les réglages ne se modifient que dans un brouillon. Publier ne change jamais une partie déjà commencée : elle garde sa version. Une version archivée revient en créant un nouveau brouillon à partir d’elle.
          </HelpTip>
        </div>
        {full ? (
          <div className="adm2-actions">
            {status === "draft" ? <button type="button" className="adm2-button adm2-button-quiet" disabled={saving} onClick={() => confirmLeave(() => void latest.current.archive())}>Archiver</button> : null}
            {status === "archived" ? newDraft("Restaurer en brouillon", true) : newDraft("Nouveau brouillon", status === "published")}
            {status === "draft" ? <button type="button" className="adm2-button adm2-button-main" disabled={saving} onClick={() => confirmLeave(() => void latest.current.publish())}>Publier</button> : null}
          </div>
        ) : (
          <Link className="adm2-button" to={adminTabPath("gm-settings")}>{status === "draft" ? "Publier dans Game Master" : "Ouvrir Game Master"}</Link>
        )}
      </div>
      {locked ? (
        <div className="adm2-line adm2-version-locked">
          <p>{status === "published" ? "Version en ligne" : "Version archivée"} : lecture seule. {openDraft ? "Pour changer un réglage, ouvrez le brouillon." : "Pour changer un réglage, créez un brouillon : rien ne change pour les joueurs."}</p>
          {openDraft ? <button type="button" className="adm2-button" onClick={() => gm.selectVersion(openDraft)}>Ouvrir le brouillon {openDraft.version_number}</button>
            : full ? null : newDraft("Créer un brouillon", true)}
        </div>
      ) : null}
      {full ? <SettingField form={form} id="gm-version-name" path={gmField("gm-version-name").path} disabled={locked} /> : null}
      {full ? (
        <div className="adm2-version-lines">
          {children}
          <button type="button" className="adm2-button adm2-button-quiet" disabled={saving} onClick={() => confirmLeave(() => { void gm.load(); counts.reload(); })}>Actualiser</button>
        </div>
      ) : null}
    </section>
  );
}
