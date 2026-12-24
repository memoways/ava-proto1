import { useState } from "react";
import * as Tabs from "@radix-ui/react-tabs";
import { Link } from "react-router-dom";
import { gmDraftOf, gmTextLength } from "@/components/admin/gm/gmVersions";
import { useGameMasterTrial } from "@/components/admin/gm/useGameMasterTrial";
import { ChangesInBar } from "@/components/adminV2/ChangesInBar";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { Fold } from "@/components/adminV2/Levels";
import type { ShownChange } from "@/components/adminV2/settingForm";
import { SettingCard } from "@/components/adminV2/SettingRow";
import { adminV2TabPath } from "@/services/adminV2Menu";
import { DEFAULT_DIRECTOR_CONFIG } from "@/services/experienceOrchestration";
import type { GmSettingId } from "@/services/gmSettingsRegistry";
import type { ExperienceDirectorConfig } from "@/types";
import { GmField, SentText } from "./GmField";
import { gmDifferences, gmField, GM_MODES, type GmFieldId } from "./gmFields";
import { TrialView } from "./TrialView";
import { useSharedGmDraft, type SharedGmDraft } from "./useSharedGmDraft";
import { VersionCard, VersionsError } from "./VersionCard";

const VIEWS = [["reglages", "Réglages"], ["essai", "Essayer sans partie"], ["recu", "Ce qu’il reçoit"]] as const;

/** « Game Master » of the new admin. Same versions and same logic as the current panel. */
export default function GameMasterPage() {
  const shared = useSharedGmDraft();
  const { gm, form, confirm, dialog, locked } = shared;
  const trial = useGameMasterTrial(gm, { keepResults: true });
  const [view, setView] = useState<string>(VIEWS[0][0]);
  return (
    <div className="adm2-stack" data-testid="gm-page">
      {dialog}
      <ChangesInBar form={form} disabled={locked} />
      <VersionsError shared={shared} />
      {gm.loading && gm.versions.length === 0 ? <p className="adm2-help" role="status">Chargement…</p> : <VersionCard shared={shared} full><Differences shared={shared} /></VersionCard>}
      {gm.selected ? (
        <Tabs.Root value={view} onValueChange={setView}>
          <Tabs.List className="adm2-views" aria-label="Vue">
            {VIEWS.map(([value, label]) => <Tabs.Trigger key={value} value={value}>{label}</Tabs.Trigger>)}
          </Tabs.List>
          <Tabs.Content value="reglages" className="adm2-stack"><Settings shared={shared} /></Tabs.Content>
          <Tabs.Content value="essai" className="adm2-stack"><TrialView trial={trial} versionId={gm.selectedId} locked={locked} confirm={confirm} /></Tabs.Content>
          <Tabs.Content value="recu"><Received shared={shared} /></Tabs.Content>
        </Tabs.Root>
      ) : null}
    </div>
  );
}

/** What this version changes, against the one online then against the default values. */
function Differences({ shared: { gm, published } }: { shared: SharedGmDraft }) {
  const shown = { name: gm.name, config: gm.config };
  const plural = (count: number, one: string, many: string) => (count > 1 ? `${count} réglages ${many}` : count === 1 ? `1 réglage ${one}` : `Aucun réglage ${one}`);
  const fromOnline = published && published.id !== gm.selectedId ? gmDifferences(gmDraftOf(published), shown) : null;
  const fromDefault = gmDifferences(gmDraftOf({ name: "", config: DEFAULT_DIRECTOR_CONFIG }), shown);
  return (
    <>
      {fromOnline ? <Compared changes={fromOnline} text={`${plural(fromOnline.length, "différent", "différents")} de la version ${published?.version_number}, en ligne`} /> : null}
      <Compared changes={fromDefault} text={`${plural(fromDefault.length, "modifié", "modifiés")} par rapport au défaut`} />
    </>
  );
}

