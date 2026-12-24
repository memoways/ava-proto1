import { useState } from "react";
import { Segments } from "@/components/adminV2/Segments";
import type { SettingForm } from "@/components/adminV2/settingForm";
import type { LLMSettings } from "@/services/settingsService";
import { MODELS, priceOf, ProsAndCons, ReasoningField, ROLES, TIERS, tierOf, TOO_SLOW_TEXT, TOO_SLOW_TO_SPEAK, type Tier } from "./ModelParts";

const plain = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Every accepted model once, with all its facts: the current admin draws the same list twice. */
export function ModelComparison({ form, settings, saved, known }: { form: SettingForm; settings: LLMSettings; saved: LLMSettings; known: boolean }) {
  const [tier, setTier] = useState<Tier | "all">("all");
  const [search, setSearch] = useState("");
  const words = plain(search).split(/\s+/).filter(Boolean);
  const shown = MODELS.filter((model) => (tier === "all" || model.tier === tier)
    && words.every((word) => plain([model.label, model.id, model.description, ...model.pros, ...model.cons].join(" ")).includes(word)));
  return (
    <section className="adm2-card" aria-label="Comparer les modèles">
      <div className="adm2-filters">
        <Segments label="Gamme" options={[{ value: "all", label: "Toutes" }, ...TIERS]} value={tier} onChange={(next) => setTier(next)} />
        <label>Chercher<input className="adm2-input" type="search" value={search} placeholder="nom ou qualité" onChange={(event) => setSearch(event.target.value)} /></label>
        <p className="adm2-help" role="status">{shown.length === 0 ? "Aucun modèle ne correspond." : `${shown.length} ${shown.length > 1 ? "modèles" : "modèle"}, prix par million de tokens`}</p>
      </div>
      <ul className="adm2-items adm2-models">
        {shown.map((model) => {
          const kind = tierOf(model);
          return (
            <li key={model.id} aria-label={model.label}>
              <div className="adm2-lines">
                <div className="adm2-item-name">
                  <strong>{model.label}</strong>
                  <span className={`adm2-tag adm2-tag-${kind.tone}`}>{kind.label}</span>
                  {ROLES.map((role) => saved[role.field] === model.id
                    ? <span key={role.field} className={`adm2-tag adm2-tag-${known ? "ok" : "watch"}`}>{known ? `Actif : ${role.short}` : `${role.short} : non lu`}</span>
                    : settings[role.field] === model.id ? <span key={role.field} className="adm2-tag adm2-tag-watch">Choisi : {role.short}, pas enregistré</span> : null)}
                  {settings.LLM_REASONING?.[model.id] === true ? <span className="adm2-tag adm2-tag-watch">Réfléchit avant de répondre</span> : null}
                </div>
                <p>{model.description}</p>
                <p className="adm2-help">Prix : entrée {model.costInput} · sortie {model.costOutput}</p>
                <details className="adm2-opened">
                  <summary>Détails</summary>
                  <p className="adm2-mono">{model.id}</p>
                  <ProsAndCons model={model} />
                  <div className="adm2-check"><ReasoningField form={form} model={model} saved={saved} bare /><span aria-hidden>Réfléchir avant de répondre : plus lent, plus cher, meilleure analyse</span></div>
                </details>
              </div>
              <div className="adm2-actions">
                {ROLES.map((role) => {
                  const slow = role.speaks && TOO_SLOW_TO_SPEAK.includes(model.id);
                  return (
                    <button key={role.field} type="button" className="adm2-button" disabled={slow || settings[role.field] === model.id} title={slow ? TOO_SLOW_TEXT : `${model.label}, ${priceOf(model)}`}
                      aria-label={`Choisir ${model.label} pour ${role.name}`} onClick={() => form.set([role.field], model.id)}>
                      {role.short}
                    </button>
                  );
                })}
                {TOO_SLOW_TO_SPEAK.includes(model.id) ? <p className="adm2-help">{TOO_SLOW_TEXT}</p> : null}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
