import { useEffect, useMemo, useState } from "react";
import { addDays, endOfDay, isSameDay, startOfDay } from "date-fns";
import { toast } from "sonner";
import { browserConfirm, type Confirm } from "@/components/admin/unsaved/draftOptions";
import { useAdminEnvironment } from "@/contexts/AdminEnvironmentContext";
import { ENVIRONMENTS } from "@/services/environmentContext";
import {
  createExternalTestInvitation,
  listExternalTestInvitations,
  renewExternalTestInvitationCode,
  revealExternalTestInvitation,
  revokeExternalTestInvitation,
  type ExternalTestInvitationStatus,
  type ExternalTestInvitationSummary,
} from "@/services/externalTestInvitations";

export const STATUS_LABELS: Record<ExternalTestInvitationStatus, string> = {
  scheduled: "Programmée",
  available: "Disponible",
  activated: "Activée",
  expired: "Expirée",
  revoked: "Révoquée",
};

export interface CreatedSecret {
  link: string;
  code: string;
  testerLabel: string;
  /** Can be shown again later from « Mes invitations ». */
  recoverable: boolean;
  origin: "created" | "revealed" | "renewed";
}

export function formatInvitationDate(value: string): string {
  return new Date(value).toLocaleString("fr-CH");
}

export async function copyInvitationText(value: string, label: string): Promise<void> {
  await navigator.clipboard.writeText(value);
  toast.success(`${label} copié.`);
}

/** Invitations of the connected account, shared by the two admins. */
export function useTestInvitations(confirm: Confirm = browserConfirm) {
  const { environmentId } = useAdminEnvironment();
  const [testerLabel, setTesterLabel] = useState("");
  const [multiUse, setMultiUse] = useState(false);
  const [startDate, setStartDate] = useState<Date | undefined>(() => new Date());
  const [endDate, setEndDate] = useState<Date | undefined>(() => addDays(new Date(), 7));
  const [invitations, setInvitations] = useState<ExternalTestInvitationSummary[]>([]);
  const [createdSecret, setCreatedSecret] = useState<CreatedSecret | null>(null);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [revoking, setRevoking] = useState<string | null>(null);
  const [revealing, setRevealing] = useState<string | null>(null);
  const environment = ENVIRONMENTS.find((candidate) => candidate.id === environmentId);
  const isSandbox = environment?.type === "sandbox";
  const periodValid = !!startDate && !!endDate && startOfDay(endDate) >= startOfDay(startDate);

  const activeCount = useMemo(
    () => invitations.filter((invitation) => invitation.status === "available").length,
    [invitations],
  );

  async function load(): Promise<void> {
    setLoading(true);
    try {
      setInvitations(await listExternalTestInvitations());
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Impossible de charger les invitations.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  async function create(): Promise<void> {
    const label = testerLabel.trim();
    if (!isSandbox) {
      toast.error("Sélectionnez une sandbox avant de créer une invitation.");
      return;
    }
    if (!label) {
      toast.error("Ajoutez un nom, un pseudonyme ou une référence de test.");
      return;
    }
    if (!startDate || !endDate || !periodValid) {
      toast.error("Choisissez une période de validité correcte.");
      return;
    }
    setCreating(true);
    try {
      const validFrom = isSameDay(startDate, new Date()) ? new Date() : startOfDay(startDate);
      const result = await createExternalTestInvitation({
        environmentId,
        testerLabel: label,
        validFrom: validFrom.toISOString(),
        validUntil: endOfDay(endDate).toISOString(),
        multiUse,
      });
      setCreatedSecret({ link: result.link, code: result.code, testerLabel: label,
        recoverable: result.invitation.codeRecoverable === true, origin: "created" });
      setInvitations((current) => [result.invitation, ...current]);
      setTesterLabel("");
      toast.success(result.invitation.codeRecoverable
        ? "Invitation créée. Le mot de passe reste consultable dans « Mes invitations »."
        : "Invitation créée. Copiez maintenant son mot de passe.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Impossible de créer l’invitation.");
    } finally {
      setCreating(false);
    }
  }

  async function reveal(invitation: ExternalTestInvitationSummary): Promise<void> {
    setRevealing(invitation.id);
    try {
      const secret = await revealExternalTestInvitation(invitation.id);
      setCreatedSecret({ ...secret, testerLabel: invitation.tester_label, recoverable: true, origin: "revealed" });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Mot de passe non disponible pour cette invitation.");
    } finally {
      setRevealing(null);
    }
  }

  async function renew(invitation: ExternalTestInvitationSummary): Promise<void> {
    if (!await confirm({
      title: `Nouveau mot de passe pour ${invitation.tester_label} ?`,
      text: "L’ancien ne permettra plus d’activer l’accès ; les navigateurs déjà connectés restent connectés.",
      action: "Nouveau mot de passe",
    })) return;
    setRevealing(invitation.id);
    try {
      const secret = await renewExternalTestInvitationCode(invitation.id);
      const recoverable = secret.recoverable !== false;
      setCreatedSecret({ link: secret.link, code: secret.code, testerLabel: invitation.tester_label, recoverable, origin: "renewed" });
      setInvitations((current) => current.map((item) => (item.id === invitation.id ? { ...item, codeRecoverable: recoverable } : item)));
      toast.success("Nouveau mot de passe généré.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Impossible de générer un nouveau mot de passe.");
    } finally {
      setRevealing(null);
    }
  }

  async function revoke(invitation: ExternalTestInvitationSummary): Promise<void> {
    if (!await confirm({ title: `Révoquer l’invitation de ${invitation.tester_label} ?`, action: "Révoquer" })) return;
    setRevoking(invitation.id);
    try {
      await revokeExternalTestInvitation(invitation.id);
      setInvitations((current) => current.map((item) => (
        item.id === invitation.id
          ? { ...item, status: "revoked", revoked_at: new Date().toISOString() }
          : item
      )));
      toast.success("Invitation révoquée.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Impossible de révoquer l’invitation.");
    } finally {
      setRevoking(null);
    }
  }

  return {
    environment, isSandbox, invitations, activeCount, loading, load,
    testerLabel, setTesterLabel, multiUse, setMultiUse, startDate, setStartDate, endDate, setEndDate, periodValid, creating, create,
    createdSecret, setCreatedSecret, reveal, revealing, renew, revoke, revoking,
  };
}
