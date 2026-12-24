import { useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  CLASSIFICATION_LABELS,
  environmentLabel,
  environmentVideo,
  formatDate,
  formatTime,
  GROUP_LABELS,
  LEVEL_LABELS,
  offReferenceText,
  OUTCOME_LABELS,
  shownReferenceGroups,
  sourceText,
  useEnvironmentComparison,
} from "@/components/admin/compare/useEnvironmentComparison";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { Fold } from "@/components/adminV2/Levels";
import { Segments } from "@/components/adminV2/Segments";
import { adminSessionPath } from "@/services/adminNavigation";
import { adminV2TabPath } from "@/services/adminV2Menu";
import { displayNameForCharacter } from "@/services/characterRegistry";
import type { EnvironmentComparisonRead } from "@/services/environmentComparisonReader";
import { environmentGaps, NATURE_LABELS, PROVENANCE_LABELS, referenceLocation, type FieldClassification, type FieldComparison } from "@/services/environmentComparison";
import { ENVIRONMENTS } from "@/services/environmentContext";
import { isOffReference, REFERENCE_ENVIRONMENT, type ReferenceReport } from "@/services/environmentReference";
import {
  describeCallList, VIDEO_STARTS_LIMIT, VIDEO_STARTS_TEAM_LIMIT, VIDEO_STARTS_WINDOW_MINUTES,
  type VideoOutcome, type VideoWarning, type WarningLevel,
} from "@/services/environmentVideoHealth";
import { tabPlace } from "../help/places";
import { plainText } from "../search";
import { EnvironmentFold } from "./EnvironmentFold";

const Tag = ({ tone, children }: { tone?: "ok" | "watch" | "bad" | "shared"; children: ReactNode }) =>
  <span className={tone ? `adm2-tag adm2-tag-${tone}` : "adm2-tag"}>{children}</span>;
const plural = (count: number, word: string) => `${count} ${word}${count > 1 ? "s" : ""}`;
const names = (ids: readonly string[]) => ids.map(environmentLabel).join(", ");

/** « Comparer les environnements » of the new admin: read only, the answers first. Same calculations as the current panel. */
export default function ComparePage() {
  const { read, error, loading, load, sorted, counts, unreadable, environments } = useEnvironmentComparison({ everyone: true });
  // Without its rows, or those of the reference, an environment is compared with defaults: nothing can be called right.
  const partial = (read?.emptyTables.length ?? 0) > 0;
  const doubtful = (id: string) => partial || unreadable.some((environment) => environment === id || environment === REFERENCE_ENVIRONMENT);

  return (
    <div className="adm2-stack" data-testid="compare-page">
      <div className="adm2-line">
        <p className="adm2-help">
          Lecture seule : rien ici ne modifie un réglage.
          {read ? <> Lu le {formatDate(read.readAt)} · dernier réglage modifié le {formatDate(read.latestUpdate)} · <strong>{counts.identical}</strong> réglages identiques partout sur {sorted.length}.</> : null}{" "}
          <HelpTip subject="Comparer les environnements">
            La sandbox d’Ulrich fait référence, telle qu’elle est maintenant : les autres doivent la suivre. En haut, ce qui empêche une vidéo de sortir et les derniers appels ; ensuite, ce qui diffère de la référence ; en bas, les tableaux complets.
          </HelpTip>
        </p>
        <button type="button" className="adm2-button" onClick={load} disabled={loading} aria-label="Relire les réglages">{loading ? "Lecture…" : "Relire"}</button>
      </div>

      {error ? (
        <p className="adm2-notice adm2-notice-bad" role="alert">
          <strong>Lecture impossible.</strong> {error}{read ? ` Ce qui suit date de la lecture du ${formatDate(read.readAt)}.` : ""}
        </p>
      ) : null}
      {unreadable.length > 0 ? (
        <p className="adm2-notice adm2-notice-bad" role="alert">
          <strong>Aucune donnée lue pour {names(unreadable)}.</strong> Ni réglage ni version publiée : soit l’environnement n’a rien enregistré, soit la lecture est bloquée par les droits (une lecture refusée rend zéro ligne sans erreur). Les valeurs affichées pour ces colonnes sont les défauts ou la production, pas une lecture confirmée.
        </p>
      ) : null}
      {read && partial ? (
        <p className="adm2-notice adm2-notice-bad" role="alert">
          <strong>Aucune ligne lue : {read.emptyTables.join(", ")}.</strong> Table vide ou lecture bloquée par les droits : les écarts affichés pour ces données ne sont pas confirmés.
        </p>
      ) : null}
      {loading && !read ? <p className="adm2-card adm2-empty" role="status">Lecture des cinq environnements…</p> : null}

      {read ? (
        <>
          <VideoAnswer read={read} unread={(id) => unreadable.some((environment) => environment === id)} partial={partial} />
          <GapsAnswer read={read} doubtful={doubtful} />
          <PlayerSettings sorted={sorted} counts={counts} environments={environments} reference={read.reference} />
          <Fold title="Tous les champs, un par un" note={`${read.reference.fieldCount} champs comparés à la sandbox d’Ulrich`}>
            <ReferenceTable report={read.reference} />
          </Fold>
          <Fold title="Ce qui n’est pas comparé" note="traductions, secrets, historiques">
            <section className="adm2-card adm2-prose">
              <p>Traductions : un seul jeu pour tous les environnements (table commune), rien à comparer. Seule l’ouverture d’une langue est propre à chaque environnement (<code>ava_locale_settings</code>).</p>
              <p>Non comparés : secrets, mot de passe public, facturation, historiques, atelier de test texte vers voix, sessions, télémétrie, invitations.</p>
              <p>« Copie de l’appel » signale un champ absent de la ligne de la sandbox mais présent en production : l’écran applique la règle commune (production ← sandbox), mais la copie locale de l’appel garde la ligne de la sandbox entière et y lit le défaut du code (valeur indiquée).</p>
            </section>
          </Fold>
        </>
      ) : null}
    </div>
  );
}

