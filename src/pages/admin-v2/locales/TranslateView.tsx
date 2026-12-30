import { useRef, useState, type ReactNode } from "react";
import { useCharacterLines, useQuestionnaireLines, useVideoTexts } from "@/components/admin/locales/useLineTranslations";
import type { useLocalePublication } from "@/components/admin/locales/useLocalePublication";
import { ALL_SCREENS, canMoveTo, SCREENS, STATE_FILTERS, useUiTranslations, type StateFilter } from "@/components/admin/locales/useUiTranslations";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";
import { settingFact, type SettingId } from "@/components/adminV2/facts";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { Fold } from "@/components/adminV2/Levels";
import { Segments } from "@/components/adminV2/Segments";
import { useConfirm } from "@/components/adminV2/useConfirm";
import { closedInGame } from "@/components/admin/characters/runtime/useCharacterActivation";
import { displayNameForCharacter } from "@/services/characterRegistry";
import { hasScriptedLines } from "@/services/characterConversationContinuity";
import { SETTING_CHARACTERS, type SettingCharacter } from "@/services/characterSettings";
import { DEFAULT_LOCALE, LOCALE_ADMIN_NAMES, TRANSLATION_STATUS_LABELS, VIDEO_TEXT_FIELD_LABELS, type Locale, type TranslatableLocale, type TranslationRow } from "@/services/locale";
import { formatUsd } from "@/services/locale/translationDrafts";
import { LOCALE_CHOICES } from "./localeChoices";

const TYPES = [
  { value: "ecrans", label: "Écrans" },
  { value: "repliques", label: "Répliques" },
  { value: "questionnaire", label: "Questionnaire" },
  { value: "videos", label: "Vidéos" },
] as const;
type TextType = (typeof TYPES)[number]["value"];

interface Props {
  publication: ReturnType<typeof useLocalePublication>;
  locale: TranslatableLocale;
  setLocale: (locale: Locale) => void;
}

interface ListProps { locale: TranslatableLocale; refresh: number }

/** One list for each language and type of text, kept once opened: what is typed is never lost between them. */
export function TranslateView({ publication: { refreshKey, setTranslationRows }, locale, setLocale }: Props) {
  const [type, setType] = useState<TextType>("ecrans");
  const [opened, setOpened] = useState<readonly string[]>([]);
  const shown = `${type}:${locale}`;
  if (!opened.includes(shown)) setOpened([...opened, shown]);
  return (
    <div className="adm2-stack">
      <div className="adm2-with-tip">
        <Segments<TextType> label="Type de texte" options={TYPES} value={type} onChange={setType} />
        <Segments label="Langue des traductions" options={LOCALE_CHOICES} value={locale} onChange={setLocale} />
      </div>
      {opened.map((id) => {
        const [kind, code] = id.split(":") as [TextType, TranslatableLocale];
        const props = { locale: code, refresh: refreshKey };
        return (
          <div key={id} hidden={id !== shown}>
            {kind === "ecrans" ? <ScreenTexts {...props} onRowsChange={setTranslationRows} />
              : kind === "repliques" ? <CharacterLines {...props} />
              : kind === "questionnaire" ? <Questions {...props} /> : <VideoTexts {...props} />}
          </div>
        );
      })}
    </div>
  );
}

function TextCard({ id, title, locale, intro, warning, children }: { id: SettingId; title: string; locale: TranslatableLocale; intro: string; warning: string; children: ReactNode }) {
  const name = `${title}, ${LOCALE_ADMIN_NAMES[locale].toLowerCase()}`;
  return (
    <section className="adm2-card" aria-label={name}>
      <div className="adm2-card-head">
        <h2>{name}</h2>
        <HelpTip subject={settingFact(id).label}>{settingFact(id).help}</HelpTip>
        <span className="adm2-tag adm2-tag-shared">Partagé avec la production</span>
      </div>
      <p className="adm2-help">{intro} <strong>{warning}</strong></p>
      {children}
    </section>
  );
}

const TONES: Record<string, string> = { missing: "adm2-tag-bad", draft: "adm2-tag-watch", reviewed: "adm2-tag-shared", validated: "adm2-tag-ok" };

