import { closedInGame } from "@/components/admin/characters/runtime/useCharacterActivation";
import type { Confirm } from "@/components/admin/unsaved/draftOptions";
import { comparedModels, downloadJson, GM_COMPARISON_CASES, GM_COMPARISON_PROMPTS, type GameMasterTrial, type GmComparisonReport, type GmTrialReport } from "@/components/admin/gm/useGameMasterTrial";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { SelectInput } from "@/components/adminV2/SettingField";
import { displayNameForCharacter } from "@/services/characterRegistry";
import { GM_MIN_MAX_TOKENS } from "@/services/gameMasterContract";
import { listLlmConfigModels } from "@/services/settingsService";
import { SETTING_CHARACTERS } from "@/services/characterSettings";
import type { RuntimeCharacter } from "@/types";

const CHARACTERS = SETTING_CHARACTERS.map((value) => ({ value, label: `${displayNameForCharacter(value)}${closedInGame(value) ? " (inactif)" : ""}`, disabled: closedInGame(value) }));
const PROMPTS: Record<string, string> = { baseline: "Consignes du code", draft: "Brouillon" };
const CASES: Record<string, string> = { confiance: "Confiance", "autre-personnage": "Autre personnage", statut: "Faux statut" };
const STATES: Record<string, string> = { executed: "Exécuté", invalid: "Réponse invalide", failed: "Échoué", skipped: "Non lancé" };
const ms = (value: number | null) => (value === null ? "sans mesure" : `${value.toLocaleString("fr-CH")} ms`);
const modelName = (id: string) => listLlmConfigModels().find((model) => model.id === id)?.label ?? id;
const actionText = (action: GmTrialReport["produit"]["action"]) => (!action || action.type === "none" ? "Aucune" : JSON.stringify(action));

/** Tries the draft on written replies. Only real calls to the model: no game, nothing kept. */
export function TrialView({ trial, versionId, locked, confirm }: { trial: GameMasterTrial; versionId: string | null; locked: boolean; confirm: Confirm }) {
  const { testing, comparing, testVersion, comparisonVersion } = trial;
  // A result is only shown under the version it was made with, even when it arrives after a change of version.
  const testReport = testVersion?.id === versionId ? trial.testReport : null;
  const comparisonReport = comparisonVersion?.id === versionId ? trial.comparisonReport : null;
  const elsewhere = [...new Set([testVersion, comparisonVersion].flatMap((version) => (version && version.id !== versionId ? [version.version_number] : [])))];
  if (locked) return <p className="adm2-notice adm2-notice-plain">Les essais se font sur un brouillon. Ouvrez-en un, ou créez-le depuis cette version.</p>;

  const models = comparedModels(trial.testModel);
  const calls = models.length * GM_COMPARISON_PROMPTS.length * GM_COMPARISON_CASES.length;
  const ask = async (title: string, text: string, run: () => Promise<void>) => { if (await confirm({ title, text, action: "Lancer" })) await run(); };
  return (
    <>
      <section className="adm2-card" aria-label="Essai">
        <div className="adm2-card-head">
          <h2>Essayer sans partie</h2>
          <HelpTip subject="Essayer sans partie">L’essai prend les réglages affichés, même non enregistrés. La réponse garde toujours au moins {GM_MIN_MAX_TOKENS} jetons.</HelpTip>
        </div>
        <p className="adm2-help">Sans effet réel : ni mémoire, ni décision, ni événement. Chaque essai appelle le modèle, ce qui est payant.</p>
        <div className="adm2-filters">
          <label>Personnage
            <SelectInput value={trial.testCharacterKey} options={CHARACTERS} onChange={(value) => trial.setTestCharacterKey(value as RuntimeCharacter)} />
          </label>
          <label className="adm2-model">Modèle essayé
            <SelectInput value={trial.testModel} options={listLlmConfigModels().map(({ id, label }) => ({ value: id, label: `${label} · ${id}` }))} onChange={(value) => trial.setTestModel(String(value))} />
          </label>
        </div>
        <div className="adm2-trial">
          <label>Message du joueur<textarea className="adm2-input" rows={2} value={trial.testUser} onChange={(event) => trial.setTestUser(event.target.value)} /></label>
          <label>Réponse du personnage<textarea className="adm2-input" rows={2} value={trial.testCharacter} onChange={(event) => trial.setTestCharacter(event.target.value)} /></label>
          <label>Décision attendue<input className="adm2-input" type="text" value={trial.testExpected} onChange={(event) => trial.setTestExpected(event.target.value)} /></label>
        </div>
        <div className="adm2-actions">
          <button type="button" className="adm2-button adm2-button-main" disabled={testing || comparing}
            onClick={() => void ask("Lancer l’essai ?", `1 appel payant à ${modelName(trial.testModel)}.`, trial.testDraft)}>
            {testing ? "Essai en cours…" : "Comparer attendu et produit"}
          </button>
          <button type="button" className="adm2-button" disabled={testing || comparing}
            onClick={() => void ask("Lancer la comparaison fixe ?", `${calls} appels payants, l’un après l’autre : ${models.map(modelName).join(" et ")}, avec les consignes du code puis le brouillon, sur ${GM_COMPARISON_CASES.length} cas.`, trial.compareGMModels)}>
            {comparing ? "Comparaison en cours…" : `Comparaison fixe (${GM_COMPARISON_CASES.length} cas)`}
          </button>
          {comparisonReport ? <button type="button" className="adm2-button adm2-button-quiet" onClick={() => downloadJson(comparisonReport)}>Exporter la comparaison (JSON)</button> : null}
        </div>
      </section>
      {elsewhere.length > 0 ? <p className="adm2-notice adm2-notice-plain">Des résultats d’essai sont gardés pour la version {elsewhere.join(" et la version ")} : ouvrez-la pour les voir.</p> : null}
      {testReport ? <TrialResult report={testReport} /> : null}
      {comparisonReport ? <Comparison report={comparisonReport} /> : null}
    </>
  );
}

