import { useEffect, useMemo, useRef } from "react";
import { renderRichSections, RICH_V2_CONVERSATION_CONTRACT } from "@/agents/maxRichPromptCompiler";
import { SheetCheckCard } from "./SheetCheckCard";
import { useCharacterSheet } from "@/components/admin/characters/sheets/useCharacterSheet";
import { useConfirmLeave } from "@/components/admin/unsaved/context";
import type { Confirm } from "@/components/admin/unsaved/draftOptions";
import { ChangesInBar } from "@/components/adminV2/ChangesInBar";
import { settingFact } from "@/components/adminV2/facts";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { Fold } from "@/components/adminV2/Levels";
import { SettingField } from "@/components/adminV2/SettingField";
import { useFieldNames, useSettingForm, type SettingForm } from "@/components/adminV2/settingForm";
import { useHoldPage } from "@/components/adminV2/useHoldPage";
import { CHARACTER_PROMPT_FIELDS, type CharacterPrompt } from "@/services/characterPromptService";
import { formatSyncDate } from "@/services/characterSyncReport";
import { count, factOf, SHEET_GUARDS } from "./SheetsGuards";

type Sheet = ReturnType<typeof useCharacterSheet>;

const signed = (value: number) => `${value > 0 ? "+" : ""}${count(value)}`;
const FIELDS = CHARACTER_PROMPT_FIELDS.map(({ key }) => ({ key, id: factOf(key) }));
/** Name of a compared field; « Situation actuelle » is not a setting. */
const fieldName = (key: string, label: string) => (FIELDS.some((field) => field.key === key) ? settingFact(factOf(key)).label : label.replace(" (résumé)", ""));
const showText = (value: unknown) => `${count(String(value ?? "").length)} caractères`;
const NOTHING: Partial<CharacterPrompt> = {};

interface Props {
  characterId: string;
  name: string;
  confirm: Confirm;
  /** The sheet was read again after a save or a synchronisation. */
  onReloaded: () => void;
}