interface LineProps {
  testId: string;
  where?: ReactNode;
  french: string;
  notes?: ReactNode;
  label: string;
  locale: TranslatableLocale;
  value: string;
  rows: number;
  disabled?: boolean;
  onChange: (value: string) => void;
  row: TranslationRow | null;
  missingWord: string;
  stale?: boolean;
  busy: boolean;
  canReview: boolean;
  canValidate: boolean;
  onStatus: (status: "reviewed" | "validated") => void;
}

function Line({ testId, where, french, notes, label, locale, value, rows, disabled, onChange, row, missingWord, stale, busy, canReview, canValidate, onStatus }: LineProps) {
  return (
    <li className="adm2-text-line" data-testid={testId}>
      <div>
        {where ? <p className="adm2-help">{where}</p> : null}
        <p lang={DEFAULT_LOCALE} className="adm2-text-source">{french}</p>
        {notes}
      </div>
      <textarea className="adm2-input" lang={locale} aria-label={label} placeholder="À traduire" rows={rows} value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)} />
      <div className="adm2-text-state">
        <span className={`adm2-tag ${TONES[row?.status ?? "missing"] ?? ""}`}>{row ? TRANSLATION_STATUS_LABELS[row.status] : missingWord}</span>
        {stale ? <span className="adm2-tag adm2-tag-bad">Périmé</span> : null}
        {row?.origin === "llm" && row.status === "draft" ? <span className="adm2-tag">IA</span> : null}
        <div className="adm2-actions">
          <button type="button" className="adm2-button" disabled={busy || !canReview} onClick={() => onStatus("reviewed")}>Marquer relu</button>
          <button type="button" className="adm2-button" disabled={busy || !canValidate} onClick={() => onStatus("validated")}>Valider</button>
        </div>
      </div>
    </li>
  );
}

