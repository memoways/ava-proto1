import type { ReactNode } from "react";
import { useConfigurationCheck } from "@/components/admin/avatars/useConfigurationCheck";
import { HelpTip } from "@/components/adminV2/HelpTip";
import type { StreamingAvatarSettings } from "@/services/streamingAvatar";
import { checkAnamConfiguration, checkTavusConfiguration } from "@/services/streamingAvatar/api";

interface Props<V, C> { service: string; value: V; ask: (value: V) => Promise<C>; ready: boolean; missing: string; help: string; children: (check: C) => ReactNode }

function Check<V, C>({ service, value, ask, ready, missing, help, children }: Props<V, C>) {
  const { checking, check, checkError, checkedValue, runCheck } = useConfigurationCheck(value, ask);
  const old = checkedValue !== null && JSON.stringify(checkedValue) !== JSON.stringify(value);
  return (
    <section className="adm2-card" aria-label="Vérifier la configuration">
      <div className="adm2-card-head">
        <h2>Vérifier la configuration</h2>
        <HelpTip subject="Vérifier la configuration">{help}</HelpTip>
        <button type="button" className="adm2-button" disabled={checking || !ready} onClick={() => void runCheck()}>{checking ? "Vérification…" : "Vérifier"}</button>
      </div>
      <p className="adm2-help">{ready ? `Demande à ${service} s’il accepte les réglages de cette page, même non enregistrés. Aucune vidéo ne s’ouvre.` : missing}</p>
      <div role="status">
        {old && !checking ? <p className="adm2-help">Réglages changés depuis cette vérification : à refaire.</p> : null}
        {checkError ? <p className="adm2-error">{service} n’a pas validé ces réglages : {checkError}</p> : null}
        {check ? children(check) : null}
      </div>
    </section>
  );
}

const Raw = ({ value, name }: { value: unknown; name: string }) => <pre className="adm2-pre adm2-mono" tabIndex={0} aria-label={name}>{JSON.stringify(value, null, 2)}</pre>;

export function TavusCheck({ value }: { value: StreamingAvatarSettings["tavus"] }) {
  return (
    <Check service="Tavus" value={value} ask={checkTavusConfiguration} ready={Boolean(value.personaId)} missing="Il faut d’abord un profil Tavus."
      help="Crée une conversation d’essai chez Tavus, sans salle : le profil ne la rejoint pas. Montre aussi la voix du profil.">
      {(check) => (
        <>
          <p><span className="adm2-tag adm2-tag-ok">Accepté par Tavus</span> Statut : {check.conversationStatus || "non donné"}.</p>
          <p className="adm2-help">Voix du PAL, modifiable seulement chez Tavus :</p>
          <Raw name="Voix du PAL" value={check.palVoice} />
        </>
      )}
    </Check>
  );
}

export function AnamCheck({ value }: { value: StreamingAvatarSettings["anam"] }) {
  return (
    <Check service="Anam" value={value} ask={checkAnamConfiguration} ready={Boolean(value.avatarId && value.voiceId)} missing="Il faut d’abord un visage et une voix."
      help="Anam émet un jeton pour ces réglages, aussitôt abandonné : aucune session ne démarre.">
      {(check) => (
        <>
          <p><span className="adm2-tag adm2-tag-ok">Accepté par Anam</span></p>
          <Raw name="Réglages retenus par Anam" value={{ personaConfig: check.personaConfig, sessionOptions: check.sessionOptions }} />
        </>
      )}
    </Check>
  );
}