/** The sheet of one character. */
export function SheetsEditor({ characterId, name, confirm, onReloaded }: Props) {
  const guards = useMemo(() => ({ ...SHEET_GUARDS, confirm }), [confirm]);
  const sheet = useCharacterSheet(characterId, name, guards);
  const { prompt, draft, setDraft, loading, loadError, reload, resyncing, handleResync, legacyPrompt, savedLegacyPrompt, setLegacyPrompt } = sheet;
  const confirmLeave = useConfirmLeave();
  // Both replace the fields with what was read.
  useHoldPage(resyncing || (loading && prompt !== null));
  const names = useFieldNames();
  const form = useSettingForm<Partial<CharacterPrompt>>({ value: prompt ? draft : NOTHING, saved: prompt ?? NOTHING, setValue: setDraft, names });
  const legacy = useMemo(() => ({ value: { system_prompt: legacyPrompt }, saved: { system_prompt: savedLegacyPrompt } }), [legacyPrompt, savedLegacyPrompt]);
  const legacyNames = useFieldNames();
  const legacyForm = useSettingForm({ ...legacy, setValue: (update) => setLegacyPrompt(update(legacy.value).system_prompt), names: legacyNames });

  const seen = useRef<CharacterPrompt | null>(null);
  useEffect(() => {
    if (!prompt) return;
    if (seen.current && seen.current !== prompt) onReloaded();
    seen.current = prompt;
  }, [prompt, onReloaded]);

  const failed = loadError ? (
    <div className="adm2-notice adm2-notice-bad" role="alert">
      <p><strong>Fiche de {name} non lue.</strong> {loadError}</p>
      <button type="button" className="adm2-button" onClick={() => (sheet.hasChanges ? confirmLeave(reload) : reload())}>Réessayer</button>
    </div>
  ) : null;
  const resync = <button type="button" className="adm2-button" disabled={resyncing || loading} onClick={() => void handleResync()}>{resyncing ? "Relecture en cours…" : "Relire dans Notion"}</button>;

  if (!prompt) {
    return (
      <div className="adm2-stack">
        {failed}
        <Problems sheet={sheet} />
        {loading ? <p className="adm2-help" role="status">Chargement…</p> : failed ? null : (
          <section className="adm2-card" aria-label={`Fiche de ${name}`}>
            <div className="adm2-card-head"><h2>Fiche de {name}</h2></div>
            <p className="adm2-empty">Ce personnage n’a pas encore de textes. Remplissez sa fiche dans Notion, à l’état « En cours », puis relisez-la ici.</p>
            {resync}
          </section>
        )}
      </div>
    );
  }
  return (
    <div className="adm2-stack" data-testid={`sheet-${characterId}`}>
      <ChangesInBar form={form} />
      <ChangesInBar form={legacyForm} />
      {failed}
      <Problems sheet={sheet} />
      <Conflicts sheet={sheet} form={form} />
      <section className="adm2-card" aria-label="Synchronisation avec Notion">
        <div className="adm2-card-head">
          <h2>Synchronisation avec Notion</h2>
          <span className="adm2-help">Dernière modification : {formatSyncDate(prompt.updated_at)}</span>
          <span className="adm2-push">{resync}</span>
        </div>
        <Comparison sheet={sheet} />
      </section>
      <p className="adm2-notice">
        <strong>Une correction faite ici est provisoire.</strong> Ces textes sont envoyés au personnage à chaque réplique. La prochaine synchronisation les remplace par ceux de Notion.
      </p>
      <div className="adm2-cards">
        {FIELDS.map(({ key, id }) => (
          <section key={key} className="adm2-card" aria-label={settingFact(id).label}>
            <SettingField form={form} id={id} path={[key]} of={name} rows={6} show={showText} placeholder="Vide dans la fiche" />
          </section>
        ))}
      </div>
      <div>
        <Fold title="Lu dans Notion, non modifiable ici" note="situation, états de parole, relation"><ReadOnly sheet={sheet} prompt={prompt} /></Fold>
        <Fold title="Voir ce que la fiche devient" note="2 aperçus"><Previews sheet={sheet} /></Fold>
        <Fold title="Ancien texte de secours" count={1} changed={legacyForm.changes().length}>
          <section className="adm2-card" aria-label="Ancien texte de secours">
            <p className="adm2-help">
              Le jeu ne lit plus ce texte, quelle que soit la variante choisie. Il est gardé comme copie de secours, la même dans tous les environnements.
            </p>
            <SettingField form={legacyForm} id="personnages-ancien-prompt" path={["system_prompt"]} of={name} rows={10} show={showText} />
            <div className="adm2-line">
              <span className="adm2-help">{count(legacyPrompt.length)} caractères</span>
              <button type="button" className="adm2-button" disabled={sheet.savingLegacy || legacyPrompt === savedLegacyPrompt} onClick={() => void sheet.handleSaveLegacy()}>
                {sheet.savingLegacy ? "Enregistrement…" : "Enregistrer l’ancien texte"}
              </button>
            </div>
          </section>
        </Fold>
      </div>
    </div>
  );
}

/** Their text, next to ours that stays in the field. */
function Conflicts({ sheet: { conflicts, prompt }, form }: { sheet: Sheet; form: SettingForm }) {
  const open = conflicts.filter((key) => form.changed([key]));
  if (!prompt || open.length === 0) return null;
  return (
    <section className="adm2-notice adm2-notice-bad" role="alert" aria-label="Modifié par quelqu’un d’autre">
      <p><strong>Quelqu’un d’autre a changé {open.length > 1 ? "ces textes" : "ce texte"} pendant votre saisie.</strong> Rien n’est enregistré. Enregistrez de nouveau pour garder le vôtre, ou reprenez le sien.</p>
      {open.map((key) => {
        const { label } = settingFact(factOf(key));
        return (
          <div key={key} className="adm2-stack">
            <p><strong>{label}</strong> : {count(String(prompt[key] ?? "").length)} caractères chez l’autre personne, {count(String(form.get([key]) ?? "").length)} chez vous.</p>
            <p className="adm2-help">Son texte</p>
            <pre className="adm2-pre">{String(prompt[key] ?? "") || "Vide"}</pre>
            <p className="adm2-help">Votre texte</p>
            <pre className="adm2-pre">{String(form.get([key]) ?? "") || "Vide"}</pre>
            <div><button type="button" className="adm2-button" aria-label={`Reprendre son texte : ${label}`} onClick={() => form.undo([key])}>Reprendre son texte</button></div>
          </div>
        );
      })}
    </section>
  );
}

