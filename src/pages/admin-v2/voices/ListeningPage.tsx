import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { useConfirmLeave } from "@/components/admin/unsaved/context";
import { DICTIONARY_NOW, LISTENING_PROVIDERS_NOW, LISTENING_SERVICE_NOW, useListeningStatuses } from "@/components/admin/voices/listeningServices";
import { ChangesInBar } from "@/components/adminV2/ChangesInBar";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { Fold } from "@/components/adminV2/Levels";
import { Segments } from "@/components/adminV2/Segments";
import { FactRow, SettingField } from "@/components/adminV2/SettingField";
import type { SettingForm } from "@/components/adminV2/settingForm";
import { SettingCard } from "@/components/adminV2/SettingRow";
import { useConfirm } from "@/components/adminV2/useConfirm";
import { useHoldPage } from "@/components/adminV2/useHoldPage";
import { adminV2TabPath } from "@/services/adminV2Menu";
import { getActiveEnvironment } from "@/services/environmentContext";
import { DEFAULT_STT_SETTINGS, STT_PROVIDER_LIST, type STTProviderId, type STTProviderStatus } from "@/services/stt";
import { DEFAULT_STT_DICTIONARY_TERMS, STT_DICTIONARY_MAX_TERMS, termsToText, textToTerms } from "@/services/stt/dictionary";
import { DEFAULT_STT_PROVIDER_SETTINGS } from "@/services/stt/providerSettings";
import { DefaultsButton } from "../cinematics/RuleParts";
import { LimitedNumber, Unread } from "./parts";
import { joinServiceForms, useServiceForm } from "./serviceForm";

const TEXTS: Record<STTProviderId, string> = {
  deepgram: "Écoute en direct, attente courte.",
  openai_whisper: "Écrit le texte quand le joueur a fini de parler. Pas de texte provisoire, qualité de référence.",
  assemblyai: "Écoute en direct, avec détection de la fin de phrase.",
  gradium: "Écrit le texte en une fois : bonne qualité, attente courte.",
};
const STATUS: Record<STTProviderStatus, { label: string; tone: string }> = {
  ready: { label: "Configurée", tone: " adm2-tag-ok" },
  missing_config: { label: "Non configurée", tone: " adm2-tag-watch" },
  error: { label: "Erreur", tone: " adm2-tag-bad" },
  disabled: { label: "Préparée", tone: "" },
};
const labelOf = (id: unknown) => STT_PROVIDER_LIST.find((provider) => provider.id === id)?.label ?? String(id);
const listed = (reads: boolean) => STT_PROVIDER_LIST.filter((provider) => provider.supportsDictionary === reads).map((provider) => provider.label).join(", ");
const SETTINGS_ID = "adm2-listening-settings";