const LEVEL_TONES: Record<WarningLevel, "bad" | "watch" | undefined> = { blocking: "bad", check: "watch", info: undefined };
const OUTCOME_TONES: Record<VideoOutcome["status"], "ok" | "bad" | undefined> = { shown: "ok", voice: undefined, failed: "bad" };

/** Two of these settings no longer live on the page of their old tab. */
function warningTab({ where, level }: VideoWarning): string {
  if (where === "streaming-avatar") return "devices";
  if (where === "gamemaster") return level === "check" ? "festival" : "gm-settings";
  return where;
}

function VideoAnswer({ read, unread, partial }: { read: EnvironmentComparisonRead; unread: (id: string) => boolean; partial: boolean }) {
  const rows = ENVIRONMENTS.map((environment) => ({ environment, ...environmentVideo(environment.id, read.videoWarnings, read.recentCalls) }));
  const ids = (kept: (row: (typeof rows)[number]) => boolean) => rows.filter(kept).map(({ environment }) => environment.id);
  // What is said of an environment without any row comes from the defaults: never an answer.
  const unsure = ids(({ environment, problems }) => unread(environment.id) || (partial && problems === 0));
  const blocked = ids(({ environment, found }) => !unread(environment.id) && found.some(({ level }) => level === "blocking"));
  const toCheck = ids(({ environment, problems }) => problems > 0 && !unsure.includes(environment.id) && !blocked.includes(environment.id));
  const answer = [
    blocked.length > 0 && `Un réglage bloque : ${names(blocked)}.`,
    toCheck.length > 0 && `À vérifier : ${names(toCheck)}.`,
    unsure.length > 0 && `Non confirmé : ${names(unsure)}.`,
  ].filter(Boolean).join(" ");
  return (
    <section className="adm2-card" aria-label="La vidéo sort-elle ?">
      <div className="adm2-card-head">
        <h2>La vidéo sort-elle ?</h2>
        <HelpTip subject="La vidéo sort-elle ?">
          Pour chaque environnement : les réglages qui coupent la vidéo sur ordinateur, puis ce qui s’est passé au dernier appel de chaque partie récente. Deux règles valent partout, quels que soient les réglages. Chaque appel d’une partie a sa vidéo, une seule salle à la fois ; changer de personnage pendant un appel continue en voix. {VIDEO_STARTS_LIMIT} démarrages vidéo par {VIDEO_STARTS_WINDOW_MINUTES} minutes pour un joueur, {VIDEO_STARTS_TEAM_LIMIT} pour un membre de l’équipe ; au-delà, l’appel part en voix (les stations déclarées ont leur propre limite).
        </HelpTip>
      </div>
      <p className="adm2-headline">{answer || "Aucun réglage ne coupe la vidéo."}</p>
      {rows.map(({ environment, found, recent, problems, outcomes, without }) => (
        <div key={environment.id} data-environment-video={environment.id}>
          <EnvironmentFold title={environment.label} answer={(
            <>
              {problems > 0 ? <Tag tone={blocked.includes(environment.id) ? "bad" : "watch"}>{plural(problems, "réglage")} à voir</Tag>
                : unsure.includes(environment.id) ? null : <Tag tone="ok">réglages vidéo corrects</Tag>}
              {unsure.includes(environment.id) ? <Tag tone="watch">lecture non confirmée</Tag> : null}
              <span>{recent.length === 0 ? "aucune partie lue" : `${plural(without, "partie")} sur ${recent.length} finie${without > 1 ? "s" : ""} sans vidéo`}</span>
            </>
          )}>
            {found.length === 0 ? <p className="adm2-help">{unsure.includes(environment.id) ? "Aucun blocage lu, à confirmer." : "Aucun réglage ne coupe la vidéo."}</p> : (
              <ul className="adm2-items" aria-label={`Réglages à voir ${environment.label}`}>
                {found.map((warning) => (
                  <li key={warning.message}>
                    <p className="adm2-item-name">
                      <Tag tone={LEVEL_TONES[warning.level]}>{LEVEL_LABELS[warning.level]}</Tag>
                      <span>{warning.message}</span>
                      <Link className="adm2-link adm2-goto" to={adminV2TabPath(warningTab(warning))}>{tabPlace(warningTab(warning))}</Link>
                    </p>
                  </li>
                ))}
              </ul>
            )}
            {outcomes.length > 0 ? (
              <>
                <h3 className="adm2-help">Dernières parties</h3>
                <ul className="adm2-items" aria-label={`Dernières parties ${environment.label}`}>
                  {outcomes.map(({ call, outcome }) => (
                    <li key={call.id}>
                      <p className="adm2-item-name">
                        <Link className="adm2-link adm2-goto" to={adminSessionPath(call.id)}>
                          {formatTime(call.started_at)}{call.active_character ? ` · ${displayNameForCharacter(call.active_character)}` : ""}
                        </Link>
                        <Tag tone={OUTCOME_TONES[outcome.status]}>{OUTCOME_LABELS[outcome.status]}</Tag>
                        <span>{outcome.text}</span>
                      </p>
                      {describeCallList(call) ? <p className="adm2-help">{describeCallList(call)}</p> : null}
                      {outcome.todo ? <p className="adm2-help">→ {outcome.todo}</p> : null}
                    </li>
                  ))}
                </ul>
              </>
            ) : null}
          </EnvironmentFold>
        </div>
      ))}
    </section>
  );
}

