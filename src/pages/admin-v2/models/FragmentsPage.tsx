import type { useEmbeddings } from "@/components/admin/frame/useEmbeddings";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { Segments } from "@/components/adminV2/Segments";

type Props = Omit<ReturnType<typeof useEmbeddings>, "loadEmbeddings">;
const number = (value: number) => value.toLocaleString("fr-CH");
const START = 120;

/** « Fragments »: the last texts put in the index, to read only. */
export default function FragmentsPage({ embeddings, selectedEmbedding, setSelectedEmbedding, embFilter, setEmbFilter, embReading }: Props) {
  const { done, error, total } = embReading;
  const sources = [...new Set(embeddings.map((row) => row.source_table))];
  const shown = embFilter === "all" ? embeddings : embeddings.filter((row) => row.source_table === embFilter);
  const count = (source: string) => embeddings.filter((row) => row.source_table === source).length;
  const chosen = selectedEmbedding;
  return (
    <div className="adm2-stack" data-testid="fragments-page">
      <p className="adm2-item-name">
        <span className="adm2-tag adm2-tag-shared">Partagé avec la production</span>
        <span>{error ? "Textes non lus" : !done ? "Lecture des textes…"
          : `${total === null ? "Nombre total non lu" : `${number(total)} ${total > 1 ? "textes" : "texte"} dans la base`}${total === null || total > embeddings.length ? `, les ${number(embeddings.length)} plus récents sont ici` : ""}.`}</span>
        <HelpTip subject="Textes de l’index">Les morceaux de fiches Notion où le jeu cherche les souvenirs, communs à tous les environnements. Un même texte y est une fois par index construit. Ils se changent dans Notion, puis avec la synchro. Ancien nom : « Embeddings ».</HelpTip>
      </p>
      {error ? <p role="alert" className="adm2-notice adm2-notice-bad">Textes non lus ({error}). Ce n’est pas un index vide : rechargez la page pour réessayer.</p>
        : !done ? null : embeddings.length === 0 ? <p className="adm2-empty">Aucun texte dans l’index.</p> : (
          <>
            <div><Segments label="Source" value={embFilter} onChange={setEmbFilter}
              options={[{ value: "all", label: `Tous (${embeddings.length})` }, ...sources.map((source) => ({ value: source, label: `${source} (${count(source)})` }))]} /></div>
            <div className="adm2-fragments">
              <ul className="adm2-fragments-list" aria-label="Textes de l’index" tabIndex={0}>
                {shown.map((row) => (
                  <li key={row.id}>
                    <button type="button" className="adm2-card adm2-pick" aria-pressed={chosen?.id === row.id} onClick={() => setSelectedEmbedding(row)}>
                      <span className="adm2-help"><span>{row.source_table}</span><span className="adm2-mono">{row.id.slice(0, 8)}</span></span>
                      <span>{row.content.length > START ? `${row.content.slice(0, START)}…` : row.content}</span>
                    </button>
                  </li>
                ))}
              </ul>
              <section className="adm2-card" aria-label="Détail du texte" aria-live="polite">
                <h2>Détail du texte</h2>
                {chosen ? (
                  <>
                    <dl className="adm2-facts">
                      <div><dt>Source</dt><dd>{chosen.source_table}</dd></div>
                      <div><dt>Identifiant de la source</dt><dd className="adm2-mono">{chosen.source_id.slice(0, 8)}</dd></div>
                      <div><dt>Créé</dt><dd>{chosen.created_at ? new Date(chosen.created_at).toLocaleString("fr-CH") : "Date inconnue"}</dd></div>
                      <div><dt>Longueur</dt><dd>{number(chosen.content.length)} caractères</dd></div>
                    </dl>
                    <p className="adm2-pre adm2-text-source" tabIndex={0}>{chosen.content}</p>
                  </>
                ) : <p className="adm2-empty">Choisissez un texte dans la liste pour le lire en entier.</p>}
              </section>
            </div>
          </>
        )}
    </div>
  );
}
