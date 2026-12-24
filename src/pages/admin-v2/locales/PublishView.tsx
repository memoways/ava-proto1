import type { useLocalePublication } from "@/components/admin/locales/useLocalePublication";
import { gateItemState, useFinishLanguage } from "@/components/admin/locales/useFinishLanguage";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { Fold } from "@/components/adminV2/Levels";
import { Segments } from "@/components/adminV2/Segments";
import { SettingField } from "@/components/adminV2/SettingField";
import type { SettingForm } from "@/components/adminV2/settingForm";
import { useConfirm } from "@/components/adminV2/useConfirm";
import { closedInGame } from "@/components/admin/characters/runtime/useCharacterActivation";
import { displayNameForCharacter } from "@/services/characterRegistry";
import { SETTING_CHARACTERS } from "@/services/characterSettings";
import {
  DEFAULT_LOCALE, LOCALE_ADMIN_NAMES, LOCALE_NATIVE_NAMES, LOCALE_STATUSES, LOCALE_STATUS_LABELS, LOCALES,
  isTranslatableLocale, nonBlockingGapMessage, publicGateGapMessage,
  type GateItem, type Locale, type LocaleServicesSettings, type TranslatableLocale,
} from "@/services/locale";
import { formatUsd } from "@/services/locale/translationDrafts";
import { LOCALE_CHOICES } from "./localeChoices";
import { listeningEffect } from "@/services/localeServicesSummary";

/** At most this many texts are listed per group; the rest is counted. */
const LISTED = 200;

interface Props {
  publication: ReturnType<typeof useLocalePublication>;
  services: LocaleServicesSettings;
  form: SettingForm;
  locale: TranslatableLocale;
  setLocale: (locale: Locale) => void;
  show: (view: "traduire" | "ecouter", locale?: Locale) => void;
}