/** « Écoute » of the new admin. Same logic as the current panel. */
export default function ListeningPage() {
  const { confirm, dialog } = useConfirm();
  const confirmLeave = useConfirmLeave();
  const service = useServiceForm(LISTENING_SERVICE_NOW);
  const dictionary = useServiceForm(DICTIONARY_NOW);
  const providers = useServiceForm(LISTENING_PROVIDERS_NOW);
  const { statuses, checked, checking, refreshStatuses } = useListeningStatuses();
  const [shown, setShown] = useState<STTProviderId | null>(null);

  const { reload: loadService } = service.draft;
  const { reload: loadDictionary } = dictionary.draft;
  const { reload: loadProviders } = providers.draft;
  const readAll = useCallback(() => Promise.all([loadService(), loadDictionary(), loadProviders()]), [loadService, loadDictionary, loadProviders]);
  useEffect(() => { void readAll(); }, [readAll]);
  useEffect(refreshStatuses, [refreshStatuses]);
  useHoldPage([service, dictionary, providers].some(({ draft }) => draft.reading));

  const chosen = service.draft.settings.activeProvider;
  const active = service.draft.saved.activeProvider;
  const viewed = shown ?? active;
  function show(id: STTProviderId) {
    setShown(id);
    document.getElementById(SETTINGS_ID)?.scrollIntoView?.({ block: "nearest" });
  }
  return (
    <div className="adm2-stack" data-testid="listening-page">
      {dialog}
      <ChangesInBar form={joinServiceForms({ service: service.form, dictionary: dictionary.form, providers: providers.form })} />
      <div className="adm2-line">
        <p className="adm2-help">
          Ce choix vaut pour tous les joueurs de cet environnement. Une langue peut utiliser un autre service : <Link className="adm2-link" to={adminV2TabPath("locales")}>Langues</Link>.
        </p>
        <button type="button" className="adm2-button" onClick={() => confirmLeave(() => { void readAll(); refreshStatuses(); })}>Actualiser</button>
      </div>
      <section className="adm2-card" aria-label="Service qui écoute le joueur">
        <Unread name="Service actif" draft={service.draft} />
        {!checking && statuses && !checked ? <p role="alert" className="adm2-notice adm2-notice-bad">Impossible de vérifier les connexions des services d’écoute.</p> : null}
        <FactRow id="voix-stt-service-actif" group stacked changed={service.draft.dirty}>
          {() => (
            <SettingField bare form={service.form} id="voix-stt-service-actif" path={["activeProvider"]} show={labelOf}>
              {({ onChange }) => (
                <div className="adm2-voice-services">
                  {STT_PROVIDER_LIST.map((provider) => {
                    const known = checked && !checking ? statuses?.[provider.id] : undefined;
                    const status = known ? STATUS[known.status] : { label: checking || !statuses ? "…" : "Non vérifiée", tone: "" };
                    const current = service.draft.ready && provider.id === active;
                    const picked = service.draft.ready && provider.id === chosen;
                    return (
                      <section key={provider.id} className={`adm2-block${picked ? " adm2-block-on" : ""}`} aria-label={provider.label}>
                        <div className="adm2-card-head">
                          <b>{provider.label}</b>
                          {current ? <span className="adm2-tag adm2-tag-ok">Actif</span> : null}
                          {picked && !current ? <span className="adm2-tag adm2-tag-watch">Choisi, à enregistrer</span> : null}
                        </div>
                        <small>{TEXTS[provider.id]}</small>
                        <ul className="adm2-lines">
                          <li className="adm2-with-tip">
                            Connexion : <span className={`adm2-tag${status.tone}`}>{status.label}</span>
                            {known?.status === "ready" && known.message ? <HelpTip subject={`Connexion, ${provider.label}`}>{known.message}</HelpTip> : null}
                          </li>
                          <li className="adm2-with-tip">
                            Dictionnaire {provider.supportsDictionary ? "lu" : "non lu"}
                            <HelpTip subject={`Dictionnaire, ${provider.label}`}>{provider.dictionaryMethod}</HelpTip>
                          </li>
                          <li>Mode : {provider.mode === "streaming" ? "en direct" : "en une fois"}</li>
                          <li>Clé attendue : <span className="adm2-mono">{provider.expectedSecrets.join(", ")}</span></li>
                        </ul>
                        {known?.message && known.status !== "ready" ? <p className="adm2-help">{known.message}</p> : null}
                        {provider.implemented ? null : <p className="adm2-help">Service préparé dans l’admin. Le jeu revient à Deepgram tant que son intégration n’est pas finie.</p>}
                        {picked && !current && known && known.status !== "ready" ? (
                          <p role="alert" className="adm2-notice adm2-notice-bad">La clé de ce service manque ou ne répond pas : les joueurs risquent de ne pas être entendus.</p>
                        ) : null}
                        <div className="adm2-actions">
                          <button type="button" className="adm2-button" aria-label={`Activer ${provider.label}`} disabled={!service.draft.ready || picked} onClick={() => onChange(provider.id)}>Activer</button>
                          <button type="button" className="adm2-button adm2-button-quiet" aria-label={`Voir les réglages de ${provider.label}`} onClick={() => show(provider.id)}>Voir les réglages</button>
                        </div>
                      </section>
                    );
                  })}
                </div>
              )}
            </SettingField>
          )}
        </FactRow>
        <div className="adm2-actions adm2-voice-actions">
          <button type="button" className="adm2-button" disabled={checking} onClick={refreshStatuses}>Vérifier les connexions</button>
          <DefaultsButton rules={service.draft} form={service.form} confirm={confirm} including="service d’écoute" disabled={!service.draft.ready || service.draft.reading} />
          <span className="adm2-help">
            Sans choix enregistré : {getActiveEnvironment() === "prod" ? "" : "celui de la production, sinon "}{labelOf(DEFAULT_STT_SETTINGS.activeProvider)}.
          </span>
        </div>
      </section>
      <div className="adm2-cards">
        <Dictionary {...dictionary} />
        <section className="adm2-card" id={SETTINGS_ID} aria-label={`Réglages de ${labelOf(viewed)}`}>
          <div className="adm2-card-head"><h2>Réglages de {labelOf(viewed)}</h2></div>
          <Unread name="Réglages des services" draft={providers.draft} />
          {providers.draft.ready ? (
            <>
              <div className="adm2-voice-actions">
                <Segments<STTProviderId> label="Réglages du service" value={viewed} onChange={setShown}
                  options={STT_PROVIDER_LIST.map(({ id, label }) => ({ value: id, label: providers.form.count([id]) > 0 ? `${label} (modifié)` : label }))} />
              </div>
              <ProviderSettings id={viewed} form={providers.form} />
            </>
          ) : null}
        </section>
      </div>
    </div>
  );
}

