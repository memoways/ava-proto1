import { Link } from "react-router-dom";
import { inRegistryOrder } from "@/components/admin/characters/characterOrder";
import type { SyncReport, useNotionSync } from "@/components/admin/frame/useNotionSync";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { SheetCheckCard } from "./SheetCheckCard";
import { useConfirm } from "@/components/adminV2/useConfirm";
import { adminV2TabPath } from "@/services/adminV2Menu";
import { formatSyncDate } from "@/services/characterSyncReport";
import { AVA_NOTION_DATABASES } from "@/services/ragService";

type Sync = ReturnType<typeof useNotionSync>;

const PAID = "Le calcul des souvenirs est payant.";
const SHEETS = "Les corrections faites ici dans les fiches de cet environnement sont perdues.";
const SHARED = "Les souvenirs sont partagés avec la production.";
/** The function removes the videos whose page is no longer « En ligne », and videos have no environment. */
const VIDEOS = "Les vidéos sont relues aussi, pour tous les environnements : celles qui ne sont plus « En ligne » dans Notion sortent du jeu, production comprise.";
const ACTIONS: Array<{ id: string; label: string; text: string; question: string; warning: string; run: Parameters<Sync["triggerSync"]>[0] }> = [
  {
    id: "memories", label: "Mettre à jour les souvenirs", run: { mode: "rag_only" },
    text: "Relit le corps des pages. Les fiches ne changent pas.",
    question: "Mettre à jour les souvenirs ?",
    warning: `Les souvenirs de chaque personnage sont remplacés par ceux de Notion. Les fiches ne changent pas. ${SHARED} ${VIDEOS} ${PAID}`,
  },
  {
    id: "all", label: "Tout mettre à jour", run: { mode: "full" },
    text: "Souvenirs, fiches et situation actuelle de tous les personnages d’un coup.",
    question: "Tout mettre à jour depuis Notion ?",
    warning: `Les souvenirs et les fiches de tous les personnages sont remplacés par les textes de Notion. ${SHEETS} ${SHARED} ${VIDEOS} ${PAID}`,
  },
  {
    id: "rebuild", label: "Reconstruire les souvenirs", run: { wipeAll: true, mode: "full" },
    text: "Remplace les souvenirs personnage par personnage, sans interruption. Les fiches sont remplacées aussi.",
    question: "Reconstruire les souvenirs ?",
    warning: `Les souvenirs sont remplacés personnage par personnage, sans interruption. Les fiches de tous les personnages sont remplacées aussi. ${SHEETS} ${SHARED} ${VIDEOS} ${PAID}`,
  },
];

const number = (value: number | undefined) => (value ?? 0).toLocaleString("fr-CH");
const whole = (value: number | undefined) => (value === undefined ? "inconnu" : number(value));

/** « Synchro Notion » of the new admin. The frame keeps the synchronisation, so its report survives a change of page. */
export default function NotionSyncPage({ syncing, syncReport, triggerSync, sheetCheck }: Sync) {
  const { confirm, dialog } = useConfirm();
  const launch = async ({ question, warning, label, run }: (typeof ACTIONS)[number]) => {
    if (await confirm({ title: question, text: warning, action: label })) await triggerSync(run);
  };
  return (
    <div className="adm2-stack" data-testid="notion-sync-page">
      {dialog}
      <section className="adm2-card" aria-label="Mettre à jour depuis Notion">
        <div className="adm2-card-head">
          <h2>Mettre à jour depuis Notion</h2>
          <HelpTip subject="Mettre à jour depuis Notion">
            Lecture seule dans Notion : la base Caractères n’est jamais modifiée d’ici. Seules les fiches à l’état « En cours » sont lues. Chaque mise à jour relit aussi les fiches des vidéos.
            Pour changer de modèle de recherche, préparez un autre index dans la page Souvenirs.
          </HelpTip>
        </div>
        <p className="adm2-help adm2-with-tip">
          Base utilisée : Caractères AVA (seule source).
          <HelpTip subject="Base utilisée">Identifiant de la base dans Notion : {AVA_NOTION_DATABASES.characters}</HelpTip>
        </p>
        <ul className="adm2-items">
          {ACTIONS.map((action) => (
            <li key={action.id}><div className="adm2-line">
              <div><strong>{action.label}</strong><p className="adm2-help">{action.text}</p></div>
              <button type="button" className={`adm2-button${action.id === "memories" ? " adm2-button-main" : ""}`} aria-label={action.label} disabled={syncing} onClick={() => void launch(action)}>
                {syncing ? "En cours…" : "Lancer"}
              </button>
            </div></li>
          ))}
        </ul>
        <p className="adm2-help">Les répliques de référence se synchronisent à part, dans <Link className="adm2-link" to={adminV2TabPath("character-lines")}>Répliques</Link>.</p>
      </section>
      {syncing ? <p className="adm2-notice adm2-notice-plain" role="status"><strong>Synchronisation en cours.</strong> Comptez jusqu’à 3 minutes. Vous pouvez changer de page dans l’admin, mais ne la fermez pas.</p> : null}
      <SheetCheckCard {...sheetCheck} onRun={syncing ? undefined : () => void sheetCheck.run()} />
      {syncReport?.error ? <Failure message={syncReport.error} /> : syncReport ? <Report report={syncReport} /> : syncing ? null : (
        <section className="adm2-card" aria-label="Dernière synchronisation">
          <div className="adm2-card-head"><h2>Dernière synchronisation</h2></div>
          <p className="adm2-empty">Aucune synchronisation lancée depuis l’ouverture de l’admin. La date de chaque fiche est dans la page Fiches.</p>
        </section>
      )}
    </div>
  );
}