function ScreenTexts({ locale, refresh, onRowsChange }: ListProps & { onRowsChange: (rows: TranslationRow[]) => void }) {
  const { confirm, dialog } = useConfirm();
  const name = LOCALE_ADMIN_NAMES[locale].toLowerCase();
  const state = useUiTranslations({ locale, refresh, onRowsChange, label: `Traductions des écrans, ${name}` });
  const { counts, visible, pending, missingKeys, estimate, staleToRecord, selection, edits, setEdits, loading, tableMissing, busy, statusError } = state;
  const fileInput = useRef<HTMLInputElement>(null);
  const waiting = loading || busy !== null;
  const move = async (status: "reviewed" | "validated") => {
    const rows = selection[status];
    const validated = status === "validated";
    if (await confirm({
      title: `${validated ? "Valider" : "Marquer relu"} ${rows.length} texte(s) en ${name} ?`,
      text: validated
        ? "Ces textes seront montrés aux joueurs dans toutes les sandboxes et en production, là où la langue est ouverte."
        : "Ces textes seront montrés aux testeurs invités, dans tous les environnements où la langue est ouverte.",
      action: validated ? "Valider" : "Marquer relu",
    })) await state.changeStatus(rows, status);
  };
  const draft = async () => {
    if (await confirm({
      title: `Générer ${missingKeys.length} brouillon(s) en ${name} ?`,
      text: `Un appel au modèle de traduction (côté serveur), coût estimé ${formatUsd(estimate.costUsd)} (≈ ${estimate.inputTokens + estimate.outputTokens} jetons). Les brouillons ne sont jamais montrés aux joueurs avant d’être relus puis validés.`,
      action: "Générer",
    })) await state.generateDrafts();
  };
  return (
    <TextCard id="langues-traduction-ecrans" title="Textes des écrans" locale={locale} intro="Ce que le joueur lit à l’écran." warning="Une traduction vaut pour toutes les sandboxes et la production.">
      {dialog}
      {tableMissing ? <p role="alert" className="adm2-notice adm2-notice-bad">Les traductions sont introuvables dans cette base : prévenir l’équipe technique.</p> : null}
      <div className="adm2-filters">
        <label>Statut<select className="adm2-input" aria-label="Filtre de statut" value={state.stateFilter} onChange={(event) => state.setStateFilter(event.target.value as StateFilter)}>
          {(Object.keys(STATE_FILTERS) as StateFilter[]).map((option) => <option key={option} value={option}>{STATE_FILTERS[option]}</option>)}
        </select></label>
        <label>Écran<select className="adm2-input" aria-label="Filtre d’écran" value={state.screen} onChange={(event) => state.setScreen(event.target.value)}>
          <option value={ALL_SCREENS}>Tous les écrans</option>
          {SCREENS.map((option) => <option key={option} value={option}>{option}</option>)}
        </select></label>
        <label>Rechercher<input className="adm2-input" type="search" placeholder="Clé ou texte" value={state.search} onChange={(event) => state.setSearch(event.target.value)} /></label>
      </div>
      <div className="adm2-actions">
        <button type="button" className="adm2-button" disabled={waiting || tableMissing || missingKeys.length === 0 || !estimate.allowed} onClick={() => void draft()}>
          Brouillons IA ({missingKeys.length} manquants, coût estimé {formatUsd(estimate.costUsd)})
        </button>
        <button type="button" className="adm2-button adm2-button-main" disabled={pending.length === 0 || busy !== null} onClick={() => void state.saveEdits().catch(toastSaveError)}>Enregistrer ({pending.length})</button>
        <span className="adm2-help" data-testid="translations-counts">{counts.total} textes : {counts.validated} validés, {counts.reviewed} relus, {counts.draft} brouillons, {counts.missing} manquants, {counts.stale} périmés.</span>
      </div>
      {!estimate.allowed && missingKeys.length > 0 ? <p className="adm2-help">{estimate.reason}</p> : null}
      {statusError ? <p role="alert" className="adm2-notice adm2-notice-bad">{statusError}</p> : null}
      {loading ? <p className="adm2-help" role="status">Chargement…</p> : null}
      {!loading && visible.length === 0 ? <p className="adm2-empty">Aucun texte pour ces filtres.</p> : null}
      <ul className="adm2-items" aria-label="Traductions des écrans">
        {visible.map((line) => {
          const edited = edits[line.key];
          const isEdited = edited !== undefined && edited.trim() !== (line.row?.value ?? "");
          return (
            <Line key={line.key} testId={`translation-${line.key}`} where={<>{line.screen} · <code>{line.key}</code></>} french={line.french}
              notes={<>{line.note ? <p className="adm2-help">{line.note}</p> : null}{line.stale && line.row ? <p className="adm2-help">Traduit depuis : « {line.row.source_text} »</p> : null}</>}
              label={`Traduction ${name} : ${line.key}`} locale={locale} value={edited ?? line.row?.value ?? ""} rows={Math.min(4, Math.max(2, Math.ceil(line.french.length / 60)))}
              disabled={tableMissing} onChange={(value) => setEdits((current) => ({ ...current, [line.key]: value }))}
              row={line.row} missingWord="Manquant" stale={line.stale} busy={busy !== null}
              canReview={canMoveTo(line, "reviewed", isEdited)} canValidate={canMoveTo(line, "validated", isEdited)}
              onStatus={(status) => void state.changeStatus([line.row!], status)} />
          );
        })}
      </ul>
      <div className="adm2-actions">
        <button type="button" className="adm2-button" disabled={busy !== null || selection.reviewed.length === 0} onClick={() => void move("reviewed")}>Marquer relu la sélection ({selection.reviewed.length})</button>
        <button type="button" className="adm2-button" disabled={busy !== null || selection.validated.length === 0} onClick={() => void move("validated")}>Valider la sélection ({selection.validated.length})</button>
        <span className="adm2-help">La sélection = les lignes affichées par les filtres ci-dessus.</span>
      </div>
      <Fold title="Exporter, importer, noter les textes périmés" note="fichiers CSV et JSON">
        <div className="adm2-actions">
          <button type="button" className="adm2-button" disabled={waiting} onClick={() => state.exportFile("csv")}>Exporter CSV</button>
          <button type="button" className="adm2-button" disabled={waiting} onClick={() => state.exportFile("json")}>Exporter JSON</button>
          <button type="button" className="adm2-button" disabled={waiting || tableMissing} onClick={() => fileInput.current?.click()}>{busy === "import" ? "Import…" : "Importer (brouillons)"}</button>
          <input ref={fileInput} type="file" hidden accept=".csv,.json,text/csv,application/json" aria-label="Fichier de traductions à importer" onChange={(event) => void state.importFile(event)} />
          <button type="button" className="adm2-button" disabled={busy !== null || staleToRecord.length === 0} onClick={() => void state.recordStale()}>Enregistrer les périmés ({staleToRecord.length})</button>
        </div>
        <p className="adm2-help">Le fichier contient la clé, l’écran, le français, la traduction et le statut. Un texte importé devient un brouillon : il reste à relire et à valider.</p>
      </Fold>
    </TextCard>
  );
}