function GapsAnswer({ read, doubtful }: { read: EnvironmentComparisonRead; doubtful: (id: string) => boolean }) {
  const rows = ENVIRONMENTS.filter((environment) => environment.id !== REFERENCE_ENVIRONMENT).map((environment) => {
    const gaps = environmentGaps(read.comparison.fields, read.reference, environment.id, REFERENCE_ENVIRONMENT);
    return { environment, ...gaps, others: gaps.technical.reduce((sum, group) => sum + group.count, 0) };
  });
  const away = rows.filter(({ visible }) => visible.length > 0).map(({ environment }) => environment.id);
  const unsure = rows.some(({ environment }) => doubtful(environment.id));
  return (
    <section className="adm2-card" aria-label="Qui ne suit pas la sandbox d’Ulrich ?">
      <div className="adm2-card-head">
        <h2>Qui ne suit pas la sandbox d’Ulrich ?</h2>
        <HelpTip subject="Qui ne suit pas la sandbox d’Ulrich ?">
          Pour aligner un environnement : ouvrir la page du réglage dans cet environnement et y mettre la valeur d’Ulrich. Les exceptions voulues (état émotionnel, questions complémentaires) ne sont pas comptées.
        </HelpTip>
      </div>
      <p className="adm2-headline">
        {away.length > 0 ? `Différent pour le joueur : ${names(away)}.` : "Aucune différence lue pour le joueur."}{unsure ? " Lecture incomplète : à confirmer." : ""}
      </p>
      {rows.map(({ environment, visible, technical, others }) => (
        <div key={environment.id} data-environment-gaps={environment.id}>
          <EnvironmentFold title={environment.label} answer={(
            <>
              {visible.length > 0 ? <Tag tone="watch">{plural(visible.length, "différence")} pour le joueur</Tag>
                : doubtful(environment.id) ? <Tag tone="watch">lecture non confirmée</Tag>
                  : others > 0 ? <Tag>0 différence pour le joueur</Tag> : <Tag tone="ok">suit la référence</Tag>}
              {others > 0 ? <span>{others} autre{others > 1 ? "s" : ""} champ{others > 1 ? "s" : ""}</span> : null}
            </>
          )}>
            <ul className="adm2-items">
              {visible.map((gap) => (
                <li key={gap.id}>
                  <p className="adm2-item-name"><strong>{gap.label}</strong></p>
                  <p>Ulrich : <strong>{gap.wanted}</strong> · {environment.label} : <strong>{gap.actual}</strong></p>
                  <p className="adm2-help">Effet : {gap.effect}</p>
                </li>
              ))}
            </ul>
            {technical.length > 0 ? (
              <p className="adm2-help">Autres champs différents, détaillés dans « Tous les champs, un par un » : {technical.map((group) => `${GROUP_LABELS[group.title] ?? group.title} (${group.count})`).join(", ")}.</p>
            ) : null}
            {visible.length === 0 && technical.length === 0 ? <p className="adm2-help">Aucun écart lu.</p> : null}
          </EnvironmentFold>
        </div>
      ))}
    </section>
  );
}

