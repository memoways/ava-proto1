import { useState } from "react";
import { endOfDay, format, startOfDay } from "date-fns";
import { copyInvitationText, formatInvitationDate, STATUS_LABELS, useTestInvitations } from "@/components/admin/access/useTestInvitations";
import { usePublicPassword } from "@/components/admin/access/usePublicPassword";
import { FactRow } from "@/components/adminV2/SettingField";
import { HelpTip } from "@/components/adminV2/HelpTip";
import { useConfirm } from "@/components/adminV2/useConfirm";
import { ENVIRONMENTS } from "@/services/environmentContext";
import type { ExternalTestInvitationStatus, ExternalTestInvitationSummary } from "@/services/externalTestInvitations";

type Invitations = ReturnType<typeof useTestInvitations>;

/** « Accès & invitations » of the new admin. Same logic as the current panels. */
export default function AccessPage({ production }: { production: boolean }) {
  const { confirm, dialog } = useConfirm();
  const invitations = useTestInvitations(confirm);
  const { createdSecret, isSandbox } = invitations;
  return (
    <div className="adm2-stack" data-testid="access-page">
      {dialog}
      {isSandbox ? null : (
        <p className="adm2-notice"><strong>Pas d’invitation en production.</strong> Les invitations externes sont réservées aux sandboxes. Sélectionnez-en une dans le menu en haut de page.</p>
      )}
      {createdSecret ? <Secret invitations={invitations} /> : null}
      <div className="adm2-split">
        <InvitationList invitations={invitations} />
        <div className="adm2-stack">
          <InvitationForm invitations={invitations} />
          <PublicPassword production={production} />
        </div>
      </div>
    </div>
  );
}

function Secret({ invitations: { createdSecret, setCreatedSecret } }: { invitations: Invitations }) {
  if (!createdSecret) return null;
  const { link, code, testerLabel, origin, recoverable } = createdSecret;
  return (
    <section className="adm2-card adm2-card-good" aria-label="À transmettre au testeur">
      <div className="adm2-card-head">
        <h2>À transmettre au testeur · {testerLabel}</h2>
        <button type="button" className="adm2-button adm2-button-quiet" onClick={() => setCreatedSecret(null)}>Masquer</button>
      </div>
      <p className="adm2-help" role="status">
        {origin === "renewed" ? "Nouveau mot de passe : l’ancien ne permet plus d’activer l’accès. " : ""}
        {recoverable ? "Ce mot de passe reste consultable ici, dans « Mes invitations »." : "Copiez le mot de passe maintenant : il ne sera plus affiché après avoir quitté cette page."}
      </p>
      {([["Lien d’invitation", link, "Lien", "Copier le lien créé"], ["Mot de passe", code, "Mot de passe", "Copier le mot de passe"]] as const).map(([label, value, copied, action]) => (
        <div key={label} className="adm2-secret">
          <label>{label}<input className="adm2-input" readOnly value={value} onFocus={(event) => event.target.select()} /></label>
          <button type="button" className="adm2-button" aria-label={action} onClick={() => void copyInvitationText(value, copied)}>Copier</button>
        </div>
      ))}
    </section>
  );
}

const STATUS_TONE: Record<ExternalTestInvitationStatus, string> = {
  scheduled: "", available: " adm2-tag-ok", activated: " adm2-tag-shared", expired: " adm2-tag-watch", revoked: "",
};

function InvitationList({ invitations: { invitations, activeCount, loading, load, reveal, revealing, renew, revoke, revoking } }: { invitations: Invitations }) {
  return (
    <section className="adm2-card" aria-label="Mes invitations">
      <div className="adm2-card-head">
        <h2>Mes invitations · {activeCount} {activeCount > 1 ? "disponibles" : "disponible"}</h2>
        <HelpTip subject="Mes invitations">Un accès externe unique vers votre sandbox. Vous ne voyez ici que les invitations créées avec votre compte.</HelpTip>
        <button type="button" className="adm2-button" onClick={() => void load()} disabled={loading}>Actualiser</button>
      </div>
      {loading ? <p className="adm2-help">Chargement…</p> : null}
      {!loading && invitations.length === 0 ? <p className="adm2-empty">Aucune invitation créée avec ce compte.</p> : null}
      <ul className="adm2-items">
        {invitations.map((invitation) => (
          <Invitation key={invitation.id} invitation={invitation} busy={revealing === invitation.id} revoking={revoking === invitation.id}
            onReveal={() => void reveal(invitation)} onRenew={() => void renew(invitation)} onRevoke={() => void revoke(invitation)} />
        ))}
      </ul>
    </section>
  );
}

