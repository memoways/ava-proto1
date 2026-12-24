import { downloadJson } from "@/components/admin/trials/memoryLab";
import type { MemoryLab } from "@/components/admin/trials/useMemoryLab";
import { HelpTip } from "@/components/adminV2/HelpTip";

/** The part of the exported comparison that is shown. */
interface Comparison {
  question: string;
  recent_context: string;
  character_id: string;
  rows: ReadonlyArray<{
    variant: "current" | "light" | "none"; variant_key?: string; latency_ms: number; server_latency_ms: number | null;
    retrieval_matches: number; final_matches: number; rerank_used: boolean; error: string | null; rerank_error: string | null;
  }>;
  summary: Record<string, { p50_ms: number | null; p95_ms: number | null }>;
}

const NAMES = { current: "Vos réglages", light: "Tri léger", none: "Sans tri" };
const DETAILS = { current: "ceux de l’essai", light: "mêmes candidats, tri rerank-2.5-lite", none: "ordre de ressemblance" };
const ms = (value: number | null) => (value === null ? "inconnue" : `${value.toLocaleString("fr-CH")} ms`);

export function MemoryComparison({ lab: { comparisonResult, characters } }: { lab: MemoryLab }) {
  const { question, recent_context, character_id, rows, summary } = comparisonResult as unknown as Comparison;
  const same = rows[0]?.variant_key !== undefined && rows[0].variant_key === rows.find(({ variant }) => variant === "light")?.variant_key;
  return (
    <section className="adm2-card" aria-label="Comparaison de 3 variantes">
      <div className="adm2-card-head">
        <h2>Comparaison de 3 variantes</h2>
        <HelpTip subject="Comparaison de 3 variantes">Une seule mesure par variante : la médiane et le tour lent valent donc cette mesure. Relancez plusieurs fois avant de conclure sur la vitesse.</HelpTip>
        <button type="button" className="adm2-button" onClick={() => downloadJson(comparisonResult)}>Exporter la comparaison (JSON)</button>
      </div>
      <p className="adm2-help">{characters.find(({ id }) => id === character_id)?.name ?? character_id} · « {question} »{recent_context ? " avec un contexte récent" : ""}</p>
      <div className="adm2-table-scroll">
        <table className="adm2-table">
          <thead>
            <tr>
              <th scope="col">Variante</th>
              {["Attente vue ici", "Attente serveur", "Candidats", "Gardés"].map((name) => <th key={name} scope="col" className="adm2-number">{name}</th>)}
              <th scope="col">Tri appliqué</th><th scope="col">Erreur</th><th scope="col" className="adm2-number">Médiane</th><th scope="col" className="adm2-number">Tour lent</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.variant}>
                <th scope="row" className="adm2-trial-variant">{NAMES[row.variant]}<small> {DETAILS[row.variant]}</small></th>
                <td className="adm2-number">{ms(row.latency_ms)}</td>
                <td className="adm2-number">{ms(row.server_latency_ms)}</td>
                <td className="adm2-number">{row.error ? "—" : row.retrieval_matches}</td>
                <td className="adm2-number">{row.error ? "—" : row.final_matches}</td>
                <td>{row.rerank_used ? "oui" : "non"}</td>
                <td>{row.error ?? (row.rerank_error ? `tri : ${row.rerank_error}` : "aucune")}</td>
                <td className="adm2-number">{ms(summary[row.variant]?.p50_ms ?? null)}</td>
                <td className="adm2-number">{ms(summary[row.variant]?.p95_ms ?? null)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="adm2-help">Une seule mesure par variante.{same ? " Vos réglages utilisent déjà le tri léger : les deux premières lignes font la même recherche." : ""}</p>
      <details className="adm2-changes">
        <summary>Noms techniques des variantes</summary>
        <ul>{rows.map((row) => <li key={row.variant}><span>{NAMES[row.variant]}</span><span className="adm2-mono">{row.variant_key ?? "inconnu"}</span></li>)}</ul>
      </details>
    </section>
  );
}
