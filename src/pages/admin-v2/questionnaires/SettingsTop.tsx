import type { ReactNode } from "react";
import { useConfirmLeave } from "@/components/admin/unsaved/context";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { environmentName } from "./words";

interface Props {
  what: string;
  environmentId: string;
  help: ReactNode;
  error: string | null;
  /** Values are on screen. */
  shown: boolean;
  reload: () => Promise<void>;
  children?: ReactNode;
}

/** Where the settings of a view apply, when, and whether they could be read. */
export function SettingsTop({ what, environmentId, help, error, shown, reload, children }: Props) {
  const confirmLeave = useConfirmLeave();
  return (
    <>
      <div className="adm2-line">
        <p className="adm2-with-tip">
          <span>Environnement : <strong>{environmentName(environmentId)}</strong>. Pris en compte à la prochaine ouverture du questionnaire.</span>
          <HelpTip subject={what}>{help}</HelpTip>
        </p>
        <div className="adm2-actions">{children}<button type="button" className="adm2-button" onClick={() => confirmLeave(() => void reload())}>Actualiser</button></div>
      </div>
      {error ? <p role="alert" className="adm2-notice adm2-notice-bad">{what} : réglages non lus ({error}). {shown ? "Ce qui est affiché peut dater." : "Rien ne peut être enregistré."}</p> : null}
      {!shown && !error ? <p className="adm2-help" role="status">Chargement des réglages…</p> : null}
    </>
  );
}
