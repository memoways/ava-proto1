import type { ReactNode } from "react";
import { SettingField } from "@/components/adminV2/SettingField";
import { valueAt, type SettingForm } from "@/components/adminV2/settingForm";
import { listLlmConfigModels, type LLMModelField, type OpenRouterModel } from "@/services/settingsService";

export const MODELS = listLlmConfigModels();
export const TIERS = [
  { value: "fast", label: "Rapide", tone: "ok" },
  { value: "balanced", label: "Équilibré", tone: "shared" },
  { value: "premium", label: "Premium", tone: "watch" },
] as const;
export type Tier = (typeof TIERS)[number]["value"];

/** Too slow to speak live: the game answers with its default model instead (`SLOW_LIVE_MODEL_FALLBACKS`, settingsService). */
export const TOO_SLOW_TO_SPEAK: readonly string[] = ["google/gemini-2.5-pro-preview-06-05"];
export const TOO_SLOW_TEXT = "Trop lent pour parler en direct : le jeu le remplacerait par son modèle de départ.";

export const modelOf = (id: string): OpenRouterModel | undefined => MODELS.find((model) => model.id === id);
export const modelName = (id: unknown): string => modelOf(String(id))?.label ?? String(id);
export const tierOf = (model: OpenRouterModel) => TIERS.find(({ value }) => value === model.tier) ?? TIERS[1];
export const priceOf = (model: OpenRouterModel) => `entrée ${model.costInput} · sortie ${model.costOutput} par million de tokens`;
/** Said by its own list of limits: some models take neither the temperature nor the top p. */
export const ignoresVariety = (id: string): boolean => modelOf(id)?.cons.some((text) => /temperature|top_p/.test(text)) ?? false;

export function ModelSelect({ value, onChange, field, speaks }: { value: unknown; onChange: (value: unknown) => void; field: object; speaks: boolean }) {
  return (
    <select {...field} className="adm2-input" value={String(value)} onChange={(event) => onChange(event.target.value)}>
      {TIERS.map((tier) => (
        <optgroup key={tier.value} label={tier.label}>
          {MODELS.filter((model) => tierOf(model) === tier).map((model) => (
            <option key={model.id} value={model.id} disabled={speaks && TOO_SLOW_TO_SPEAK.includes(model.id)}>{model.label}</option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}

export function ProsAndCons({ model }: { model: OpenRouterModel }) {
  return (
    <div className="adm2-pros">
      {[["Avantages", model.pros], ["Inconvénients", model.cons]].map(([title, texts]) => (
        <div key={title as string}>
          <h3>{title}</h3>
          <ul className="adm2-notes">{(texts as string[]).map((text) => <li key={text}>{text}</li>)}</ul>
        </div>
      ))}
    </div>
  );
}

export function ModelFacts({ id }: { id: string }) {
  const model = modelOf(id);
  if (!model) return null;
  const tier = tierOf(model);
  return (
    <div className="adm2-lines">
      <p><span className={`adm2-tag adm2-tag-${tier.tone}`}>{tier.label}</span> {model.description}.</p>
      <p>Prix : {priceOf(model)}.</p>
      <ProsAndCons model={model} />
    </div>
  );
}

/** One choice for each model, whoever uses it. Turned off again without a saved value, nothing is left to save. */
export function ReasoningField({ form, model, saved, more, bare }: { form: SettingForm; model: OpenRouterModel; saved: unknown; more?: ReactNode; bare?: boolean }) {
  const path = ["LLM_REASONING", model.id];
  const known = valueAt(saved, path) !== undefined;
  return (
    <SettingField form={form} id="modeles-raisonnement" path={path} of={model.label} more={more} bare={bare} show={(value) => (value === true ? "Oui" : "Non")}>
      {({ value, onChange, ...field }) => (
        <input {...field} type="checkbox" role="switch" className="adm2-switch" checked={value === true}
          onChange={(event) => onChange(event.target.checked || known ? event.target.checked : undefined)} />
      )}
    </SettingField>
  );
}

export function Landmarks({ low, high, children }: { low: string; high: string; children?: ReactNode }) {
  return <p className="adm2-help adm2-landmark">{low} · {high}{children ? <> · {children}</> : null}</p>;
}

export interface Role { field: LLMModelField; other: LLMModelField; speaks: boolean; name: string; short: string; otherUses: string }
export const ROLES: readonly Role[] = [
  { field: "LLM_MODEL", other: "LLM_MODEL_GM", speaks: true, name: "les personnages", short: "Personnages", otherUses: "Le Game Master utilise le même modèle : la réflexion vaut pour les deux." },
  { field: "LLM_MODEL_GM", other: "LLM_MODEL", speaks: false, name: "le Game Master", short: "Game Master", otherUses: "Les personnages utilisent le même modèle : la réflexion vaut pour les deux, et ralentit leurs réponses." },
];