const CLASSIFICATION_TONES: Record<FieldClassification, "watch" | "shared" | undefined> = { different: "watch", exception: "shared", identical: undefined };
const STATUSES: readonly FieldClassification[] = ["different", "exception", "identical"];

function PlayerSettings({ sorted, counts, environments, reference }: {
  sorted: readonly FieldComparison[]; counts: Record<FieldClassification, number>; environments: EnvironmentComparisonRead["comparison"]["coverage"]; reference: ReferenceReport;
}) {
  const [status, setStatus] = useState<FieldClassification | "all">("different");
  const [domain, setDomain] = useState("");
  const [query, setQuery] = useState("");
  const domains = useMemo(() => [...new Set(sorted.map(({ field }) => field.domain))], [sorted]);
  const asked = plainText(query);
  const shown = sorted.filter(({ field, classification }) => (status === "all" || classification === status)
    && (!domain || field.domain === domain)
    && (!asked || plainText(`${field.label} ${field.effect} ${sourceText(field.source)}`).includes(asked)));
  return (
    <section className="adm2-card" aria-label="Réglages vus ou entendus par le joueur">
      <div className="adm2-card-head">
        <h2>Réglages vus ou entendus par le joueur</h2>
        <HelpTip subject="Réglages vus ou entendus par le joueur">Valeur qui s’applique (défaut du code compris) et différences entre environnements.</HelpTip>
      </div>
      <div className="adm2-filters adm2-filters-in">
        <Segments<FieldClassification | "all"> label="Statut" value={status} onChange={setStatus}
          options={[...STATUSES.map((value) => ({ value, label: `${CLASSIFICATION_LABELS[value]} (${counts[value]})` })), { value: "all" as const, label: `Tous (${sorted.length})` }]} />
        <label>Domaine
          <select className="adm2-input" value={domain} onChange={(event) => setDomain(event.target.value)}>
            <option value="">Tous</option>
            {domains.map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
        </label>
        <label>Chercher un réglage<input type="search" className="adm2-input" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
      </div>
      {shown.length === 0 ? <p className="adm2-empty" role="status">Aucun réglage pour ces filtres.</p> : (
        <div className="adm2-table-scroll" tabIndex={0} role="region" aria-label="Tableau des réglages">
          <table className="adm2-table adm2-table-pinned">
            <thead>
              <tr>
                <th scope="col">Réglage</th>
                <th scope="col">Statut</th>
                {environments.map(({ environmentId, publishedVersion }) => (
                  <th key={environmentId} scope="col">{environmentLabel(environmentId)}<div className="adm2-help">orchestration {publishedVersion === null ? "non publiée" : `n° ${publishedVersion}`}</div></th>
                ))}
              </tr>
            </thead>
            <tbody>{shown.map((comparison) => <PlayerSetting key={comparison.field.id} comparison={comparison} reference={reference} />)}</tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function PlayerSetting({ comparison: { field, values, classification }, reference }: { comparison: FieldComparison; reference: ReferenceReport }) {
  return (
    <tr data-field={field.id}>
      <th scope="row">
        {field.label}
        <div className="adm2-help">{field.domain} · {field.effect}</div>
        <div className="adm2-help adm2-mono">{sourceText(field.source)}</div>
      </th>
      <td>
        <Tag tone={CLASSIFICATION_TONES[classification]}>{CLASSIFICATION_LABELS[classification]}</Tag>
        {field.nature !== "experience" ? <div className="adm2-help">{NATURE_LABELS[field.nature]}</div> : null}
      </td>
      {values.map((entry) => {
        const off = isOffReference(reference, ...referenceLocation(field.source), entry.environmentId);
        return (
          <td key={entry.environmentId} className={off ? "adm2-cell-changed" : undefined} data-environment={entry.environmentId} data-off-reference={off || undefined}>
            {entry.display}
            {off ? <div><strong>différent d’Ulrich</strong></div> : null}
            <div className="adm2-help">
              {PROVENANCE_LABELS[entry.provenance]}{entry.provenance === "published-version" && entry.versionNumber !== null ? ` n° ${entry.versionNumber}` : ""}
            </div>
            {entry.callCopyDisplay !== null ? <div className="adm2-help">copie de l’appel : <strong>{entry.callCopyDisplay}</strong></div> : null}
          </td>
        );
      })}
    </tr>
  );
}

function ReferenceTable({ report }: { report: ReferenceReport }) {
  const [showAll, setShowAll] = useState(false);
  const total = report.environments.reduce((sum, entry) => sum + entry.anomalies, 0);
  const groups = shownReferenceGroups(report, showAll);
  return (
    <section className="adm2-card" aria-label="Écarts à la sandbox d’Ulrich, champ par champ">
      <div className="adm2-card-head">
        <h2>Écarts à la sandbox d’Ulrich, champ par champ</h2>
        <HelpTip subject="Écarts champ par champ">
          {report.fieldCount} champs comparés : réglages ava_*, personnages, copies des fiches, orchestration publiée. Exceptions voulues (état émotionnel, questions complémentaires) : montrées, jamais comptées.
        </HelpTip>
      </div>
      <div className="adm2-line">
        <div className="adm2-with-tip">
          {report.environments.filter(({ environmentId }) => environmentId !== REFERENCE_ENVIRONMENT).map(({ environmentId, anomalies, exceptions }) => (
            <Tag key={environmentId} tone={anomalies > 0 ? "watch" : undefined}>
              {environmentLabel(environmentId)} : {plural(anomalies, "écart")}{exceptions > 0 ? ` · ${plural(exceptions, "exception")}` : ""}
            </Tag>
          ))}
        </div>
        <label className="adm2-check"><input type="checkbox" checked={showAll} onChange={(event) => setShowAll(event.target.checked)} />Montrer aussi les champs identiques</label>
      </div>
      {groups.length === 0 ? <p className="adm2-empty">Aucun champ ne s’écarte de la référence.</p> : (
        <>
          {total === 0 ? <p className="adm2-help">Seules des exceptions voulues s’écartent.</p> : null}
          <div className="adm2-table-scroll" tabIndex={0} role="region" aria-label="Tableau champ par champ">
            <table className="adm2-table adm2-table-pinned">
              <thead><tr><th scope="col">Champ</th>{report.environments.map(({ environmentId }) => <th key={environmentId} scope="col">{environmentLabel(environmentId)}</th>)}</tr></thead>
              {groups.map((group) => (
                <tbody key={group.id}>
                  <tr className="adm2-table-group"><th scope="rowgroup">{group.title}</th><td colSpan={report.environments.length} /></tr>
                  {group.rows.map((row) => (
                    <tr key={row.path} data-reference-path={`${group.id}|${row.path}`}>
                      <th scope="row" className="adm2-mono">{row.path}{row.exception ? <div><Tag tone="shared">Exception voulue</Tag></div> : null}</th>
                      {row.cells.map((cell) => {
                        const off = cell.status !== "same" && !row.exception;
                        return (
                          <td key={cell.environmentId} className={off ? "adm2-cell-changed" : undefined} data-environment={cell.environmentId} data-off-reference={off || undefined}>
                            {cell.display}
                            {off ? <div><strong>{offReferenceText(cell)}</strong></div> : null}
                            {cell.inherited ? <div className="adm2-help">hérité de la production</div> : null}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              ))}
            </table>
          </div>
        </>
      )}
    </section>
  );
}