interface Words { drafts: string; missing: string; missingOne: string; save: string; unread: string; empty: string; draftText: (cost: string) => string }
type Lines = Pick<ReturnType<typeof useQuestionnaireLines>, "ready" | "lines" | "missing" | "estimate" | "pending" | "busy" | "loadError" | "textOf" | "isEdited" | "setText" | "saveEdits" | "generate" | "changeStatus">;

/** What the three lists of sentences share. */
function Sentences({ state, locale, words, counts, choice, nameOf, rowsOf = () => 2, whereOf }: {
  state: Lines; locale: TranslatableLocale; words: Words; counts: string; choice?: ReactNode;
  nameOf: (line: Lines["lines"][number]) => string; rowsOf?: (line: Lines["lines"][number]) => number; whereOf?: (line: Lines["lines"][number]) => ReactNode;
}) {
  const { confirm, dialog } = useConfirm();
  const { ready, lines, missing, estimate, pending, busy, loadError } = state;
  const cost = formatUsd(estimate.costUsd);
  const draft = async () => {
    if (await confirm({ title: `Générer ${missing.length} brouillon(s) en ${LOCALE_ADMIN_NAMES[locale].toLowerCase()} ?`, text: words.draftText(cost), action: "Générer" })) await state.generate();
  };
  return (
    <>
      {dialog}
      {choice}
      <div className="adm2-actions">
        <button type="button" className="adm2-button" disabled={busy || loadError || !ready || !estimate.allowed} onClick={() => void draft()}>{words.drafts} ({missing.length} {words.missing}, coût estimé {cost})</button>
        <button type="button" className="adm2-button adm2-button-main" disabled={busy || pending.length === 0} onClick={() => void state.saveEdits()}>{words.save} ({pending.length})</button>
        <span className="adm2-help">{counts}</span>
      </div>
      {loadError ? <p role="alert" className="adm2-notice adm2-notice-bad">{words.unread}</p> : null}
      {!ready ? <p className="adm2-help" role="status">Chargement…</p> : lines.length === 0 ? <p className="adm2-empty">{words.empty}</p> : null}
      <ul className="adm2-items">
        {lines.map((line) => {
          const edited = state.isEdited(line);
          const { row } = line;
          return (
            <Line key={line.key} testId={`line-${line.key}`} where={whereOf?.(line)} french={line.french} label={nameOf(line)} locale={locale} value={state.textOf(line)} rows={rowsOf(line)}
              onChange={(value) => state.setText(line, value)} row={row} missingWord={words.missingOne} busy={busy}
              canReview={Boolean(row) && !edited && row?.status === "draft"} canValidate={Boolean(row) && !edited && row?.status !== "validated"}
              onStatus={(status) => void state.changeStatus(row!, status)} />
          );
        })}
      </ul>
    </>
  );
}

const count = (number: number, word: string) => `${number} ${word}${number > 1 ? "s" : ""}`;
const validatedOf = (lines: Lines["lines"]) => lines.filter((line) => line.row?.status === "validated").length;

function CharacterLines({ locale, refresh }: ListProps) {
  const name = LOCALE_ADMIN_NAMES[locale].toLowerCase();
  const state = useCharacterLines({ locale, refresh, keepDrafts: true, everyone: true, label: `Répliques des personnages, ${name}` });
  const { character, setCharacter, lines, missing } = state;
  return (
    <TextCard id="langues-traduction-repliques" title="Répliques scriptées" locale={locale} intro="Phrases écrites d’avance : décrochage, rappel, secours en cas de panne." warning="Une réplique validée est dite aussitôt, production comprise.">
      <Sentences
        state={state} locale={locale} nameOf={(line) => `Traduction de « ${line.french} »`}
        choice={(
          <>
            <div><Segments<SettingCharacter> label="Personnage des répliques" options={SETTING_CHARACTERS.map((key) => ({ value: key, label: displayNameForCharacter(key) }))} value={character} onChange={setCharacter} /></div>
            {closedInGame(character) ? <p className="adm2-help">{hasScriptedLines(character)
              ? "Inactif : pas encore ouvert dans le jeu. Ses phrases se traduisent déjà ; elles restent à relire."
              : "Inactif : pas encore ouvert dans le jeu. Seule sa phrase d’accueil se traduit déjà ; ses phrases de rappel et de secours ne sont pas écrites."}</p> : null}
          </>
        )}
        counts={`${count(lines.length, "réplique")}, ${count(validatedOf(lines), "validée")}, ${count(missing.length, "manquante")}.`}
        words={{
          drafts: "Brouillons des répliques", missing: "manquantes", missingOne: "Manquante", save: "Enregistrer les répliques", unread: "Traductions illisibles : rechargez la page.",
          empty: "Aucune réplique pour ce personnage. Elles apparaîtront quand sa phrase d’accueil sera écrite.",
          draftText: (cost) => `Un appel à l’IA, coût estimé ${cost}. Les brouillons ne sont dits à aucun joueur tant que vous ne les validez pas.`,
        }}
      />
    </TextCard>
  );
}

