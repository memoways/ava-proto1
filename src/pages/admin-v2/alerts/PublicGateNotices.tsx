import { Link } from "react-router-dom";
import { gateItemState } from "@/components/admin/locales/useFinishLanguage";
import type { useRecentAlerts } from "@/components/admin/alerts/useRecentAlerts";
import { adminTabPath } from "@/services/adminNavigation";
import { LOCALE_ADMIN_NAMES } from "@/services/locale/locales";
import { nonBlockingGapMessage, publicGateGapMessage, type PublicGateGap } from "@/services/locale/publicationGate";

const LISTED = 200;

function Texts({ gap }: { gap: PublicGateGap }) {
  const texts = gap.blockingProblems;
  return (
    <details>
      <summary>Textes en cause ({texts.length})</summary>
      <ul className="adm2-lines adm2-long-list">
        {texts.slice(0, LISTED).map((item) => <li key={`${item.source.scope}|${item.source.entity_id}|${item.source.field}`}>{item.source.label} · {gateItemState(item)}</li>)}
      </ul>
      {texts.length > LISTED ? <p className="adm2-help">… et {texts.length - LISTED} autre(s).</p> : null}
    </details>
  );
}

/** A language open to players that its publication gate would refuse today. The full report is in « Langues ». */
export function PublicGateNotices({ recent: { gateGaps, gateUnknown, gateError } }: { recent: ReturnType<typeof useRecentAlerts> }) {
  const open = <Link className="adm2-button" to={adminTabPath("locales")}>Ouvrir Langues</Link>;
  return (
    <>
      {gateError ? (
        <div role="alert" className="adm2-notice adm2-notice-bad">
          <p><strong>Textes des langues publiques non vérifiés.</strong> Lecture impossible ({gateError}) : une langue publique peut avoir des textes non validés.</p>
          {open}
        </div>
      ) : null}
      {gateUnknown.map((locale) => (
        <div key={locale} role="alert" className="adm2-notice adm2-notice-bad">
          <p><strong>{LOCALE_ADMIN_NAMES[locale]} publique, textes non vérifiés.</strong> Une partie des textes n’a pas pu être lue : la porte ne peut rien dire.</p>
          {open}
        </div>
      ))}
      {gateGaps?.map((gap) => (
        <div key={gap.locale} role="alert" className="adm2-notice adm2-notice-bad" data-testid={`public-gate-gap-${gap.locale}`}>
          <p><strong>{LOCALE_ADMIN_NAMES[gap.locale]} publique sans porte.</strong> {publicGateGapMessage(gap)}</p>
          {nonBlockingGapMessage(gap.report) ? <p>{nonBlockingGapMessage(gap.report)}</p> : null}
          <Texts gap={gap} />
          {open}
        </div>
      ))}
    </>
  );
}