function Failure({ message }: { message: string }) {
  const late = message.startsWith("Timeout");
  return (
    <p className="adm2-notice adm2-notice-bad" role="alert">
      <strong>{late ? "Délai dépassé." : "Synchronisation échouée."}</strong>{" "}
      {late ? "Pas de réponse après 3 minutes. Le travail continue peut-être sur le serveur : attendez quelques minutes, puis refaites le contrôle des fiches avant de relancer." : message}
    </p>
  );
}

function Report({ report }: { report: SyncReport }) {
  const characters = inRegistryOrder(report.per_character ?? [], (character) => character.name).flatMap(({ key, name, item }) => (item ? [{ key, name, item }] : []));
  const errors = report.sync_errors ?? [];
  const warnings = report.mapping_warnings ?? [];
  const videoErrors = report.video_sync_errors ?? [];
  /** Only the memories were read: the counts of the sheet are zero without meaning anything. */
  const memoriesOnly = report.mode === "rag_only";
  return (
    <>
      {errors.length > 0 ? (
        <div className="adm2-notice adm2-notice-bad" role="alert">
          <p><strong>{errors.length} {errors.length > 1 ? "erreurs" : "erreur"} pendant la synchronisation.</strong> Les données concernées n’ont pas été mises à jour.</p>
          <ul className="adm2-notes">{errors.map((text, index) => <li key={index}>{text}</li>)}</ul>
        </div>
      ) : null}
      {warnings.length > 0 ? (
        <div className="adm2-notice" role="status">
          <p><strong>{warnings.length} {warnings.length > 1 ? "champs Notion non récupérés" : "champ Notion non récupéré"}.</strong></p>
          <ul className="adm2-notes">
            {warnings.map(({ character, expected_notion_property, reason, message }, index) => (
              <li key={index}><strong>{character || "Sans personnage"}</strong>, {expected_notion_property} : {reason === "property_missing" ? "propriété absente de Notion" : "propriété vide dans Notion"}. {message}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {videoErrors.length > 0 ? (
        <div className="adm2-notice adm2-notice-bad" role="alert">
          <p><strong>{videoErrors.length} {videoErrors.length > 1 ? "vidéos non mises" : "vidéo non mise"} à jour.</strong></p>
          <ul className="adm2-notes">{videoErrors.map(({ title, error }, index) => <li key={index}>{title} : {error}</li>)}</ul>
        </div>
      ) : null}
      <section className="adm2-card" aria-label="Dernière synchronisation">
        <div className="adm2-card-head">
          <h2>Dernière synchronisation</h2>
          <span className={`adm2-tag ${errors.length > 0 ? "adm2-tag-bad" : warnings.length > 0 || videoErrors.length > 0 ? "adm2-tag-watch" : "adm2-tag-ok"}`}>{errors.length > 0 ? "Partielle" : warnings.length > 0 || videoErrors.length > 0 ? "Terminée, à vérifier" : "Terminée"}</span>
          <span className="adm2-help adm2-push">{report.synced_at ? formatSyncDate(report.synced_at) : ""}</span>
        </div>
        <p className="adm2-help">
          {memoriesOnly ? "Souvenirs seulement" : "Souvenirs et fiches"}
          {report.wiped_all ? ", index reconstruit" : ""}{report.in_place_profile_refresh ? ", remplacement personnage par personnage" : ""}{report.rag_profile ? `, index ${report.rag_profile}` : ""}.
        </p>
        {characters.length === 0 ? <p className="adm2-empty">Aucun personnage mis à jour.</p> : (
          <div className="adm2-table-scroll">
            <table className="adm2-table">
              <thead>
                <tr>
                  <th scope="col">Personnage</th><th scope="col">Page Notion</th><th scope="col" className="adm2-number">Texte de la page</th>
                  <th scope="col" className="adm2-number">Souvenirs</th><th scope="col" className="adm2-number">Champs remplis</th><th scope="col" className="adm2-number">Situation actuelle</th>
                </tr>
              </thead>
              <tbody>
                {characters.map(({ key, name, item }) => (
                  <tr key={item.id}>
                    <th scope="row">{name || key}</th>
                    <td>{item.name}</td>
                    <td className="adm2-number">{number(item.page_chars)} caractères</td>
                    <td className="adm2-number">{number(item.chunks_created)}</td>
                    <td className="adm2-number">{memoriesOnly ? "non concerné" : number(item.prompt_fields_filled)}</td>
                    <td className="adm2-number">{memoriesOnly ? "non concerné" : `${number(item.summary_chars)} caractères`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <ul className="adm2-lines">
          <li>Total des souvenirs en base : <strong>{whole(report.total_embeddings_in_db)}</strong></li>
          <li>Durée : <strong>{report.latency_ms === undefined ? "inconnue" : `${(report.latency_ms / 1000).toLocaleString("fr-CH", { maximumFractionDigits: 1 })} s`}</strong></li>
          <li>Personnages traités : <strong>{whole(report.characters_synced)}</strong></li>
          {report.videos_synced === undefined ? null : <li>Fiches vidéo relues : <strong>{number(report.videos_synced)}</strong></li>}
        </ul>
      </section>
    </>
  );
}
