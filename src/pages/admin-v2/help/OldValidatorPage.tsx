import { useState } from "react";
import { useOldValidator, VALIDATOR_SETTINGS_KEY } from "@/components/admin/help/useOldValidator";
import { ChangesInBar } from "@/components/adminV2/ChangesInBar";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { Fold } from "@/components/adminV2/Levels";
import { SettingField } from "@/components/adminV2/SettingField";
import { changedFieldsSaver, useFieldNames, useSettingForm } from "@/components/adminV2/settingForm";
import { Stat } from "@/components/adminV2/Stat";
import { useConfirm } from "@/components/adminV2/useConfirm";
import { useRead } from "@/components/adminV2/useRead";
import type { AntiHallucinationValidatorSettings } from "@/services/settingsService";
import { checkSettingsReadable } from "../cockpit/cockpitReads";

const MODES = [
  { value: "off", label: "off — aucun appel validateur (défaut, zéro latence)" },
  { value: "observe", label: "observe — test non bloquant dans le simulateur" },
  { value: "enforce", label: "enforce — retry/fallback dans le simulateur" },
];

/** « Ancien validateur » of the new admin: nothing calls it any more, its settings are only kept. */
export default function OldValidatorPage() {
  const names = useFieldNames();
  const { confirm, dialog } = useConfirm();
  const [saveChanged] = useState(() => changedFieldsSaver<AntiHallucinationValidatorSettings>(VALIDATOR_SETTINGS_KEY, names));
  const { settings, savedSettings, setSettings, loading, saving, stats, trace, refreshTrace, merged, resetAfterQuestion } = useOldValidator({ saveChanged });
  const form = useSettingForm({ value: settings, saved: savedSettings, setValue: setSettings, names });
  const read = useRead(checkSettingsReadable);
  const known = !loading && read.value !== null && !read.error;

  return (
    <div className="adm2-stack" data-testid="old-validator-page">
      <ChangesInBar form={form} disabled={loading} />
      {dialog}
      <p className="adm2-notice adm2-notice-plain">
        <strong>Ancien, ne sert plus au jeu.</strong> Le validateur n’est pas exécuté dans le pipeline PRD4 live : les traces live l’indiquent comme « non exécuté ». Le simulateur et le banc d’essai ne l’appellent plus non plus. Ces réglages sont conservés, sans effet.
      </p>
      {read.error ? (
        <p className="adm2-notice adm2-notice-bad" role="alert"><strong>Réglages non lus ({read.error}).</strong> Ce qui suit vient de la copie de ce navigateur ou des valeurs du code.</p>
      ) : null}

      <div className="adm2-stats">
        <Stat label="Faits globaux" value={known ? String(stats.facts) : null} unit={stats.facts > 1 ? "entrées" : "entrée"} />
        <Stat label="Règles de blocage" value={known ? String(stats.rules) : null} unit={stats.rules > 1 ? "règles" : "règle"} />
      </div>

      <section className="adm2-card" aria-label="Validateur anti-hallucination">
        <div className="adm2-card-head">
          <h2>Validateur anti-hallucination</h2>
          <HelpTip subject="Validateur anti-hallucination">
            <strong>off</strong> : Max parle directement, sans deuxième appel LLM. À utiliser quand on stabilise sa voix éditoriale.{" "}
            <strong>observe</strong> : le simulateur exécutait le contrôle après coup, sans altérer sa réponse.{" "}
            <strong>enforce</strong> : le simulateur appliquait le comportement historique, retry puis fallback « Je ne peux pas l’affirmer… ».
          </HelpTip>
          <button type="button" className="adm2-button adm2-button-danger adm2-push" disabled={loading || saving} onClick={() => void resetAfterQuestion(confirm)}>Réinitialiser</button>
        </div>
        <SettingField form={form} id="aide-validateur-mode" path={["mode"]} options={MODES} stacked disabled={loading} />
        <SettingField form={form} id="aide-validateur-faits" path={["authorizedFacts"]} rows={8} disabled={loading}
          more="Une ligne = un fait durable que Max pouvait mobiliser si le tour restait cohérent." />
        <SettingField form={form} id="aide-validateur-regles" path={["blockedAssertionRules"]} rows={8} disabled={loading}
          more="Une ligne = une règle opérationnelle que le validateur devait faire respecter." />
      </section>

      <Fold title="Aperçu de la fusion validateur" note="ce que recevait le contrôle">
        <section className="adm2-card adm2-diagram" aria-label="Aperçu de la fusion">
          <div className="adm2-card-head">
            <h2>{trace?.updatedAt ? `Dernier tour observé : ${new Date(trace.updatedAt).toLocaleString("fr-CH")}` : "Aucune trace de tour"}</h2>
            <HelpTip subject="Aperçu de la fusion">
              Le validateur combinait ces listes avec le contexte autorisé du tour (RAG + brief pré-tour du Game Master). Les entrées globales et celles du tour sont concaténées puis dédupliquées (insensible à la casse) : cette liste fusionnée est exactement ce que le validateur recevait avant d’autoriser la synthèse vocale.
            </HelpTip>
            <button type="button" className="adm2-button adm2-push" onClick={refreshTrace}>Rafraîchir</button>
          </div>
          {trace?.updatedAt ? null : <p className="adm2-help">Le jeu n’enregistre plus cette trace dans le navigateur : seules les listes globales apparaissent.</p>}
          <div className="adm2-thirds">
            <Merged title="Faits autorisés (fusion)" globalLabel="globaux" global={merged.globalFacts} turn={merged.turnAllowed} items={merged.mergedFacts} />
            <Merged title="Assertions bloquées (fusion)" globalLabel="règles globales" global={merged.globalRules} turn={merged.turnBlocked} items={merged.mergedBlocked} />
            <Merged title="Sujets interdits (tour)" turn={merged.turnForbidden} items={merged.mergedForbidden} />
          </div>
        </section>
      </Fold>
    </div>
  );
}

function Merged({ title, globalLabel, global = [], turn, items }: { title: string; globalLabel?: string; global?: readonly string[]; turn: readonly string[]; items: readonly string[] }) {
  return (
    <div>
      <h3>{title}</h3>
      {globalLabel ? <Short label={globalLabel} items={global} /> : null}
      <Short label="brief du tour" items={turn} />
      <p><strong>Fusion envoyée au validateur ({items.length})</strong></p>
      {items.length === 0 ? <p className="adm2-help">aucune entrée</p> : <ul>{items.map((item) => <li key={item}>{item}</li>)}</ul>}
    </div>
  );
}

function Short({ label, items }: { label: string; items: readonly string[] }) {
  return (
    <>
      <p className="adm2-help">{label} ({items.length}){items.length === 0 ? " : —" : ""}</p>
      {items.length > 0 ? (
        <ul>
          {items.slice(0, 6).map((item, index) => <li key={index}>{item}</li>)}
          {items.length > 6 ? <li>+{items.length - 6} de plus…</li> : null}
        </ul>
      ) : null}
    </>
  );
}