function Compared({ text, changes }: { text: string; changes: readonly ShownChange[] }) {
  if (changes.length === 0) return <p>{text}</p>;
  return (
    <details className="adm2-changes">
      <summary>{text}</summary>
      <ul>
        {changes.map(({ path, label, before, after }) => (
          <li key={path.join("\u0000")}>
            <span>{label}</span>
            <span><del>{before}</del> <span aria-hidden>→</span><span className="adm2-only-read"> devient </span> <strong>{after}</strong></span>
          </li>
        ))}
      </ul>
    </details>
  );
}

function Settings({ shared: { gm, form, locked } }: { shared: SharedGmDraft }) {
  const { config } = gm;
  const { gmMode } = config.editor;
  const field = (id: GmFieldId, sent?: GmSettingId, blocked?: string) => (
    <GmField form={form} id={id} config={config} sent={sent} disabled={locked} blocked={locked ? undefined : blocked} />
  );
  const changed = (...ids: GmFieldId[]) => form.count(...ids.map((id) => gmField(id).path));
  return (
    <>
      <div className="adm2-split adm2-split-side">
        <div className="adm2-stack">
          <SettingCard title="Ce qu’il a le droit de faire">
            {field("gm-mode", "gmMode")}
            {field("gm-allow-cinematics", "allowCinematics")}
          </SettingCard>
          <SettingCard title="Quand le joueur dérape">
            {gmMode !== "full" ? <p className="adm2-notice" role="status">Sans effet pour l’instant : ces réglages passent par le conseil au personnage, transmis seulement en « Fort ».</p> : null}
            {field("gm-derail-tolerance", "derailTolerance")}
            {field("gm-false-status", "falseStatusGuidance")}
          </SettingCard>
        </div>
        <WhatItDoes config={config} />
      </div>
      <div>
        <Fold title="Ce qu’il doit savoir" count={3} changed={changed("gm-project-context", "gm-open-questions", "gm-custom-instructions")}>
          <section className="adm2-card" aria-label="Ce qu’il doit savoir">
            <GmField form={form} id="gm-project-context" config={config} sent="projectContext" disabled={locked} rows={8} />
            {field("gm-open-questions", "openQuestions")}
            {field("gm-custom-instructions", "customInstructions")}
          </section>
        </Fold>
        <Fold title="Ses conseils au personnage" count={3} changed={changed("gm-tone", "gm-guidance-length", "gm-director-timeout")}>
          <section className="adm2-card" aria-label="Ses conseils au personnage">
            {field("gm-tone", "tone")}
            {field("gm-guidance-length", "guidanceLength")}
            {field("gm-director-timeout", "directorTimeoutMs")}
          </section>
        </Fold>
        <Fold title="Ses priorités" note="4 réglages experts" changed={form.count(["config", "editor", "priorityLevels"])}>
          <section className="adm2-card" aria-label="Ses priorités">
            <p className="adm2-help">Ce qui passe d’abord quand deux objectifs se contredisent.{gmMode === "off" ? " Sans effet : le Game Master est sur « Off »." : ""}</p>
            {field("gm-priority-narrative-continuity")}
            {field("gm-priority-player-engagement")}
            {field("gm-priority-safety")}
            {field("gm-priority-pace")}
            <div className="adm2-sent"><SentText id="priorities" config={config} /></div>
          </section>
        </Fold>
        <Fold title="Par où commencer" note="Pour un premier essai">
          <section className="adm2-card" aria-label="Par où commencer">
            <ol className="adm2-notes adm2-start">
              <li>Créer un brouillon : les réglages ne se modifient que là.</li>
              <li>Dans <Link className="adm2-link" to={adminV2TabPath("character-attitude")}>Attitude et parole</Link> : allumer « Dire au personnage qui l’appelle », attitude « Demandeur d’aide mais pudique », vitesse « Équilibrée ».</li>
              <li>Ici : tolérance « Moyenne », et « Réagir si le joueur ment sur son rôle » allumé. Max et Emma peuvent être appelés.</li>
              <li>Laisser le reste, essayer sans partie, puis publier.</li>
            </ol>
            <p className="adm2-help">Changer un seul réglage à la fois entre deux essais, sinon on ne sait pas ce qui a produit l’effet.</p>
          </section>
        </Fold>
      </div>
      <p className="adm2-help">
        Dans la même version, réglé ailleurs : <Link className="adm2-link" to={adminV2TabPath("character-attitude")}>l’attitude des personnages et le cadre de l’appel</Link>, <Link className="adm2-link" to={adminV2TabPath("character-runtime")}>la liste des personnages</Link>.
      </p>
    </>
  );
}

