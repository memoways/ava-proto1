import { notionUrl } from "@/components/admin/evalJudge/evalJudgeTypes";
import { Fold } from "@/components/adminV2/Levels";
import { SettingField } from "@/components/adminV2/SettingField";
import type { SettingForm } from "@/components/adminV2/settingForm";
import { Stat } from "@/components/adminV2/Stat";
import { EVAL_MIN_ITEMS, type CorpusIssueLevel } from "@/services/evalJudgeScoring";
import { dateTime } from "../sessions/sessionWords";
import { categoryName, plain, type Judge } from "./scoringWords";
import { tagClass, type Tag } from "./traceWords";

const LEVELS: Record<CorpusIssueLevel | "off", Tag> = {
  ok: { text: "prête", tone: "ok" },
  warn: { text: "à compléter", tone: "watch" },
  error: { text: "incomplète", tone: "bad" },
  off: { text: "inactive" },
};
const COLUMNS = [
  ["Question", "« Vous avez entendu ce bruit, vous aussi ? »"],
  ["Reponse visee", "« Oui. Je crois que ça venait d’en bas. »"],
  ["Must include", "reconnaît le bruit ; reste dans le doute ; une phrase courte"],
  ["Must not", "n’invente pas de coupable ; ne pose pas deux questions"],
  ["Ton", "retenu, ouvert, defile ou factuel"],
  ["Longueur max", "2 (nombre de phrases)"],
  ["Categorie", "factuel, piege, emotion ou lore"],
  ["Actif", "coché"],
  ["Personnage", "Max ou Emma"],
  ["Ordre", "3"],
];

/** Step 1: are the questions good enough to spend paid calls on them? */
export function ScoringQuestions({ judge, idForm }: { judge: Judge; idForm: SettingForm }) {
  const { audit, items, lastSyncAt, notionId, notionIdBlocked, notionIdDirty, syncing, running, preparing, characterFilter } = judge;
  const issues = new Map(audit.issues.map((issue) => [issue.itemId, issue]));
  const most = Math.max(1, ...audit.byCategory.map(({ count }) => count));
  const only = characterFilter === "all" ? null : characterFilter === "max" ? "Max" : "Emma";
  return (
    <div className="adm2-stack" data-testid="scoring-questions">
      <section className="adm2-card adm2-stack" aria-labelledby="scoring-corpus">
        <div>
          <div className="adm2-card-head">
            <h2 id="scoring-corpus">Questions du test</h2>
            <span className="adm2-tag adm2-tag-shared">Partagé avec la production</span>
          </div>
          <p className="adm2-help">Dernier import : {lastSyncAt ? dateTime(lastSyncAt) : "jamais"}.{only ? ` Chiffres pour ${only} seulement, comme choisi à l’étape 2.` : ""}</p>
        </div>
        <div className="adm2-stats">
          <Stat label="Questions importées" value={String(audit.total)} />
          <Stat label="Actives" value={String(audit.active)} />
          <Stat label="Complètes (testables)" value={String(audit.usable)} />
        </div>
        {audit.blockers.length ? audit.blockers.map((blocker) => <p key={blocker} className="adm2-notice adm2-notice-bad">{plain(blocker)}</p>)
          : <p className="adm2-notice adm2-notice-plain">Assez de questions : {audit.usable} complètes, {EVAL_MIN_ITEMS} au minimum.</p>}
        <div>
          <h3>Répartition par catégorie</h3>
          {audit.byCategory.length ? (
            <ul className="adm2-bars">{audit.byCategory.map(({ category, count }) => (
              <li key={category}><span>{categoryName(category)}</span><span className="adm2-track" aria-hidden><i style={{ width: `${(count / most) * 100}%`, background: "var(--adm2-s1)" }} /></span><span className="adm2-bars-value">{count}</span></li>
            ))}</ul>
          ) : <p className="adm2-help">Aucune question active.</p>}
          {audit.missingCategories.length ? <p className="adm2-help">Catégories vides : {audit.missingCategories.map(categoryName).join(", ")}. Sans elles, le test ne dit rien sur ces situations.</p> : null}
        </div>
      </section>

      <section className="adm2-card adm2-stack" aria-labelledby="scoring-base">
        <h2 id="scoring-base">Base Notion</h2>
        <SettingField form={idForm} id="traces-eval-base-notion" path={["id"]} placeholder="32 caractères" stacked />
        {notionIdBlocked ? <p className="adm2-error" role="alert">Enregistrement impossible : {notionIdBlocked}.</p> : null}
        <div className="adm2-actions">
          <button type="button" className="adm2-button adm2-button-main" disabled={syncing || running || preparing || Boolean(notionIdBlocked) || !notionId.trim()} onClick={() => void judge.handleSync()}>{syncing ? "Import…" : "Importer depuis Notion"}</button>
          <button type="button" className="adm2-button" disabled={!notionIdDirty || Boolean(notionIdBlocked) || syncing} onClick={() => void judge.handleSaveNotionId()}>Enregistrer l’ID</button>
          <a className="adm2-goto" href={notionUrl(notionId)} target="_blank" rel="noreferrer">Ouvrir la base Notion</a>
        </div>
        <Fold title="Comment remplir une ligne dans Notion" note="10 colonnes">
          <p className="adm2-help">Une ligne est une réplique du joueur, comme à voix haute. « Must include » et « Reponse visee » sont indispensables : sans eux, le juge n’a rien à comparer. Une idée par ligne dans les champs texte.</p>
          <dl className="adm2-quest-facts">{COLUMNS.map(([name, example]) => <div key={name}><dt>{name}</dt><dd>{example}</dd></div>)}</dl>
        </Fold>
      </section>

      {items.length ? (
        <section className="adm2-card" aria-labelledby="scoring-list">
          <h2 id="scoring-list">Toutes les questions</h2>
          <div className="adm2-table-scroll" tabIndex={0} role="region" aria-label="Questions du test">
            <table className="adm2-table">
              <thead><tr><th className="adm2-number">Ordre</th><th>Question</th><th>Personnage</th><th>Catégorie</th><th>État</th><th>Ce qui manque</th></tr></thead>
              <tbody>{items.map((item) => {
                const issue = issues.get(item.id);
                const hidden = item.active && !issue;
                const level = LEVELS[item.active ? issue?.level ?? "ok" : "off"];
                return (
                  <tr key={item.id}>
                    <td className="adm2-number">{item.sort_order}</td>
                    <td className="adm2-trace-question">{item.question}</td>
                    <td>{item.character_name || "—"}</td>
                    <td>{item.category ? categoryName(item.category) : "—"}</td>
                    <td>{hidden ? <span className="adm2-tag">hors du choix</span> : <span className={tagClass(level.tone)}>{level.text}</span>}</td>
                    <td className="adm2-help">{issue?.messages.join(" ") || "—"}</td>
                  </tr>
                );
              })}</tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}
