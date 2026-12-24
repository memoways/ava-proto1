import type { Confirm } from "@/components/admin/unsaved/draftOptions";
import { useNotionVideoSyncStrict } from "@/components/admin/video/useNotionVideoSync";
import { Fold } from "@/components/adminV2/Levels";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { moment, plural } from "./videoWords";

/** Import of the Notion base « Vidéos AVA » and its last runs. */
export function SyncCard({ onSynced, confirm }: { onSynced: () => Promise<void> | void; confirm: Confirm }) {
  const { history, historyError, last, syncing, runSync } = useNotionVideoSyncStrict(onSynced);

  async function start() {
    if (await confirm({
      title: "Synchroniser les vidéos avec Notion ?",
      text: "Chaque vidéo reprend le contenu de sa fiche Notion. Les vidéos dont l’État n’est pas « En ligne » sont retirées du jeu. La liste est partagée avec la production : les joueurs voient le résultat tout de suite.",
      action: "Synchroniser",
    })) await runSync();
  }

  return (
    <section className="adm2-card" aria-label="Synchronisation Notion" data-testid="notion-video-sync">
      <div className="adm2-card-head">
        <h2>Synchronisation Notion</h2>
        <HelpTip subject="Synchronisation Notion">
          Importe la base « Vidéos AVA ». Seules les vidéos dont l’État est « En ligne » sont publiées ; les autres sont retirées.
        </HelpTip>
        <span className="adm2-tag adm2-tag-shared">Partagé avec la production</span>
        <button type="button" className="adm2-button adm2-push" disabled={syncing} onClick={() => void start()}>
          {syncing ? "Synchronisation…" : "Synchroniser avec Notion"}
        </button>
      </div>
      {historyError ? <p role="alert" className="adm2-help">Historique non lu ({historyError}) : la dernière synchronisation n’est pas connue.</p>
        : !history ? <p className="adm2-help">Lecture de l’historique…</p>
        : last ? (
          <>
            <p className="adm2-help" role="status">
              Dernier sync lancé depuis cet environnement : <strong>{moment(last.at)}</strong> · {last.synced} en ligne · {plural(last.skipped, "ignorée")} (État ≠ En ligne) · {last.missingMedia} sans média
              {last.errors.length > 0 ? <> · <span className="adm2-tag adm2-tag-bad">{plural(last.errors.length, "erreur")}</span></> : null}
            </p>
            <p className="adm2-help">La liste est partagée : un sync lancé ailleurs l’a peut-être changée depuis.</p>
            <Fold title="3 derniers syncs d’ici" note="Ce qui a changé de l’un à l’autre">
              <ul className="adm2-items">
                {history.map((run) => (
                  <li key={run.at}>
                    <span className="adm2-item-name"><strong>{moment(run.at)}</strong> {run.synced} en ligne · {plural(run.skipped, "ignorée")} · {(run.latencyMs / 1000).toLocaleString("fr-CH", { maximumFractionDigits: 1 })} s</span>
                    {run.added.length > 0 ? <span>+ Ajoutées : {run.added.join(", ")}</span> : null}
                    {run.removed.length > 0 ? <span>− Retirées : {run.removed.join(", ")}</span> : null}
                    {run.added.length === 0 && run.removed.length === 0 ? <span className="adm2-help">Aucun changement relevé</span> : null}
                    {run.errors.length > 0 ? <span className="adm2-text-source"><span className="adm2-tag adm2-tag-bad">Erreurs</span> {run.errors.join(" · ")}</span> : null}
                  </li>
                ))}
              </ul>
            </Fold>
          </>
        ) : <p className="adm2-help">Aucun sync lancé depuis cet environnement. La liste est partagée : un sync a pu être lancé ailleurs.</p>}
    </section>
  );
}
