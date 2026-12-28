import type { SheetCheckState } from "@/components/admin/characters/sheets/useSheetCheck";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { SHEET_CHECK_VERDICT, type SheetCheckStatus } from "@/services/characterSheetCheck";

const TAG: Record<SheetCheckStatus, string> = { ok: "adm2-tag-ok", watch: "adm2-tag-watch", blocked: "adm2-tag-bad", unknown: "adm2-tag-watch" };
const number = (value: number) => value.toLocaleString("fr-CH");

/** Can each character still answer with its present sheet? `onRun`: the person may ask for it again. */
export function SheetCheckCard({ checks, checking, onRun }: Pick<SheetCheckState, "checks" | "checking"> & { onRun?: () => void }) {
  const blocked = checks?.some((check) => check.status === "blocked");
  return (
    <section className="adm2-card" aria-label="Contrôle des fiches" aria-busy={checking}>
      <div className="adm2-card-head">
        <h2>Contrôle des fiches</h2>
        <HelpTip subject="Contrôle des fiches">
          Prépare une longue réplique de chaque personnage comme le jeu, avec la fiche en place dans cet environnement. Rien n’est envoyé à un modèle, rien n’est écrit. Le contrôle se lance seul après chaque synchronisation et chaque enregistrement.
        </HelpTip>
        {onRun ? <button type="button" className="adm2-button adm2-push" disabled={checking} onClick={onRun}>{checking ? "Contrôle en cours…" : "Contrôler maintenant"}</button> : null}
      </div>
      {blocked ? <p className="adm2-notice adm2-notice-bad" role="alert"><strong>Ne lancez pas de partie dans cet environnement avant d’avoir corrigé.</strong> Un personnage ne dirait que des phrases de secours.</p> : null}
      {!checks ? (checking ? <p className="adm2-help" role="status">Contrôle en cours…</p> : <p className="adm2-empty">Pas encore de contrôle depuis l’ouverture de l’admin.</p>) : (
        <ul className="adm2-lines">
          {checks.map(({ key, name, status, notes, requestChars, maxChars }) => (
            <li key={key}>
              <p><strong>{name}</strong> <span className={`adm2-tag ${TAG[status]}`}>{SHEET_CHECK_VERDICT[status]}</span></p>
              {notes.map((note) => <p key={note}>{note}</p>)}
              {requestChars === null ? null : <p className="adm2-help">Demande la plus longue : {number(requestChars)} caractères, {number(maxChars)} acceptés.</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