export function PublishView({ publication, services, form, locale, setLocale, show }: Props) {
  const { environment, saved, loading, translationRows, publication: checks, gateReports, gateGaps } = publication;
  return (
    <div className="adm2-stack">
      {gateGaps.map((gap) => {
        const others = nonBlockingGapMessage(gap.report);
        return (
          <div key={gap.locale} role="alert" className="adm2-notice adm2-notice-bad" data-testid={`public-gate-gap-${gap.locale}`}>
            <p><strong>{LOCALE_ADMIN_NAMES[gap.locale]} publique sans porte.</strong> {publicGateGapMessage(gap)}</p>
            {others ? <p>{others}</p> : null}
            <details><summary>Textes en cause ({gap.blockingProblems.length})</summary><Items items={gap.blockingProblems} /></details>
          </div>
        );
      })}
      <section className="adm2-card" aria-label="Langues ouvertes">
        <div className="adm2-card-head">
          <h2>Quelles langues peut-on jouer dans « {environment?.label ?? "cet environnement"} » ?</h2>
          <HelpTip subject="Langues">
            « Fermée » : personne ne la joue. « Sandbox » : l’équipe et les testeurs invités seulement, jamais le public. « Publique » : tout le monde ; possible seulement quand tous les textes des écrans sont validés et à jour. Le français reste toujours public. Le choix de la langue n’apparaît à l’accueil que si au moins deux langues sont ouvertes ; un lien ?lang=en vers une langue fermée joue en français. Les traductions valent pour tous les environnements ; l’ouverture d’une langue est propre à chacun.
          </HelpTip>
        </div>
        {loading ? <p className="adm2-help" role="status">Chargement…</p> : (
          <div className="adm2-table-scroll">
            <table className="adm2-table">
              <thead><tr><th scope="col">Langue</th><th scope="col">Qui peut jouer</th><th scope="col">Textes validés</th><th scope="col">Écoute</th><th scope="col">Voix</th><th scope="col"><span className="adm2-only-read">Suite</span></th></tr></thead>
              <tbody>
                {LOCALES.map((code) => {
                  const french = code === DEFAULT_LOCALE;
                  const check = checks[code];
                  const refused = saved[code] !== "public" && (translationRows === null || check?.ok === false);
                  const own = SETTING_CHARACTERS.filter((character) => Object.keys(services[code].characters[character]?.voices ?? {}).length > 0);
                  return (
                    <tr key={code} data-testid={`locale-${code}`}>
                      <th scope="row">{LOCALE_ADMIN_NAMES[code]}{LOCALE_NATIVE_NAMES[code] === LOCALE_ADMIN_NAMES[code] ? null : <p className="adm2-help">{LOCALE_NATIVE_NAMES[code]}</p>}</th>
                      <td className={form.changed([code]) ? "adm2-cell-changed" : undefined}>
                        {french ? <><span className="adm2-tag adm2-tag-ok">Publique</span><p className="adm2-help">Le français reste toujours public.</p></> : (
                          <SettingField form={form} id="langues-statut" path={[code]} of={LOCALE_ADMIN_NAMES[code]} bare
                            options={LOCALE_STATUSES.map((status) => ({ value: status, label: LOCALE_STATUS_LABELS[status], disabled: status === "public" && refused }))} />
                        )}
                        {check && !check.ok ? (
                          <p className="adm2-help">« Publique » refusée : {check.notValidated.length} {check.notValidated.length > 1 ? "textes d’écran non validés" : "texte d’écran non validé"}{check.stale.length > 0 ? `, ${check.stale.length} ${check.stale.length > 1 ? "périmés" : "périmé"}` : ""}.</p>
                        ) : null}
                      </td>
                      <td><Progress report={isTranslatableLocale(code) ? gateReports?.[code] ?? null : null} french={french} /></td>
                      <td>{listeningEffect(code, services[code].stt.languageCode).text}</td>
                      <td>{french ? "Voix du personnage" : own.length > 0 ? `Voix de la langue : ${own.map((character) => `${displayNameForCharacter(character)}${closedInGame(character) ? " (inactif)" : ""}`).join(", ")}` : "Voix françaises"}</td>
                      <td>{french ? null : <button type="button" className="adm2-button" aria-label={`Traduire : ${LOCALE_ADMIN_NAMES[code]}`} onClick={() => show("traduire", code)}>Traduire</button>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <Report publication={publication} locale={locale} setLocale={setLocale} show={show} />
    </div>
  );
}

type GateReport = NonNullable<ReturnType<typeof useLocalePublication>["gateReports"]>[TranslatableLocale];

function Progress({ report, french }: { report: GateReport | null; french: boolean }) {
  if (french) return <>Langue d’origine</>;
  if (!report) return <>Calcul en cours…</>;
  if (report.scopes.some((scope) => !scope.readable)) return <>Illisible</>;
  const total = report.scopes.reduce((sum, scope) => sum + scope.total, 0);
  const validated = report.scopes.reduce((sum, scope) => sum + scope.validated, 0);
  const share = total === 0 ? 100 : Math.floor((validated / total) * 100);
  return (
    <>
      <span>{share} %{validated < total ? ` · ${total - validated} à valider` : " · tout validé"}</span>
      <div className="adm2-track" aria-hidden><i className={share === 100 ? "adm2-gauge-ok" : "adm2-gauge-watch"} style={{ width: `${share}%` }} /></div>
    </>
  );
}

function Items({ items }: { items: readonly GateItem[] }) {
  return (
    <ul className="adm2-lines">
      {items.slice(0, LISTED).map((item) => (
        <li key={`${item.source.scope}:${item.source.entity_id}:${item.source.field}`}>{item.source.label} : « {item.source.french} » <span className="adm2-tag">{gateItemState(item)}</span></li>
      ))}
      {items.length > LISTED ? <li>… et {items.length - LISTED} autre(s).</li> : null}
    </ul>
  );
}

function Report({ publication: { gateReports, gateLoading, reloadGate, afterBulkAction }, locale, setLocale, show }: Pick<Props, "publication" | "locale" | "setLocale" | "show">) {
  const { confirm, dialog } = useConfirm();
  const { busy, report, plan, validatable, stale, name, generate, validateAll } = useFinishLanguage({ locale, reports: gateReports, onFinished: afterBulkAction });
  const problems = report?.scopes.filter((scope) => scope.readable && scope.problems.length > 0) ?? [];
  const askDrafts = async () => {
    if (plan && await confirm({
      title: `Générer ${plan.texts} brouillon(s) en ${name.toLowerCase()} ?`,
      text: `${plan.calls} appel(s) à l’IA, coût estimé ${formatUsd(plan.costUsd)}, toutes portées. Les brouillons ne sont lus par aucun joueur tant qu’ils ne sont pas validés.`,
      action: "Générer",
    })) await generate();
  };
  const askValidate = async () => {
    if (await confirm({
      title: `Valider ${validatable} traduction(s) en ${name.toLowerCase()} ?`,
      text: "Tous les brouillons et textes relus à jour, toutes portées. Une traduction validée est lue aussitôt partout où la langue est ouverte : par les testeurs dans les sandboxes et, si la langue y est « Publique », par le public en production.",
      action: "Tout valider",
    })) await validateAll();
  };
  return (
    <section className="adm2-card" aria-label="Bilan avant publication">
      {dialog}
      <div className="adm2-card-head">
        <h2>Cette langue peut-elle devenir publique ?</h2>
        <HelpTip subject="Bilan avant publication">
          Recalculé à chaque ouverture depuis les textes des écrans, les répliques des personnages, les questions réglées dans cet environnement, les textes des vidéos et les traductions. Seuls les textes des écrans bloquent « Publique » ; les autres sont signalés sans bloquer. Le bilan seul ne modifie rien ; les deux boutons « Terminer » écrivent des brouillons ou valident, après confirmation.
        </HelpTip>
        <span className="adm2-tag adm2-tag-shared">Partagé avec la production</span>
        <button type="button" className="adm2-button" disabled={gateLoading} onClick={reloadGate}>{gateLoading ? "Calcul…" : "Recalculer"}</button>
      </div>
      <div className="adm2-with-tip">
        <Segments label="Langue du bilan" options={LOCALE_CHOICES} value={locale} onChange={setLocale} />
        {report ? <span className={`adm2-tag ${report.unknown ? "adm2-tag-watch" : report.ok ? "adm2-tag-ok" : "adm2-tag-bad"}`} data-testid={`publication-gate-verdict-${locale}`}>{report.unknown ? "Porte illisible" : report.ok ? "Porte franchie (écrans)" : "Porte refusée (écrans)"}</span> : null}
      </div>
      {!report ? <p className="adm2-help" role="status">{gateLoading ? "Chargement…" : "Bilan illisible. Recalculez."}</p> : (
        <>
          <div className="adm2-table-scroll">
            <table className="adm2-table" aria-label={`Bilan de porte, ${name}`}>
              <thead><tr><th scope="col">Portée</th><th scope="col">Bloque « Publique »</th>{["Textes", "Validés", "Relus", "Brouillons", "Périmés", "Manquants"].map((head) => <th key={head} scope="col" className="adm2-number">{head}</th>)}</tr></thead>
              <tbody>
                {report.scopes.map((scope) => (
                  <tr key={scope.scope} data-testid={`publication-gate-${locale}-${scope.scope}`}>
                    <th scope="row">{scope.label}</th>
                    <td>{scope.blocking ? "Oui" : "Non (signalé)"}</td>
                    {scope.readable
                      ? [scope.total, scope.validated, scope.reviewed, scope.draft, scope.stale, scope.missing].map((count, index) => <td key={index} className="adm2-number">{count}</td>)
                      : <td colSpan={6}>Illisible : rien n’est conclu pour cette portée.</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="adm2-actions">
            <strong>Terminer {name.toLowerCase()} :</strong>
            <button type="button" className="adm2-button" disabled={busy || gateLoading || !plan || plan.texts === 0} onClick={() => void askDrafts()}>
              Brouillons des textes manquants ({plan?.texts ?? 0}, coût estimé {formatUsd(plan?.costUsd ?? 0)})
            </button>
            <button type="button" className="adm2-button adm2-button-main" disabled={busy || gateLoading || validatable === 0} onClick={() => void askValidate()}>Tout valider ({validatable})</button>
            {stale > 0 ? <span className="adm2-help">{stale} périmé(s) : à retraduire dans « Traduire » avant validation.</span> : null}
          </div>
          {problems.length > 0 ? (
            <Fold title="Textes en cause" note={`${problems.reduce((sum, scope) => sum + scope.problems.length, 0)} textes`}>
              <div className="adm2-stack">
                {problems.map((scope) => <div key={scope.scope}><h3>{scope.label} ({scope.problems.length})</h3><Items items={scope.problems} /></div>)}
                <div className="adm2-actions"><button type="button" className="adm2-button" onClick={() => show("traduire", locale)}>Ouvrir les traductions</button></div>
              </div>
            </Fold>
          ) : null}
        </>
      )}
    </section>
  );
}
