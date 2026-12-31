import { useCallback, useMemo } from "react";
import { Link } from "react-router-dom";
import { checkIndexState, countMeasuredTurns } from "@/components/admin/models/ragChecks";
import { formatDate, memoryBudget, SELECTABLE_PROFILES } from "@/components/admin/models/ragText";
import { useRagSettings } from "@/components/admin/models/useRagSettings";
import { ChangesInBar } from "@/components/adminV2/ChangesInBar";
import { settingFact } from "@/components/adminV2/facts";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { Fold } from "@/components/adminV2/Levels";
import { Segments } from "@/components/adminV2/Segments";
import { FactRow, SettingField } from "@/components/adminV2/SettingField";
import { changedFieldsSaver, useFieldNames, useSettingForm, type SettingForm } from "@/components/adminV2/settingForm";
import { SettingCard } from "@/components/adminV2/SettingRow";
import { Stat } from "@/components/adminV2/Stat";
import { useConfirm } from "@/components/adminV2/useConfirm";
import { useRead } from "@/components/adminV2/useRead";
import { RAG_DEGRADED_MODE_DEADLINE_MS } from "@/config/experienceRuntime";
import { adminTabPath } from "@/services/adminNavigation";
import { RAG_EMBEDDING_PROFILES, type RagEmbeddingProfileId, type RagMetricsPeriod } from "@/services/ragIndexService";
import { loadGameplaySettingsFromDB, type GameplaySettings } from "@/services/settingsService";
import { checkSettingsReadable } from "../cockpit/cockpitReads";

type Rag = ReturnType<typeof useRagSettings>;
const number = (value: number) => value.toLocaleString("fr-CH");
const PERIODS: ReadonlyArray<{ value: RagMetricsPeriod; label: string }> = [{ value: "24h", label: "24 h" }, { value: "7d", label: "7 jours" }, { value: "30d", label: "30 jours" }, { value: "all", label: "Tout" }];

const SORTERS = [
  { value: "rerank-3-lite", label: "rerank-3-lite : nouvelle génération, même prix (à valider)" },
  { value: "rerank-3", label: "rerank-3 : nouvelle génération, qualité maximale" },
  { value: "rerank-2.5-lite", label: "rerank-2.5-lite : temps réel, recommandé" },
  { value: "rerank-2.5", label: "rerank-2.5 : qualité maximale" },
];

const VARIANTS: ReadonlyArray<{ value: GameplaySettings["MAX_PROMPT_VARIANT"]; label: string; status: string; text: string }> = [
  { value: "legacy", label: "Legacy", status: "Retour arrière", text: "L’ancien fonctionnement, gardé pour revenir en arrière." },
  { value: "optimized_v3", label: "Optimized v3", status: "Version retenue", text: "Consignes de taille limitée, mémoire rangée, rien de répété." },
  { value: "rich_v2", label: "Rich v2", status: "Comparaison qualité", text: "Garde plus de la richesse de la fiche Notion, avec des consignes plus longues." },
  { value: "compact_v1", label: "Compact v1", status: "Témoin compact", text: "Ancienne version courte des consignes : utile pour comparer, moins riche pour le personnage." },
];
const variantName = (value: unknown) => VARIANTS.find((variant) => variant.value === value)?.label ?? String(value);

const PROFILE_TEXT: Record<RagEmbeddingProfileId, string> = {
  "voyage-4-realtime": "Bonne qualité d’index, avec une question rapide à chercher.",
  "voyage-context-4-quality": "Chaque morceau est lu avec le contexte de toute sa page Notion. À valider face à l’attente de la voix.",
  "voyage-3-legacy": "Ancien index, gardé pour un retour arrière. Voyage le classe parmi ses anciennes générations.",
  "openai-legacy": "Index de compatibilité. Il ne sert de secours que s’il a été construit.",
};