function Dictionary({ draft, form }: ReturnType<typeof useServiceForm<{ terms: string[] }>>) {
  const typed = draft.settings.terms;
  const kept = textToTerms(termsToText(typed)).length;
  const dropped = typed.length - kept;
  return (
    <SettingCard title="Dictionnaire" help="Un nom par ligne. Donné au service au début de chaque écoute, pour ceux qui le lisent.">
      <Unread name="Dictionnaire" draft={draft} />
      {draft.ready ? (
        <>
          <SettingField form={form} id="voix-stt-dictionnaire" path={["terms"]} rows={9} />
          <p className="adm2-help" role="status">
            {kept} sur {STT_DICTIONARY_MAX_TERMS}.{typed.length === 0 ? " Liste vide : aucun nom n’est donné au service." : ""}
            {dropped > 0 ? ` ${dropped > 1 ? `${dropped} noms ne seront pas gardés` : "1 nom ne sera pas gardé"} : en double ou en trop.` : ""}
          </p>
          <ul className="adm2-lines">
            <li>Lu par : {listed(true)}</li>
            <li>Pas lu par : {listed(false)}</li>
          </ul>
          <div className="adm2-actions">
            <button type="button" className="adm2-button adm2-button-quiet" onClick={() => {
              form.set(["terms"], [...DEFAULT_STT_DICTIONARY_TERMS]);
              toast.info("Dictionnaire par défaut remis, à enregistrer");
            }}>Réinitialiser aux valeurs par défaut</button>
          </div>
        </>
      ) : null}
    </SettingCard>
  );
}

const choices = (values: readonly string[]) => values.map((value) => ({ value, label: value }));

function ProviderSettings({ id, form }: { id: STTProviderId; form: SettingForm }) {
  const at = { form, within: labelOf(id) };
  if (id === "gradium") {
    return <p className="adm2-help">Aucun réglage pour ce service. Langue : celle choisie par le joueur au départ. Gradium ne documente pas d’autre réglage d’écoute à ce jour.</p>;
  }
  return (
    <>
      {id === "deepgram" ? (
        <>
          <SettingField {...at} id="voix-stt-deepgram-modele" path={[id, "model"]} options={choices(["nova-3", "nova-2", "nova-2-general", "enhanced"])} />
          <SettingField {...at} id="voix-stt-deepgram-mise-en-forme" path={[id, "smartFormat"]} />
          <SettingField {...at} id="voix-stt-deepgram-ponctuation" path={[id, "punctuate"]} />
          <SettingField {...at} id="voix-stt-deepgram-hesitations" path={[id, "fillerWords"]} />
          <SettingField {...at} id="voix-stt-deepgram-nombres-en-chiffres" path={[id, "numerals"]} />
          <Fold title="Réglages experts : silences et détection" count={4} changed={form.count([id, "interimResults"], [id, "vadEvents"], [id, "endpointing"], [id, "utteranceEndMs"])}>
            <SettingField {...at} id="voix-stt-deepgram-resultats-provisoires" path={[id, "interimResults"]} />
            <SettingField {...at} id="voix-stt-deepgram-detection-parole" path={[id, "vadEvents"]} />
            <LimitedNumber {...at} id="voix-stt-deepgram-silence-fin-segment" path={[id, "endpointing"]} />
            <LimitedNumber {...at} id="voix-stt-deepgram-silence-fin-phrase" path={[id, "utteranceEndMs"]} />
          </Fold>
        </>
      ) : id === "assemblyai" ? (
        <>
          <SettingField {...at} id="voix-stt-assemblyai-mise-en-forme" path={[id, "formatTurns"]} />
          <Fold title="Réglages experts : silences et détection" count={2} changed={form.count([id, "minEndOfTurnSilenceWhenConfident"], [id, "endOfTurnConfidenceThreshold"])}>
            <LimitedNumber {...at} id="voix-stt-assemblyai-silence-fin-phrase" path={[id, "minEndOfTurnSilenceWhenConfident"]} />
            <LimitedNumber {...at} id="voix-stt-assemblyai-certitude-fin-phrase" path={[id, "endOfTurnConfidenceThreshold"]} />
          </Fold>
        </>
      ) : (
        <>
          <SettingField {...at} id="voix-stt-whisper-modele" path={[id, "model"]} options={choices(["whisper-1", "gpt-4o-transcribe", "gpt-4o-mini-transcribe"])} />
          <Fold title="Réglage expert" count={1} changed={form.count([id, "temperature"])}>
            <LimitedNumber {...at} id="voix-stt-whisper-liberte" path={[id, "temperature"]} />
          </Fold>
        </>
      )}
      <div className="adm2-actions">
        <button type="button" className="adm2-button adm2-button-quiet" onClick={() => {
          form.set([id], { ...DEFAULT_STT_PROVIDER_SETTINGS[id] });
          toast.info(`Réglages de ${labelOf(id)} par défaut remis, à enregistrer`);
        }}>Réinitialiser</button>
      </div>
    </>
  );
}
