import { HelpTip } from "@/components/adminV2/HelpTip";
import { SettingField } from "@/components/adminV2/SettingField";
import type { SettingForm } from "@/components/adminV2/settingForm";
import { DEFAULT_SCORE_WEIGHTS, EVAL_SCORE_CRITERIA, describeCanonCap, describeCriterion, type EvalScoreWeights } from "@/services/evalJudgeScoring";
import type { Judge } from "./scoringWords";

type SettingId = Parameters<typeof SettingField>[0]["id"];
const IDS: Record<keyof EvalScoreWeights, SettingId> = {
  gold_fidelity: "traces-eval-poids-gold-fidelity",
  must_include: "traces-eval-poids-must-include",
  must_not: "traces-eval-poids-must-not",
  tone: "traces-eval-poids-tone",
  length: "traces-eval-poids-length",
  character_voice: "traces-eval-poids-character-voice",
  speech_quality: "traces-eval-poids-speech-quality",
  not_meta: "traces-eval-poids-not-meta",
  lived_impact: "traces-eval-poids-lived-impact",
  canon_timeline: "traces-eval-poids-canon-timeline",
  distinct_voice: "traces-eval-poids-distinct-voice",
};

/** Step 3: what counts in the note. */
export function ScoringGrid({ judge, form }: { judge: Judge; form: SettingForm }) {
  const { weights, characterFilter } = judge;
  const total = EVAL_SCORE_CRITERIA.reduce((sum, { key }) => sum + weights[key], 0);
  const character = characterFilter === "all" ? null : characterFilter === "max" ? "Max" : "Emma";
  const advised = EVAL_SCORE_CRITERIA.every(({ key }) => weights[key] === DEFAULT_SCORE_WEIGHTS[key]);
  return (
    <section className="adm2-card adm2-stack" aria-labelledby="scoring-grid" data-testid="scoring-grid">
      <div>
        <div className="adm2-card-head">
          <h2 id="scoring-grid">Ce qui compte dans la note</h2>
          <HelpTip subject="La grille">Le juge note onze critères de 0 à 5. La note sur 10 est leur moyenne, pesée par ces curseurs. Un ancien test garde sa note sur les critères qu’il contient. {describeCanonCap().replace("plafond canon", "Contredire la fiche plafonne la note").replace(/canon_timeline/g, "« Canon et timeline »")}.</HelpTip>
          <button type="button" className="adm2-button adm2-push" disabled={advised} onClick={() => judge.setWeights({ ...DEFAULT_SCORE_WEIGHTS })}>Revenir aux poids conseillés</button>
        </div>
        <p className="adm2-help">Changer un poids recalcule tout de suite les résultats affichés, sans relancer de test et sans coût.</p>
      </div>
      {total <= 0 ? <p className="adm2-notice adm2-notice-bad" role="alert">Tous les poids sont à zéro : toutes les notes valent 0.</p> : null}
      <div>
        {EVAL_SCORE_CRITERIA.map(({ key, description }) => (
          <div key={key} className="adm2-trace-weight">
            <SettingField form={form} id={IDS[key]} path={[key]} />
            <p className="adm2-help">{total > 0 ? Math.round((weights[key] / total) * 100) : 0} % de la note. {describeCriterion(description, character)}</p>
          </div>
        ))}
      </div>
      <p className="adm2-notice adm2-notice-plain"><strong>Exemple de calcul.</strong> Une réponse respecte les interdits (5 sur 5) et sonne juste (4 sur 5), mais oublie un fait exigé (2 sur 5). Elle est bien notée si « interdits respectés » et « voix du personnage » pèsent lourd, moyennement si « éléments exigés » domine.</p>
    </section>
  );
}