function Results({ rag }: { rag: Rag }) {
  const { metricsPeriod: period, dashboard } = rag;
  const turns = useRead(useCallback(() => countMeasuredTurns(period), [period]));
  const metrics = dashboard?.metrics.period === period && !rag.dashboardError ? dashboard.metrics : null;
  const waiting = !metrics && !rag.dashboardError;
  const failed = Boolean(turns.error || rag.dashboardError);
  const show = (value: string | null | undefined) => (failed ? "Non lu" : waiting ? "…" : value ?? null);
  const total = turns.value?.period === period && !turns.error ? turns.value.count : null;
  const cut = metrics && total !== null && total > metrics.sampleSize && metrics.sampleSize > 0;
  return (
    <section className="adm2-card" aria-label="Résultats observés en jeu">
      <div className="adm2-card-head">
        <h2>Résultats observés en jeu</h2>
        <HelpTip subject="Résultats observés en jeu">Mesures des recherches faites pendant les vraies conversations, tous les environnements ensemble. Source : voice_turn_events. « Pas de mesure » ne veut jamais dire zéro.</HelpTip>
        <div className="adm2-push"><Segments label="Période des mesures" options={PERIODS} value={period} onChange={(next) => rag.setMetricsPeriod(next)} /></div>
      </div>
      {failed ? <p role="alert" className="adm2-notice adm2-notice-bad">Mesures non lues ({turns.error ?? rag.dashboardError}). <button type="button" className="adm2-button" onClick={() => { turns.reload(); void rag.refreshDashboard(); }}>Réessayer</button></p> : null}
      <div className="adm2-stats adm2-stats-in">
        <Stat label="Échantillon analysé" value={show(metrics?.sampleSize ? number(metrics.sampleSize) : "Aucun tour")} unit={metrics?.sampleSize && !failed ? "tours" : undefined}
          detail={failed || waiting ? undefined : metrics?.sampleSize === 0 && total ? `Aucun parmi les événements les plus récents, sur ${number(total)} tours mesurés.` : cut ? `Les plus récents, sur ${number(total!)} tours mesurés. Dernier : ${formatDate(metrics.lastMeasuredAt)}` : metrics?.sampleSize ? `Dernier : ${formatDate(metrics.lastMeasuredAt)}` : "Jouez une partie pour créer des mesures."} />
        <Stat label="Recherche, un tour sur deux" help="Latence RAG p50 : la moitié des recherches est plus rapide." value={show(metrics?.p50Ms != null ? `${number(metrics.p50Ms)} ms` : null)} detail="Cible : 250 ms" />
        <Stat label="Recherche, tours lents" help="Latence RAG p95 : un tour sur vingt est plus lent encore." value={show(metrics?.p95Ms != null ? `${number(metrics.p95Ms)} ms` : null)} detail={`Limite en jeu : ${number(RAG_DEGRADED_MODE_DEADLINE_MS)} ms`} />
        <Stat label="Tours sans résultat" value={show(metrics?.missRate != null ? `${Math.round(metrics.missRate * 100)} %` : null)} detail="Questions sans aucun souvenir trouvé" />
      </div>
    </section>
  );
}

function IndexInUse({ rag, error, declared, onRefresh }: { rag: Rag; error: string | null; declared: boolean | undefined; onRefresh: () => void }) {
  const { dashboard } = rag;
  const index = dashboard?.state ?? null;
  return (
    <section className="adm2-card" aria-label="Index utilisé">
      <div className="adm2-card-head">
        <h2>Index utilisé</h2>
        <span className="adm2-tag adm2-tag-shared">Partagé avec la production</span>
        <HelpTip subject="Index utilisé">L’index est la liste des textes où le jeu cherche les souvenirs. État lu dans Lovable Cloud, le même que celui de la recherche du jeu (query-rag). Ancien nom : « Index effectif ».</HelpTip>
        <button type="button" className="adm2-button" disabled={rag.loadingDashboard} onClick={onRefresh}>{rag.loadingDashboard ? "Lecture…" : "Actualiser"}</button>
      </div>
      {error ? (
        <p role="alert" className="adm2-notice adm2-notice-bad">
          État de l’index non lu ({error}). S’il s’agit d’une installation incomplète, la migration 20260805120000_rag_embedding_profiles.sql est à appliquer dans Lovable Cloud avant toute construction.
        </p>
      ) : !dashboard || (!index && declared === undefined) ? <p className="adm2-help">Lecture de l’index…</p> : !index ? (
        <p role="alert" className="adm2-notice adm2-notice-bad">Aucun index n’est déclaré actif : la recherche de souvenirs du jeu échoue. Activez-en un ci-dessous.</p>
      ) : (
        <>
          <p className="adm2-item-name">
            <strong>{RAG_EMBEDDING_PROFILES[index.active_profile]?.label ?? index.active_profile}</strong>
            {index.status === "active" ? <span className="adm2-tag adm2-tag-ok">Compatible et actif</span>
              : <span className="adm2-tag adm2-tag-bad">{index.status === "building" ? "En construction" : "Dernière construction en échec"}</span>}
          </p>
          <dl className="adm2-facts">
            <div><dt>Documents</dt><dd className="adm2-mono">{index.document_model}</dd><dd className="adm2-help">à chaque synchro Notion</dd></div>
            <div><dt>Questions</dt><dd className="adm2-mono">{index.query_model}</dd><dd className="adm2-help">à chaque tour</dd></div>
            <div><dt>Format</dt><dd>{number(index.dimension)} dimensions, {index.dtype}</dd><dd className="adm2-help">{index.chunking_strategy}</dd></div>
            <div><dt>Contenu</dt><dd>{number(index.total_chunks)} textes</dd><dd className="adm2-help">comptés à la dernière construction</dd></div>
            <div><dt>Dernière reconstruction</dt><dd>{formatDate(index.last_rebuild_at)}</dd></div>
          </dl>
        </>
      )}
    </section>
  );
}

