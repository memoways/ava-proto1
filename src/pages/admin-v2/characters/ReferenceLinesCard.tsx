import { referenceReportTexts, referenceStatusText } from "@/components/admin/characters/useReferenceLines";
import { notionPageUrl } from "@/components/admin/video/videoLabels";
import { SettingField } from "@/components/adminV2/SettingField";
import { REFERENCE_LINES_NOTION_ID } from "@/services/characterReferenceLines";
import type { useReferenceCard } from "./useReferenceCard";

/** Switch and synchronisation of the lines that show each character how to say it. */
export function ReferenceLinesCard({ card: { form, lines, read }, busy, onSync }: { card: ReturnType<typeof useReferenceCard>; busy: boolean; onSync: () => void }) {
  const { status, statusError, report } = lines;
  return (
    <section className="adm2-card" aria-label="Répliques de référence">
      <div className="adm2-card-head">
        <h2>Répliques de référence</h2>
        <span className="adm2-tag adm2-push">Dès le prochain appel, sans version</span>
      </div>
      {read.error ? (
        <div role="alert" className="adm2-notice adm2-notice-bad">
          <p>Réglage non lu ({read.error}).</p>
          <button type="button" className="adm2-button" onClick={read.reload}>Réessayer</button>
        </div>
      ) : null}
      {read.value ? <SettingField form={form} id="personnages-repliques-reference" path={["enabled"]} /> : read.error ? null : <p className="adm2-help" role="status">Chargement…</p>}
      <div className="adm2-line">
        <span className="adm2-help">{statusError ? `Répliques en place non lues (${statusError}).` : status ? referenceStatusText(status) : ""}</span>
        <div className="adm2-actions">
          <a className="adm2-link" href={notionPageUrl(REFERENCE_LINES_NOTION_ID)} target="_blank" rel="noreferrer">Ouvrir la base dans Notion</a>
          <button type="button" className="adm2-button" disabled={busy} onClick={onSync}>{busy ? "Synchronisation…" : "Synchroniser les répliques"}</button>
        </div>
      </div>
      {report ? <ul className="adm2-notes">{referenceReportTexts(report).map((text) => <li key={text}>{text}</li>)}</ul> : null}
    </section>
  );
}
