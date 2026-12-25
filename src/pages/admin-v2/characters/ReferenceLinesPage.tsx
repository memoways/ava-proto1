import { useId, useLayoutEffect, useState } from "react";
import { notionPageUrl } from "@/components/admin/video/videoLabels";
import { ChangesInBar } from "@/components/adminV2/ChangesInBar";
import { Fold } from "@/components/adminV2/Levels";
import type { SettingForm } from "@/components/adminV2/settingForm";
import { useConfirm } from "@/components/adminV2/useConfirm";
import { useHoldPage } from "@/components/adminV2/useHoldPage";
import { referenceBlocks, type ReferenceLine } from "@/services/characterReferenceLines";
import { AVA_CHARACTER_REGISTRY } from "@/services/characterRegistry";
import { joinForms } from "../call/joinForms";
import { ReferenceLinesCard } from "./ReferenceLinesCard";
import { count } from "./SheetsGuards";
import { useReferenceCard } from "./useReferenceCard";
import { useReferenceTexts } from "./useReferenceTexts";

const CHARACTERS = AVA_CHARACTER_REGISTRY.entries;
const HAS_LINES: readonly string[] = ["max", "emma"];
const linesText = (total: number) => (total === 0 ? "Pas de réplique" : `${total} ${total > 1 ? "répliques" : "réplique"}`);

/** « Personnages › Répliques »: the lines spoken by the author of each character, seen and corrected like the sheets. */
export default function ReferenceLinesPage() {
  const { confirm, dialog } = useConfirm();
  const card = useReferenceCard();
  const texts = useReferenceTexts();
  const { lines, form, read, refresh, conflicts } = texts;
  const [activeKey, setActiveKey] = useState<string>("max");
  const [busy, setBusy] = useState(false);
  // The synchronisation replaces the fields.
  useHoldPage(busy);

  async function sync() {
    if (texts.dirty && !await confirm({ title: "Synchroniser les répliques ?", text: "Vos corrections pas encore enregistrées seront perdues.", action: "Synchroniser" })) return;
    setBusy(true);
    try {
      if (await card.lines.sync()) await refresh();
    } catch {
      // The page then says that the lines could not be read.
      read.reload();
    } finally {
      setBusy(false);
    }
  }

  const of = (key: string) => lines.filter((line) => line.character === key);
  const active = CHARACTERS.find(({ key }) => key === activeKey) ?? CHARACTERS[0];
  const shown = of(active.key);
  const sent = referenceBlocks(shown.map(({ character, question, reply }) => ({ character_key: character, question, reply })));
  const preview = Object.values(sent)[0];
  const off = card.read.value && !card.lines.saved.enabled;

  return (
    <div className="adm2-stack" data-testid="lines-page">
      {dialog}
      <ChangesInBar form={joinForms([card.form, form])} />
      <ReferenceLinesCard card={card} busy={busy} onSync={() => void sync()} />
      {read.error ? (
        <div className="adm2-notice adm2-notice-bad" role="alert">
          <p><strong>Répliques non lues.</strong> {read.error}</p>
          <button type="button" className="adm2-button" onClick={read.reload}>Réessayer</button>
        </div>
      ) : null}
      {!read.value ? (read.error ? null : <p className="adm2-help" role="status">Chargement…</p>) : (
        <>
          <div className="adm2-stats" role="group" aria-label="Personnages">
            {CHARACTERS.map(({ key, displayName }) => (
              <button key={key} type="button" className="adm2-stat adm2-pick" aria-pressed={key === active.key} onClick={() => setActiveKey(key)}>
                <span className="adm2-item-name">
                  <span className="adm2-initial" aria-hidden>{displayName.charAt(0)}</span>
                  <strong>{displayName}</strong>
                  <span className={`adm2-tag${of(key).length > 0 ? " adm2-tag-ok" : ""}`}>{linesText(of(key).length)}</span>
                </span>
              </button>
            ))}
          </div>
          {shown.length === 0 ? (
            <p className="adm2-notice adm2-notice-plain">
              <strong>Aucune réplique de {active.displayName} ici.</strong> {HAS_LINES.includes(active.key) ? "Cochez « À synchroniser » dans Notion, puis cliquez sur « Synchroniser les répliques »." : "Les répliques de référence existent pour Max et Emma seulement."}
            </p>
          ) : (
            <>
              {off ? <p className="adm2-notice" role="status"><strong>Éteint ici.</strong> {active.displayName} ne voit pas encore ces répliques.</p> : null}
              <p className="adm2-notice">
                <strong>Une correction faite ici est provisoire</strong> et vaut pour cet environnement. La prochaine synchronisation la remplace par le texte de Notion : pour la garder, corrigez aussi la ligne dans Notion.
              </p>
              <div className="adm2-cards">
                {shown.map((line) => <Line key={line.id} line={line} form={form} conflict={conflicts.includes(line.id)} />)}
              </div>
              {preview ? (
                <div>
                  <Fold title={`Voir ce que ${active.displayName} reçoit`} note="texte enregistré">
                    <section className="adm2-card" aria-label={`Exemples envoyés à ${active.displayName}`}>
                      <p className="adm2-help">Ajouté à ses instructions à chaque réponse, en français. Quand une réplique a plusieurs versions numérotées, seule la première est montrée.</p>
                      <pre className="adm2-text-source adm2-pre" tabIndex={0} aria-label="Texte des exemples">{preview}</pre>
                    </section>
                  </Fold>
                </div>
              ) : null}
            </>
          )}
        </>
      )}
    </div>
  );
}

/** One question, and the line that answers it. */
function Line({ line: { id, question, reply }, form, conflict }: { line: ReferenceLine; form: SettingForm; conflict: boolean }) {
  const field = useId();
  const path = [id];
  const { names } = form;
  useLayoutEffect(() => { names.set([id], { label: question, show: (value) => `${count(String(value ?? "").length)} caractères` }); }, [names, id, question]);
  const text = String(form.get(path) ?? "");
  const changed = form.changed(path);
  return (
    <section className="adm2-card" aria-label={question}>
      <div className={`adm2-row adm2-row-stacked${changed ? " adm2-row-changed" : ""}`}>
        <div className="adm2-row-name">
          <label htmlFor={field}>{question}</label>
          {changed ? <span className="adm2-only-read">Modifié, pas encore enregistré</span> : null}
        </div>
        <div className="adm2-row-field"><textarea id={field} className="adm2-input" rows={6} value={text} onChange={(event) => form.set(path, event.target.value)} /></div>
      </div>
      {conflict && changed ? (
        <div className="adm2-notice adm2-notice-bad" role="alert">
          <p><strong>Quelqu’un d’autre a changé cette réplique pendant votre saisie.</strong> Son texte :</p>
          <pre className="adm2-pre">{reply}</pre>
          <button type="button" className="adm2-button" onClick={() => form.undo(path)}>Reprendre son texte</button>
        </div>
      ) : null}
      <div className="adm2-line">
        <span className="adm2-help">{count(text.length)} caractères</span>
        <a className="adm2-link" href={notionPageUrl(id)} target="_blank" rel="noreferrer" aria-label={`Ouvrir dans Notion : ${question}`}>Ouvrir dans Notion</a>
      </div>
    </section>
  );
}