function Problems({ sheet: { syncErrors, mappingWarnings, sheetCheck } }: { sheet: Sheet }) {
  return (
    <>
      {sheetCheck.checks || sheetCheck.checking ? <SheetCheckCard {...sheetCheck} /> : null}
      {syncErrors.length > 0 ? (
        <div className="adm2-notice adm2-notice-bad" role="alert">
          <p><strong>La dernière relecture Notion a échoué.</strong> Les données n’ont pas été mises à jour.</p>
          <ul className="adm2-notes">{syncErrors.map((text, index) => <li key={index}>{text}</li>)}</ul>
        </div>
      ) : null}
      {mappingWarnings.length > 0 ? (
        <div className="adm2-notice" role="status">
          <p><strong>Champs Notion non récupérés à la dernière relecture.</strong></p>
          <ul className="adm2-notes">{mappingWarnings.map((text, index) => <li key={index}>{text}</li>)}</ul>
        </div>
      ) : null}
    </>
  );
}

/** What the last synchronisation changed, as seen from this browser. */
function Comparison({ sheet: { prompt, syncReport } }: { sheet: Sheet }) {
  if (!syncReport || syncReport.at !== (prompt?.updated_at || "")) {
    return <p className="adm2-help">Pas encore de comparaison : la version actuelle sert de référence. La prochaine synchronisation affichera ici le détail des champs modifiés.</p>;
  }
  const { changes, previousAt, at, totalBefore, totalAfter } = syncReport;
  if (changes.length === 0) return <p className="adm2-help">Aucun changement de contenu entre les deux versions ({formatSyncDate(previousAt)}, puis {formatSyncDate(at)}).</p>;
  return (
    <>
      <p className="adm2-help">Comparé à la version précédente vue ici ({formatSyncDate(previousAt)}) : {count(totalBefore)} → {count(totalAfter)} caractères ({signed(totalAfter - totalBefore)}).</p>
      <div className="adm2-table-scroll">
        <table className="adm2-table">
          <thead><tr><th scope="col">Champ modifié</th><th scope="col" className="adm2-number">Avant</th><th scope="col" className="adm2-number">Après</th><th scope="col" className="adm2-number">Écart</th></tr></thead>
          <tbody>
            {changes.map(({ key, label, before, after, delta }) => (
              <tr key={key}>
                <th scope="row">{fieldName(key, label)}</th>
                <td className="adm2-number">{count(before)}</td><td className="adm2-number">{count(after)}</td><td className="adm2-number">{signed(delta)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function ReadOnly({ sheet: { relationshipPreview }, prompt }: { sheet: Sheet; prompt: CharacterPrompt }) {
  const states = prompt.speech_states ?? [];
  return (
    <div className="adm2-thirds">
      <section className="adm2-card" aria-label="Situation actuelle">
        <div className="adm2-card-head">
          <h2>Situation actuelle</h2>
          <HelpTip subject="Situation actuelle">Copiée mot pour mot du champ Notion « Situation actuelle ». Le personnage la reçoit en tête de ses instructions, à chaque réplique.</HelpTip>
          <span className="adm2-help adm2-push">{count(prompt.situation_summary.length)} caractères</span>
        </div>
        {prompt.situation_summary
          ? <p className="adm2-text-source adm2-pre" tabIndex={0}>{prompt.situation_summary}</p>
          : <p className="adm2-help">Vide. Remplissez le champ Notion, puis relancez la synchronisation.</p>}
      </section>
      <section className="adm2-card" aria-label="États de parole">
        <div className="adm2-card-head">
          <h2>États de parole ({states.length})</h2>
          <HelpTip subject="États de parole">Lus à la synchronisation dans la liste « Tes états de parole » du champ Manière de parler.</HelpTip>
        </div>
        {states.length > 0
          ? <ul className="adm2-lines">{states.map((state) => <li key={state.name}><strong>{state.name}</strong> : {state.description}</li>)}</ul>
          : <p className="adm2-help">Aucun état trouvé. Vérifiez la liste dans Notion, puis relancez la synchronisation.</p>}
      </section>
      <section className="adm2-card" aria-label="Relation compilée">
        <div className="adm2-card-head">
          <h2>Relation compilée</h2>
          <HelpTip subject="Relation compilée">Construite depuis Dynamique de la conversation et Sujets sensibles. Le Game Master s’en sert pour suivre la confiance.</HelpTip>
          {relationshipPreview ? <span className="adm2-help adm2-push">{prompt.updated_at ? `version du ${formatSyncDate(prompt.updated_at)}` : "version inconnue"}</span> : null}
        </div>
        {relationshipPreview ? (
          <ul className="adm2-lines">
            <li>Conditions de sujet : <strong>{relationshipPreview.sensitiveTopics.length}</strong></li>
            <li>Signes d’ouverture : <strong>{relationshipPreview.openingSignals.length}</strong></li>
            <li>Signes de fermeture : <strong>{relationshipPreview.closingSignals.length}</strong></li>
          </ul>
        ) : null}
      </section>
    </div>
  );
}

function Previews({ sheet: { richPreview, preview, promptVariant } }: { sheet: Sheet }) {
  return (
    <div className="adm2-stack">
      {richPreview ? (
        <section className="adm2-card" aria-label="Noyau envoyé à chaque réplique">
          <div className="adm2-card-head">
            <h2>Noyau rich_v2</h2>
            <span className={`adm2-tag${promptVariant === "rich_v2" ? " adm2-tag-ok" : ""}`}>{promptVariant === "rich_v2" ? "Envoyé à chaque réplique" : `Non utilisé en ce moment (variante ${promptVariant})`}</span>
            <span className="adm2-help adm2-push">{count(richPreview.staticChars)} caractères</span>
          </div>
          <div className="adm2-table-scroll">
            <table className="adm2-table">
              <thead><tr><th scope="col">Partie</th><th scope="col" className="adm2-number">Dans la fiche</th><th scope="col" className="adm2-number">Envoyé</th><th scope="col">Sous-parties</th><th scope="col">Omis</th></tr></thead>
              <tbody>
                {richPreview.sections.map((section) => {
                  const omitted = section.subparts.filter((part) => !part.included);
                  return (
                    <tr key={section.key}>
                      <th scope="row">{section.title}</th>
                      <td className="adm2-number">{count(section.originalChars)}</td>
                      <td className="adm2-number">{count(section.includedChars)}</td>
                      <td>{section.subparts.length - omitted.length} sur {section.subparts.length}</td>
                      <td>{omitted.map((part) => part.label).join(", ") || "rien"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {richPreview.depthSelection ? <p className="adm2-help">Profondeur ancrée : {richPreview.depthSelection.level} ({richPreview.depthSelection.reason}). Niveaux représentés : {richPreview.depthSelection.levelsRepresented.join(", ")}.</p> : null}
          {richPreview.timelineEvents.length > 0 ? <p className="adm2-help">Chronologie retenue : {richPreview.timelineEvents.length} événements, aujourd’hui et hier en priorité.</p> : null}
          <pre className="adm2-text-source adm2-pre" tabIndex={0} aria-label="Texte du noyau">{`${renderRichSections(richPreview.sections)}\n\n${RICH_V2_CONVERSATION_CONTRACT}`}</pre>
        </section>
      ) : null}
      <section className="adm2-card" aria-label="Sections envoyées au personnage">
        <div className="adm2-card-head"><h2>Sections envoyées au personnage</h2></div>
        <pre className="adm2-text-source adm2-pre" tabIndex={0} aria-label="Texte des sections">{preview || "Aucune section remplie."}</pre>
      </section>
    </div>
  );
}