function ChangeIndex({ rag, unread, declared }: { rag: Rag; unread: boolean; declared: boolean | undefined }) {
  const { dashboard, buildingProfile, activatingProfile } = rag;
  const busy = buildingProfile || activatingProfile;
  const active = unread ? undefined : dashboard?.state?.active_profile;
  return (
    <Fold title="Changer d’index" count={1}>
      <section className="adm2-card" aria-label="Changer d’index">
        <FactRow id="modeles-index-actif" group immediate>
          {() => <strong>{unread ? "Non lu" : active ? RAG_EMBEDDING_PROFILES[active]?.label : dashboard && declared === false ? "Aucun" : "…"}</strong>}
        </FactRow>
        <p className="adm2-help">Un index se construit à côté avant d’être activé. Enregistrer les autres réglages ne le change jamais. L’ancien index est gardé pour un retour arrière.</p>
        {busy ? <p role="status" className="adm2-notice">{buildingProfile ? "Construction dans Lovable Cloud… Restez sur cette page : le résultat s’affiche ici." : "Activation…"}</p> : null}
        {rag.indexOutcome && !busy ? <p role="alert" className="adm2-notice adm2-notice-bad">{rag.indexOutcome}</p> : null}
        <ul className="adm2-items adm2-models">
          {SELECTABLE_PROFILES.map((id) => {
            const profile = RAG_EMBEDDING_PROFILES[id];
            const count = dashboard?.profileCounts[id];
            return (
              <li key={id} aria-label={profile.label}>
                <div className="adm2-lines">
                  <div className="adm2-item-name">
                    <strong>{profile.label}</strong>
                    {active === id ? <span className="adm2-tag adm2-tag-ok">Actif</span> : null}
                    {profile.recommended ? <span className="adm2-tag adm2-tag-shared">Recommandé</span> : null}
                    {profile.experimental ? <span className="adm2-tag adm2-tag-watch">En essai</span> : null}
                  </div>
                  <p>{PROFILE_TEXT[id]}{profile.experimental ? " Le choisir ne change rien tant qu’il n’est pas construit ou activé." : ""}</p>
                  <p className="adm2-help">Documents <span className="adm2-mono">{profile.documentModel}</span> · questions <span className="adm2-mono">{profile.queryModel}</span> · {number(profile.dimension)} dimensions</p>
                  <p className="adm2-help">{!dashboard ? "Lecture du contenu…" : count === undefined ? "Contenu non lu" : count === 0 ? "Pas encore construit" : `${number(count)} textes présents`}</p>
                </div>
                {active === id ? null : (
                  <div className="adm2-actions">
                    {count ? <button type="button" className="adm2-button" disabled={busy || unread} aria-label={`Activer l’index existant ${profile.label}`} onClick={() => void rag.handleActivateExistingProfile(id)}>Activer l’index existant</button> : null}
                    <button type="button" className="adm2-button" disabled={busy || unread || !dashboard} aria-label={`Construire et activer ${profile.label}`} onClick={() => void rag.handleBuildProfile(id)}>Construire et activer</button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </Fold>
  );
}

function SearchSettings({ rag, form, known }: { rag: Rag; form: SettingForm; known: boolean }) {
  const { gameplay } = rag;
  const off = gameplay.RAG_RERANK_ENABLED ? undefined : "Seulement quand le tri est allumé.";
  const kept = Math.min(gameplay.RAG_TOP_K, rag.effectiveMaxItems);
  return (
    <div className="adm2-stack">
      <div className="adm2-cards">
        <SettingCard title="Recherche">
          <SettingField form={form} id="modeles-seuil" path={["RAG_MATCH_THRESHOLD"]} more="Écarte les souvenirs trop éloignés, avant le tri. À régler de nouveau après chaque changement d’index, avec « Mémoire » des Essais. Réglé pour le français : une session en anglais ou en allemand retire 0,10 d’elle-même." />
          <p className="adm2-help adm2-landmark">Bas : plus de souvenirs, plus de bruit. Haut : plus précis, mais parfois rien.</p>
          <SettingField form={form} id="modeles-candidats" path={["RAG_RETRIEVE_K"]} min={Math.max(1, gameplay.RAG_TOP_K)} max={60} />
          <p className="adm2-help adm2-landmark">Bas : rapide, mais un fait mal classé est perdu. Haut : trouve mieux, plus lent et plus cher.</p>
          {gameplay.RAG_RETRIEVE_K < gameplay.RAG_TOP_K ? <p className="adm2-notice">{gameplay.RAG_RETRIEVE_K} souvenirs examinés pour {gameplay.RAG_TOP_K} gardés : la recherche en examine au moins {gameplay.RAG_TOP_K}.</p> : null}
          <SettingField form={form} id="modeles-gardes" path={["RAG_TOP_K"]} />
          <p className="adm2-help adm2-landmark">Un personnage en reçoit {rag.effectiveMaxItems} au plus. Au-delà, cela sert au diagnostic.</p>
          <SettingField form={form} id="modeles-recherche-double" path={["RAG_QUERY_FUSION"]} />
        </SettingCard>
        <SettingCard title="Tri" help="Ancien nom : « Reranking ». Le tri reçoit la même question que la recherche, avec une consigne qui préfère les faits racontés clairement. Les modèles sont multilingues.">
          <SettingField form={form} id="modeles-tri-actif" path={["RAG_RERANK_ENABLED"]} />
          <SettingField form={form} id="modeles-tri-modele" path={["RAG_RERANK_MODEL"]} options={SORTERS} blocked={off} stacked more="Les modèles « lite » sont faits pour la voix, sensible à l’attente. Les autres servent surtout à comparer." />
          <SettingField form={form} id="modeles-tri-coupe" path={["RAG_RERANK_TRUNCATION"]} blocked={off} />
        </SettingCard>
      </div>
      <SettingCard title="Place réservée aux souvenirs">
        <div className="adm2-stats adm2-stats-in">
          <Stat label="Souvenirs donnés" value={`${kept} / ${rag.effectiveMaxItems}`} detail="Sans doublon" />
          <Stat label="Place par souvenir" value={number(rag.effectiveItemChars)} unit="caractères" detail={`Version des consignes : ${variantName(gameplay.MAX_PROMPT_VARIANT)}`} />
          <Stat label="Place totale" value={number(rag.effectiveTotalChars)} unit="caractères" detail="À part de la mémoire de la conversation" />
        </div>
        <p className="adm2-item-name">
          <span className={`adm2-tag adm2-tag-${rag.hasChanges || !known ? "watch" : "ok"}`}>{rag.hasChanges ? "Votre brouillon n’affecte pas encore le jeu" : known ? "Réglages des prochains tours" : "Non lu"}</span>
          {rag.hasChanges ? <button type="button" className="adm2-button" disabled={rag.saving} onClick={rag.cancel}>Annuler les modifications</button> : null}
        </p>
      </SettingCard>
    </div>
  );
}

function PromptVersion({ rag, form, known }: { rag: Rag; form: SettingForm; known: boolean }) {
  return (
    <section className="adm2-card" aria-label={settingFact("modeles-variante-prompt").label}>
      <SettingField form={form} id="modeles-variante-prompt" path={["MAX_PROMPT_VARIANT"]} stacked show={variantName} more="Change les consignes, la mémoire et la place des souvenirs, au prochain tour après l’enregistrement.">
        {({ value, onChange }) => (
          <div className="adm2-stack adm2-plain" role="radiogroup" aria-label={settingFact("modeles-variante-prompt").label}>
            <p className="adm2-help">Optimized v3 est la version retenue. Les autres servent à comparer ou à revenir en arrière.</p>
            {VARIANTS.map((variant) => (
              <label key={variant.value} className="adm2-choice">
                <input type="radio" name="modeles-variante-prompt" checked={value === variant.value} onChange={() => onChange(variant.value)} />
                <span>
                  <span className="adm2-item-name">
                    <strong>{variant.label}</strong><span className="adm2-tag">{variant.status}</span>
                    {rag.saved.MAX_PROMPT_VARIANT === variant.value ? <span className={`adm2-tag adm2-tag-${known ? "ok" : "watch"}`}>{known ? "Actif" : "Non lu"}</span> : null}
                  </span>
                  <span className="adm2-help">{variant.text} Place des souvenirs : {number(memoryBudget(variant.value).effectiveTotalChars)} caractères.</span>
                </span>
              </label>
            ))}
          </div>
        )}
      </SettingField>
    </section>
  );
}

/** « Mémoire »: what the search gives in the game, the index it reads, then how it searches. */
export default function MemoryPage() {
  const { confirm, dialog } = useConfirm();
  const names = useFieldNames();
  const saveChanged = useMemo(() => changedFieldsSaver<GameplaySettings>("ava_gameplay_settings", names), [names]);
  const rag = useRagSettings({ saveChanged, confirm });
  const { gameplay, saved, loading, dashboard } = rag;
  const readable = useRead(checkSettingsReadable);
  const indexState = useRead(checkIndexState);
  const form = useSettingForm({ value: gameplay, saved, setValue: rag.setGameplay, names });
  const known = !readable.error;
  const declared = indexState.value?.declared;
  // A refused reading and « no index declared » both come back without a state: only the second one is an alarm.
  const indexError = indexState.error ?? (rag.dashboardError || (dashboard?.migrationMissing ? "lecture refusée"
    : dashboard && !dashboard.state && declared ? "deux lectures différentes, actualiser" : null));
  const unread = indexError !== null;
  const index = unread ? null : dashboard?.state;
  const summary = {
    embedding_profile: unread ? "non lu" : index?.active_profile ?? null,
    document_model: unread ? "non lu" : index?.document_model ?? null,
    query_model: unread ? "non lu" : index?.query_model ?? null,
    reranker: gameplay.RAG_RERANK_ENABLED ? gameplay.RAG_RERANK_MODEL : null,
    cosine_threshold: gameplay.RAG_MATCH_THRESHOLD,
    query_fusion: gameplay.RAG_QUERY_FUSION === true,
    retrieve_k: gameplay.RAG_RETRIEVE_K,
    top_k: gameplay.RAG_TOP_K,
    max_memories_injected: Math.min(gameplay.RAG_TOP_K, rag.effectiveMaxItems),
    rag_prompt_budget_chars: rag.effectiveTotalChars,
  };

  return (
    <div className="adm2-stack" data-testid="memory-page">
      {dialog}
      <ChangesInBar form={form} disabled={loading} />
      {readable.error ? (
        <p role="alert" className="adm2-notice adm2-notice-bad">
          Réglages non lus ({readable.error}). Ceux de cette page viennent de la copie de ce navigateur ou des valeurs de départ : rien ne dit que c’est ce que le jeu utilise.
        </p>
      ) : null}
      <Results rag={rag} />
      <IndexInUse rag={rag} error={indexError} declared={declared} onRefresh={() => { rag.setIndexOutcome(""); indexState.reload(); void rag.refreshDashboard(); }} />
      <div>
        <ChangeIndex rag={rag} unread={unread} declared={declared} />
        {loading ? <p className="adm2-empty">Lecture des réglages…</p> : (
          <>
            <Fold title="Recherche et tri des souvenirs" count={7}
              changed={form.count(["RAG_MATCH_THRESHOLD"], ["RAG_RETRIEVE_K"], ["RAG_TOP_K"], ["RAG_QUERY_FUSION"], ["RAG_RERANK_ENABLED"], ["RAG_RERANK_MODEL"], ["RAG_RERANK_TRUNCATION"])}>
              <SearchSettings rag={rag} form={form} known={known} />
            </Fold>
            <Fold title="Réglage de test : version des consignes" count={1} changed={form.count(["MAX_PROMPT_VARIANT"])}><PromptVersion rag={rag} form={form} known={known} /></Fold>
            <Fold title="Réglages en cours, résumés" note={!known ? "non lu, voir l’alerte en haut de la page" : rag.hasChanges ? "avec vos changements pas encore enregistrés" : "ce qui est enregistré"}>
              <pre className="adm2-pre adm2-mono" tabIndex={0} aria-label="Réglages en cours, résumés">{JSON.stringify(summary, null, 2)}</pre>
              <p className="adm2-help">Pour comparer sans changer le jeu : <Link className="adm2-link" to={adminTabPath("max-test")}>Essais, Mémoire</Link>.</p>
            </Fold>
          </>
        )}
      </div>
    </div>
  );
}