function TrialResult({ report: { attendu, produit } }: { report: GmTrialReport }) {
  const labels = [...new Set(Object.values(produit.labels ?? {}).flat())].join(", ");
  const rows: Array<[string, string]> = [
    ["Attendu", attendu || "non précisé"],
    ["Conseil produit", produit.guidance || "aucun"],
    ["Action", actionText(produit.action)],
    ["Étiquettes", labels || "aucune"],
    ["Modèle", String(produit.model ?? "inconnu")],
    ["Version des consignes", String(produit.prompt_version ?? "inconnue")],
    ["Longueur maximale", produit.max_tokens === undefined ? "inconnue" : `${produit.max_tokens} jetons`],
  ];
  return (
    <section className="adm2-card" aria-label="Résultat de l’essai">
      <div className="adm2-card-head"><h2>Résultat de l’essai</h2></div>
      {produit.error ? <p role="alert" className="adm2-notice adm2-notice-bad">Erreur : {produit.error}</p> : null}
      <div className="adm2-table-scroll">
        <table className="adm2-table"><tbody>{rows.map(([name, value]) => <tr key={name}><th scope="row">{name}</th><td>{value}</td></tr>)}</tbody></table>
      </div>
    </section>
  );
}

function Comparison({ report: { summary, rows } }: { report: GmComparisonReport }) {
  return (
    <section className="adm2-card" aria-label="Comparaison fixe">
      <div className="adm2-card-head">
        <h2>Comparaison fixe</h2>
        <HelpTip subject="p50 et p95">p50 : la moitié des réponses arrivent avant ce temps. p95 : presque toutes. Avec trois cas par ligne, c’est une indication.</HelpTip>
      </div>
      <div className="adm2-table-scroll">
        <table className="adm2-table">
          <caption className="adm2-only-read">Résumé de la comparaison fixe</caption>
          <thead><tr>{["Modèle", "Consignes", "p50", "p95", "Exécutés", "Échoués", "JSON complet", "Longueur max."].map((title) => <th key={title} scope="col">{title}</th>)}</tr></thead>
          <tbody>
            {Object.entries(summary).map(([key, cell]) => {
              const [model, prompt] = key.split("::");
              return (
                <tr key={key}>
                  <th scope="row">{modelName(model)}</th><td>{PROMPTS[prompt] ?? prompt}</td><td>{ms(cell.p50_ms)}</td><td>{ms(cell.p95_ms)}</td>
                  <td>{cell.executed} sur {cell.samples}</td><td>{cell.failed > 0 ? <span className="adm2-tag adm2-tag-bad">{cell.failed}</span> : 0}</td><td>{cell.complete_json} sur {cell.samples}</td><td>{cell.effective_max_tokens.join(", ") || "inconnue"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <details className="adm2-changes">
        <summary>Voir les {rows.length} essais, cas par cas</summary>
        <div className="adm2-table-scroll">
          <table className="adm2-table">
            <caption className="adm2-only-read">Les trois cas, essai par essai</caption>
            <thead><tr>{["Modèle", "Consignes", "Cas", "Attendu", "Conseil produit", "Action", "Durée", "État"].map((title) => <th key={title} scope="col">{title}</th>)}</tr></thead>
            <tbody>
              {rows.map((row) => (
                <tr key={`${row.model}${row.prompt_variant}${row.case}`}>
                  <th scope="row">{modelName(row.model)}</th><td>{PROMPTS[row.prompt_variant] ?? row.prompt_variant}</td><td>{CASES[row.case] ?? row.case}</td><td>{row.expected}</td>
                  <td>{row.guidance || "aucun"}</td><td>{actionText(row.action)}</td><td>{ms(row.elapsed_ms)}</td>
                  <td>{STATES[row.execution_status ?? ""] ?? "inconnu"}{row.execution_status === "executed" ? "" : <small> {row.error ?? String(row.execution_reason ?? "")}</small>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