function Invitation({ invitation, busy, revoking, onReveal, onRenew, onRevoke }: {
  invitation: ExternalTestInvitationSummary; busy: boolean; revoking: boolean; onReveal: () => void; onRenew: () => void; onRevoke: () => void;
}) {
  const [more, setMore] = useState(false);
  const name = invitation.tester_label;
  const place = ENVIRONMENTS.find(({ id }) => id === invitation.environment_id)?.label ?? invitation.environment_id;
  const usable = invitation.status === "available" || invitation.status === "activated";
  return (
    <li>
      <div className="adm2-line">
        <div>
          <p className="adm2-item-name">
            <strong>{name}</strong>
            <span className={`adm2-tag${STATUS_TONE[invitation.status]}`}>{STATUS_LABELS[invitation.status]}</span>
            {invitation.multi_use ? <span className="adm2-tag">Plusieurs testeurs</span> : null}
          </p>
          <p className="adm2-help">Sandbox — {place} · valable du {formatInvitationDate(invitation.valid_from ?? invitation.created_at)} au {formatInvitationDate(invitation.expires_at)}</p>
          <p className="adm2-help">
            {invitation.sessionCount} {invitation.sessionCount > 1 ? "sessions" : "session"}
            {invitation.redeemed_at ? ` · activée le ${formatInvitationDate(invitation.redeemed_at)}` : ""}
          </p>
        </div>
        {usable ? (
          <div className="adm2-actions">
            <button type="button" className="adm2-button" onClick={() => void copyInvitationText(`${window.location.origin}/test/${invitation.id}`, "Lien")}>Copier le lien</button>
            <button type="button" className="adm2-button adm2-button-quiet" aria-expanded={more} aria-label={`Autres actions pour ${name}`} onClick={() => setMore(!more)}>Plus</button>
          </div>
        ) : null}
      </div>
      {usable && more ? (
        <div className="adm2-actions adm2-actions-end">
          {invitation.codeRecoverable ? <button type="button" className="adm2-button" disabled={busy} onClick={onReveal}>Afficher le mot de passe</button> : null}
          <button type="button" className="adm2-button" disabled={busy} onClick={onRenew}>Nouveau mot de passe</button>
          <button type="button" className="adm2-button adm2-button-danger" disabled={revoking} onClick={onRevoke}>{revoking ? "Révocation…" : "Révoquer"}</button>
        </div>
      ) : null}
    </li>
  );
}

const dayValue = (date: Date | undefined) => (date ? format(date, "yyyy-MM-dd") : "");
/** « 2027-01-22 » read as that day here, not as midnight in London. */
const dayFrom = (text: string) => {
  const day = startOfDay(new Date(`${text}T00:00:00`));
  return Number.isNaN(day.getTime()) ? undefined : day;
};
const LAST_DAY = "9999-12-31";

function InvitationForm({ invitations: form }: { invitations: Invitations }) {
  const { environment, isSandbox, testerLabel, setTesterLabel, multiUse, setMultiUse, startDate, setStartDate, endDate, setEndDate, periodValid, creating, create } = form;
  const today = startOfDay(new Date());
  // The calendar of the current admin does not offer a past day; a typed one is refused here.
  const past = Boolean((startDate && startDate < today) || (endDate && endOfDay(endDate) < today));
  return (
    <section className="adm2-card" aria-label="Nouvelle invitation">
      <div className="adm2-card-head"><h2>Nouvelle invitation</h2></div>
      <p className="adm2-help">Environnement ciblé : <strong>{isSandbox ? `Sandbox — ${environment?.label}` : "Production"}</strong></p>
      <FactRow id="acces-invitation-nom" immediate={false} stacked>
        {(field) => <input {...field} disabled={!isSandbox} className="adm2-input adm2-input-full" maxLength={80} placeholder="Ex. Camille, test septembre" value={testerLabel} onChange={(event) => setTesterLabel(event.target.value)} />}
      </FactRow>
      <FactRow id="acces-invitation-debut" immediate={false}>
        {(field) => <input {...field} disabled={!isSandbox} className="adm2-input" type="date" min={dayValue(today)} max={LAST_DAY} value={dayValue(startDate)} onChange={(event) => setStartDate(dayFrom(event.target.value))} />}
      </FactRow>
      <FactRow id="acces-invitation-fin" immediate={false}>
        {(field) => <input {...field} disabled={!isSandbox} className="adm2-input" type="date" min={dayValue(startDate ?? today)} max={LAST_DAY} value={dayValue(endDate)} onChange={(event) => setEndDate(dayFrom(event.target.value))} />}
      </FactRow>
      <FactRow id="acces-invitation-plusieurs" immediate={false} more="Sans limite, pendant toute la période choisie.">
        {(field) => <input {...field} disabled={!isSandbox} type="checkbox" role="switch" className="adm2-switch" checked={multiUse} onChange={(event) => setMultiUse(event.target.checked)} />}
      </FactRow>
      {!periodValid ? <p role="alert" className="adm2-notice adm2-notice-bad">Choisissez une date de fin identique ou postérieure à la date de début.</p>
        : past ? <p role="alert" className="adm2-notice adm2-notice-bad">Choisissez une période qui ne commence pas dans le passé.</p> : null}
      <button type="button" className="adm2-button adm2-button-main adm2-button-wide" disabled={!isSandbox || !testerLabel.trim() || !periodValid || past || creating} onClick={() => void create()}>
        {creating ? "Génération…" : "Générer l’invitation"}
      </button>
      <p className="adm2-help">
        Le lien ne fonctionne que pendant la période choisie (du début de la première journée à la fin de la dernière).{" "}
        {multiUse
          ? "Chaque navigateur qui saisit le mot de passe peut lancer plusieurs sessions jusqu’à la fin de la période."
          : "Une fois activé, un seul navigateur peut lancer plusieurs sessions jusqu’à la fin de la période."}
      </p>
    </section>
  );
}

function PublicPassword({ production }: { production: boolean }) {
  return (
    <section className="adm2-card" aria-label="Mot de passe du site public">
      <div className="adm2-card-head"><h2>Mot de passe du site public</h2></div>
      {production ? <PublicPasswordField /> : (
        <FactRow id="acces-mot-de-passe-public" blocked="Se change depuis la production. Choisissez « Production » en haut de la page." stacked>
          {(field) => <input {...field} className="adm2-input adm2-input-full" type="password" autoComplete="off" value="" readOnly />}
        </FactRow>
      )}
    </section>
  );
}

function PublicPasswordField() {
  const { password, setPassword } = usePublicPassword();
  return (
    <FactRow id="acces-mot-de-passe-public" changed={password.length > 0} stacked>
      {(field) => <input {...field} className="adm2-input adm2-input-full" type="password" autoComplete="new-password" placeholder="Nouveau mot de passe" value={password} onChange={(event) => setPassword(event.target.value)} />}
    </FactRow>
  );
}