function Questions({ locale, refresh }: ListProps) {
  const name = LOCALE_ADMIN_NAMES[locale].toLowerCase();
  const state = useQuestionnaireLines({ locale, refresh, label: `Questions du questionnaire, ${name}` });
  return (
    <TextCard id="langues-traduction-questionnaire" title="Questions du questionnaire" locale={locale} intro="Les questions écrites dans la page Questionnaires." warning="Une question validée est posée aussitôt, production comprise.">
      <Sentences
        state={state} locale={locale} nameOf={(line) => `Traduction de « ${line.french} »`}
        counts={`${count(state.lines.length, "question")}, ${count(validatedOf(state.lines), "validée")}, ${count(state.missing.length, "manquante")}.`}
        words={{
          drafts: "Brouillons des questions", missing: "manquantes", missingOne: "Manquante", save: "Enregistrer les questions", unread: "Traductions illisibles : rechargez la page.",
          empty: "Aucune question écrite.",
          draftText: (cost) => `Un appel à l’IA, coût estimé ${cost}. Les brouillons ne sont posés à aucun joueur tant que vous ne les validez pas.`,
        }}
      />
    </TextCard>
  );
}

function VideoTexts({ locale, refresh }: ListProps) {
  const name = LOCALE_ADMIN_NAMES[locale].toLowerCase();
  const state = useVideoTexts({ locale, refresh, keepDrafts: true, label: `Textes des vidéos, ${name}` });
  const { videos, selected, setVideoId, missingByVideo, allLines } = state;
  const fieldOf = new Map(allLines.map((line) => [line.key, line.field]));
  const wordOf = (key: string) => VIDEO_TEXT_FIELD_LABELS[fieldOf.get(key)!];
  return (
    <TextCard id="langues-traduction-videos" title="Textes des vidéos" locale={locale} intro="Ce que le jeu lit d’une vidéo pour choisir quand la montrer ; jamais montré au joueur." warning="Un texte validé sert aussitôt, production comprise.">
      <Sentences
        state={state} locale={locale} nameOf={(line) => `Traduction : ${wordOf(line.key)}`} whereOf={(line) => wordOf(line.key)} rowsOf={(line) => (fieldOf.get(line.key) === "title" ? 1 : 4)}
        choice={(
          <div className="adm2-filters"><label>Vidéo<select className="adm2-input" value={selected?.id ?? ""} disabled={!videos?.length} onChange={(event) => setVideoId(event.target.value)}>
            {videos?.length ? null : <option value="">Aucune vidéo</option>}
            {(videos ?? []).map((video) => <option key={video.id} value={video.id}>{video.title}{missingByVideo.get(video.id) ? ` (${missingByVideo.get(video.id)} manquant(s))` : ""}</option>)}
          </select></label></div>
        )}
        counts={`${videos?.length ?? 0} vidéos, ${allLines.length} textes, ${validatedOf(allLines)} validés, ${allLines.filter((line) => !line.row).length} manquants.`}
        words={{
          drafts: "Brouillons de cette vidéo", missing: "manquants", missingOne: "Manquant", save: "Enregistrer les textes", unread: "Vidéos ou traductions illisibles : rechargez la page.",
          empty: selected ? "Cette vidéo n’a aucun texte à traduire." : "Aucune vidéo.",
          draftText: (cost) => `Un appel à l’IA pour « ${selected?.title} », coût estimé ${cost}. Les brouillons ne sont lus par aucun sélecteur en production tant que vous ne les validez pas.`,
        }}
      />
    </TextCard>
  );
}
