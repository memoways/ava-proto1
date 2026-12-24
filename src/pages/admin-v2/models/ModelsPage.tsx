import { useMemo } from "react";
import { LLM_SETTINGS_KEY, useLlmSettings } from "@/components/admin/models/useLlmSettings";
import { ChangesInBar } from "@/components/adminV2/ChangesInBar";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { Fold } from "@/components/adminV2/Levels";
import { FactRow, SettingField } from "@/components/adminV2/SettingField";
import { changedFieldsSaver, useFieldNames, useSettingForm, type SettingForm } from "@/components/adminV2/settingForm";
import { SettingCard } from "@/components/adminV2/SettingRow";
import { Stat } from "@/components/adminV2/Stat";
import { useConfirm } from "@/components/adminV2/useConfirm";
import { useRead } from "@/components/adminV2/useRead";
import { GM_MIN_MAX_TOKENS } from "@/services/gameMasterContract";
import { CHARACTER_MAX_TOKENS_CEILING, CHARACTER_MAX_TOKENS_FLOOR, type LLMSettings } from "@/services/settingsService";
import { DefaultsButton } from "../cinematics/RuleParts";
import { checkSettingsReadable } from "../cockpit/cockpitReads";
import { HIDDEN_COUNT, HiddenSettings } from "./HiddenSettings";
import { ModelComparison } from "./ModelComparison";
import { ignoresVariety, Landmarks, ModelFacts, modelName, modelOf, MODELS, ModelSelect, priceOf, ReasoningField, ROLES, tierOf, type Role } from "./ModelParts";

type Llm = ReturnType<typeof useLlmSettings>;

function InUse({ role, llm, known }: { role: Role; llm: Llm; known: boolean }) {
  const { settings, savedSettings: saved } = llm;
  const model = modelOf(saved[role.field]);
  return (
    <Stat
      label={role.speaks ? "Les personnages répondent avec" : "Le Game Master analyse avec"}
      help={role.speaks ? "Le même modèle sert à Max, Emma, Ava et Léo. Ancien nom : « Agent Max (conversation) »." : "Il analyse chaque échange et rend un résultat structuré (JSON). Un modèle rapide et léger suffit."}
      value={llm.loading ? "…" : known ? modelName(saved[role.field]) : "Non lu"}
      state={known && settings[role.field] !== saved[role.field] ? { tone: "watch", text: `Choisi, pas enregistré : ${modelName(settings[role.field])}` } : undefined}
      detail={known && model ? `${tierOf(model).label} · ${priceOf(model)}${saved.LLM_REASONING?.[model.id] === true ? " · réfléchit avant de répondre" : ""}` : undefined}
    />
  );
}

function WhichModel({ role, llm, form }: { role: Role; llm: Llm; form: SettingForm }) {
  const { settings, savedSettings } = llm;
  const chosen = settings[role.field];
  const model = modelOf(chosen);
  const [text, setText] = role.speaks ? [llm.customModel, llm.setCustomModel] : [llm.customModelGM, llm.setCustomModelGM];
  const apply = () => llm.applyCustomModel(role.field, (id) => form.set([role.field], id));
  return (
    <SettingCard title="Quel modèle">
      <SettingField form={form} id={role.speaks ? "modeles-personnage-modele" : "modeles-gm-modele"} path={[role.field]} show={modelName}>
        {({ value, onChange, ...field }) => <ModelSelect value={value} onChange={onChange} field={field} speaks={role.speaks} />}
      </SettingField>
      <ModelFacts id={chosen} />
      <FactRow id={role.speaks ? "modeles-personnage-modele-libre" : "modeles-gm-modele-libre"} stacked more="Un identifiant hors de cette liste est refusé, et le choix ne change pas.">
        {(field) => (
          <form className="adm2-actions adm2-apply" onSubmit={(event) => { event.preventDefault(); if (text.trim()) apply(); }}>
            <input {...field} className="adm2-input" type="text" value={text} placeholder="service/nom-du-modele" onChange={(event) => setText(event.target.value)} />
            <button type="submit" className="adm2-button" disabled={!text.trim()}>Appliquer</button>
          </form>
        )}
      </FactRow>
      {model ? <ReasoningField form={form} model={model} saved={savedSettings} more={`Ici : ${model.label}. Les autres modèles : « Comparer les modèles », Détails.`} /> : null}
      {settings[role.other] === chosen ? <p className="adm2-help adm2-landmark">{role.otherUses}</p> : null}
    </SettingCard>
  );
}

function HowTheyAnswer({ llm, form }: { llm: Llm; form: SettingForm }) {
  const ignored = ignoresVariety(llm.settings.LLM_MODEL) ? <strong>{modelName(llm.settings.LLM_MODEL)} ignore ce réglage.</strong> : null;
  return (
    <SettingCard title="Comment ils répondent">
      <SettingField form={form} id="modeles-personnage-temperature" path={["LLM_TEMPERATURE"]} />
      <Landmarks low="0 : prévisible (déterministe)" high="2 : très créatif">{ignored}</Landmarks>
      <SettingField form={form} id="modeles-personnage-longueur" path={["LLM_MAX_TOKENS"]} />
      <Landmarks low={`${CHARACTER_MAX_TOKENS_FLOOR} : environ 95 mots au plus`} high={`${CHARACTER_MAX_TOKENS_CEILING} : récit développé, 180 mots au plus`} />
      <SettingField form={form} id="modeles-personnage-top-p" path={["LLM_TOP_P"]} />
      <Landmarks low="0 : restrictif" high="1 : diversifié">Au-dessus de 0,9, le jeu utilise 0,9. {ignored}</Landmarks>
      <SettingField form={form} id="modeles-personnage-hebergeur" path={["LLM_CHARACTER_PROVIDER"]} show={(value) => ((value as LLMSettings["LLM_CHARACTER_PROVIDER"])?.sort === "latency" ? "Oui" : "Non")}>
        {({ value, onChange, ...field }) => (
          <input {...field} type="checkbox" role="switch" className="adm2-switch" checked={(value as LLMSettings["LLM_CHARACTER_PROVIDER"])?.sort === "latency"}
            onChange={(event) => onChange(event.target.checked ? { sort: "latency" } : null)} />
        )}
      </SettingField>
    </SettingCard>
  );
}