/** What happens after each reply with the settings on the page: what a mode cuts is said, not guessed. */
function WhatItDoes({ config }: { config: ExperienceDirectorConfig }) {
  const { gmMode, allowCinematics } = config.editor;
  const on = gmMode !== "off";
  const full = on && gmMode !== "light";
  const lines: Array<[boolean, string, string]> = [
    [on, "Retient ce qui s’est dit", "la mémoire de la partie"],
    [on, "Suit la confiance du personnage", "contact, lien, confiance"],
    [on, "Fait évoluer l’état du personnage", "les cinq traits, pas à pas"],
    [on && allowCinematics, "Peut lancer une cinématique", on && !allowCinematics ? "coupé dans les réglages" : "si les règles vidéo l’acceptent"],
    [on, "Propose la fin de l’appel", on ? "sinon : le minuteur" : "le minuteur seulement"],
    [full, "Conseille le personnage", "pour la réplique suivante"],
    [full, "Propose un état de parole", "posé, tendu, à bout…"],
    [full, "Rappelle les sujets déjà abordés", "pour ne pas se répéter"],
  ];
  return (
    <section className="adm2-card" aria-label="Après chaque réplique">
      <div className="adm2-card-head">
        <h2>Après chaque réplique, il…</h2>
        <span className={`adm2-tag adm2-push${full ? " adm2-tag-ok" : " adm2-tag-watch"}`}>{GM_MODES.find(({ value }) => value === gmMode)?.label ?? "Fort"}</span>
      </div>
      <ul className="adm2-does">
        {lines.map(([does, what, how]) => (
          <li key={what} className={does ? undefined : "adm2-does-not"}>
            <span aria-hidden>{does ? "✓" : "–"}</span>
            <span><span className="adm2-only-read">{does ? "Oui : " : "Non : "}</span>{what}<small>{how}</small></span>
          </li>
        ))}
      </ul>
      {full ? null : <p className="adm2-help">Sans conseil transmis, trois réglages n’ont plus d’effet : la vitesse à laquelle il se confie, les dérapages et le mensonge sur le rôle.</p>}
    </section>
  );
}

function Received({ shared: { gm } }: { shared: SharedGmDraft }) {
  const builtin = gm.selected?.prompt.startsWith("builtin://");
  return (
    <section className="adm2-card" aria-label="Ce qu’il reçoit">
      <div className="adm2-card-head">
        <h2>Consignes exactes du Game Master</h2>
        <HelpTip subject="Ce qu’il reçoit">
          Dans l’ordre : la base de la version{builtin ? " (consignes intégrées au code)" : ""}, le bloc des réglages, puis le format de réponse. À chaque réplique s’ajoutent le personnage, le profil et l’attitude du joueur, la mémoire, l’état de la relation, la consigne appliquée, le temps écoulé, l’historique récent, le dernier échange, les vidéos disponibles et déjà jouées.
        </HelpTip>
      </div>
      <p className="adm2-help">Avec les réglages affichés, enregistrés ou non. Vos textes, attitude et cadre compris : <strong>{gmTextLength(gm.config).toLocaleString("fr-CH")} caractères au total</strong>. Plus c’est court, plus il répond vite.</p>
      <textarea className="adm2-input adm2-input-full adm2-received" rows={26} readOnly value={gm.gmReceivedPrompt} aria-label="Consignes reçues par le Game Master" />
    </section>
  );
}