function HowItAnalyses({ form }: { form: SettingForm }) {
  return (
    <SettingCard title="Comment il analyse">
      <SettingField form={form} id="modeles-gm-temperature" path={["LLM_GM_TEMPERATURE"]} />
      <Landmarks low="0 : strict (JSON fiable)" high="1 : variable" />
      <SettingField form={form} id="modeles-gm-longueur" path={["LLM_MAX_TOKENS_GM"]} />
      <p className="adm2-help adm2-landmark">Plancher : {GM_MIN_MAX_TOKENS} tokens, pour garder le JSON complet. Les anciens réglages plus bas (180, 950) sont relevés.</p>
    </SettingCard>
  );
}

/** « Modèles »: which model speaks, which one directs, then the choice. */
export default function ModelsPage() {
  const { confirm, dialog } = useConfirm();
  const names = useFieldNames();
  const saveChanged = useMemo(() => changedFieldsSaver<LLMSettings>(LLM_SETTINGS_KEY, names), [names]);
  const llm = useLlmSettings({ readOnlyLoad: true, saveChanged });
  const readable = useRead(checkSettingsReadable);
  const { settings, savedSettings: saved, loading } = llm;
  const form = useSettingForm({ value: settings, saved, setValue: llm.setSettings, names });
  const known = !loading && !readable.error;

  return (
    <div className="adm2-stack" data-testid="models-page">
      {dialog}
      <ChangesInBar form={form} disabled={loading} />
      {readable.error ? (
        <p role="alert" className="adm2-notice adm2-notice-bad">
          Réglages non lus ({readable.error}). Les choix ci-dessous viennent de la copie de ce navigateur ou des valeurs de départ : rien ne dit que c’est ce que le jeu utilise.
        </p>
      ) : null}
      {llm.loadNotice ? <p role="alert" className="adm2-notice adm2-notice-bad">{llm.loadNotice} Rien n’est réécrit tant que vous n’enregistrez pas.</p> : null}
      <div className="adm2-stats">{ROLES.map((role) => <InUse key={role.field} role={role} llm={llm} known={known} />)}</div>
      {loading ? <p className="adm2-empty">Lecture des réglages…</p> : (
        <div>
          <Fold title="Les personnages : modèle et réglages" count={7}
            changed={form.count(["LLM_MODEL"], ["LLM_REASONING", settings.LLM_MODEL], ["LLM_TEMPERATURE"], ["LLM_MAX_TOKENS"], ["LLM_TOP_P"], ["LLM_CHARACTER_PROVIDER"])}>
            <div className="adm2-cards"><WhichModel role={ROLES[0]} llm={llm} form={form} /><HowTheyAnswer llm={llm} form={form} /></div>
          </Fold>
          <Fold title="Le Game Master : modèle et réglages" count={5} changed={form.count(["LLM_MODEL_GM"], ["LLM_REASONING", settings.LLM_MODEL_GM], ["LLM_GM_TEMPERATURE"], ["LLM_MAX_TOKENS_GM"])}>
            <div className="adm2-cards"><WhichModel role={ROLES[1]} llm={llm} form={form} /><HowItAnalyses form={form} /></div>
          </Fold>
          <Fold title={`Comparer les ${MODELS.length} modèles`} note="vitesse, prix, avantages et inconvénients" changed={form.count(["LLM_REASONING"])}>
            <ModelComparison form={form} settings={settings} saved={saved} known={known} />
          </Fold>
          <Fold title="Réglages en cours, au format brut" note={!known ? "non lu, voir l’alerte en haut de la page" : form.changes().length > 0 ? "avec vos changements pas encore enregistrés" : "ce qui est enregistré"}>
            <pre className="adm2-pre adm2-mono" tabIndex={0} aria-label="Réglages en cours, au format brut">{JSON.stringify(settings, null, 2)}</pre>
          </Fold>
          <Fold title="Sans écran aujourd’hui" note={`${HIDDEN_COUNT} réglages, à lire seulement`}><HiddenSettings /></Fold>
        </div>
      )}
      <div className="adm2-actions">
        <DefaultsButton rules={{ saved, dirty: llm.hasChanges, saving: llm.saving, readSaved: llm.readSaved, readDefaults: llm.readDefaults, eraseSaved: llm.eraseSaved }}
          form={form} confirm={confirm} including="personnages et Game Master" disabled={loading} />
        <span className="adm2-tag adm2-tag-watch">Effet immédiat</span>
        <HelpTip subject="Valeurs par défaut">Remet les modèles, la surprise, les longueurs, la variété, l’hébergeur et la réflexion à leur valeur de départ. La liste est montrée avant. Ancien nom : « Réinitialiser ».</HelpTip>
      </div>
    </div>
  );
}
