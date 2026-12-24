import { format, startOfDay } from "date-fns";
import { fr } from "date-fns/locale";
import { CalendarIcon, Copy, Eye, KeyRound, RefreshCw, RotateCcw, ShieldX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { ENVIRONMENTS } from "@/services/environmentContext";
import type { ExternalTestInvitationStatus } from "@/services/externalTestInvitations";
import { copyInvitationText, formatInvitationDate, STATUS_LABELS, useTestInvitations } from "./access/useTestInvitations";

const STATUS_CLASSES: Record<ExternalTestInvitationStatus, string> = {
  scheduled: "border-violet-500/40 bg-violet-500/10 text-violet-700 dark:text-violet-300",
  available: "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  activated: "border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300",
  expired: "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  revoked: "border-slate-500/40 bg-slate-500/10 text-slate-700 dark:text-slate-300",
};

function DateField({ id, label, value, onChange, disabledBefore }: {
  id: string;
  label: string;
  value: Date | undefined;
  onChange: (date: Date | undefined) => void;
  disabledBefore: Date;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Popover>
        <PopoverTrigger asChild>
          <Button id={id} variant="outline" className={cn("w-full justify-start text-left font-normal", !value && "text-muted-foreground")}>
            <CalendarIcon className="mr-2 h-4 w-4" />
            {value ? format(value, "EEEE d MMMM yyyy", { locale: fr }) : "Choisir une date"}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar
            mode="single"
            selected={value}
            onSelect={onChange}
            locale={fr}
            disabled={(date) => date < startOfDay(disabledBefore)}
            initialFocus
            className={cn("p-3 pointer-events-auto")}
          />
        </PopoverContent>
      </Popover>
    </div>
  );
}

export default function TestInvitationsTab() {
  const {
    environment, isSandbox, invitations, activeCount, loading, load,
    testerLabel, setTesterLabel, multiUse, setMultiUse, startDate, setStartDate, endDate, setEndDate, periodValid, creating, create,
    createdSecret, setCreatedSecret, reveal, revealing, renew, revoke, revoking,
  } = useTestInvitations();

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h2 className="text-xl font-semibold">Invitations de test</h2>
        <p className="text-sm text-muted-foreground">
          Créez un accès externe unique vers votre sandbox. Vous ne voyez ici que les invitations
          créées avec votre compte.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base"><KeyRound className="h-4 w-4" /> Nouvelle invitation</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-lg border bg-muted/20 px-4 py-3 text-sm">
            Environnement ciblé : <strong>{isSandbox ? `Sandbox — ${environment?.label}` : "Production"}</strong>
          </div>
          {!isSandbox ? (
            <p className="text-sm text-amber-500">
              Les invitations externes sont réservées aux sandboxes. Sélectionnez-en une dans le menu en haut de page.
            </p>
          ) : null}
          <div className="space-y-2">
            <Label htmlFor="tester-label">Nom, pseudonyme ou référence du testeur</Label>
            <Input
              id="tester-label"
              value={testerLabel}
              onChange={(event) => setTesterLabel(event.target.value)}
              maxLength={80}
              placeholder="Ex. Camille — test septembre"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <DateField id="valid-from" label="Valable à partir du" value={startDate} onChange={setStartDate} disabledBefore={new Date()} />
            <DateField id="valid-until" label="Valable jusqu’au (inclus)" value={endDate} onChange={setEndDate} disabledBefore={startDate ?? new Date()} />
          </div>
          <div className="flex items-start gap-3 rounded-lg border p-3">
            <Checkbox id="multi-use" checked={multiUse} onCheckedChange={(value) => setMultiUse(value === true)} className="mt-0.5" />
            <div className="space-y-1">
              <Label htmlFor="multi-use" className="cursor-pointer">Plusieurs testeurs, plusieurs navigateurs</Label>
              <p className="text-xs text-muted-foreground">
                Le même lien et le même mot de passe fonctionnent pour toutes les personnes et tous les
                appareils, sans limite, pendant toute la période choisie.
              </p>
            </div>
          </div>
          {!periodValid ? (
            <p className="text-sm text-destructive">Choisissez une date de fin identique ou postérieure à la date de début.</p>
          ) : null}
          <Button onClick={() => void create()} disabled={!isSandbox || !testerLabel.trim() || !periodValid || creating}>
            {creating ? "Génération…" : "Générer l’invitation"}
          </Button>
          <p className="text-xs text-muted-foreground">
            Le lien ne fonctionne que pendant la période choisie (du début de la première journée à
            la fin de la dernière).{" "}
            {multiUse
              ? "Chaque navigateur qui saisit le mot de passe peut lancer plusieurs sessions jusqu’à la fin de la période."
              : "Une fois activé, un seul navigateur peut lancer plusieurs sessions jusqu’à la fin de la période."}
          </p>
        </CardContent>
      </Card>

      {createdSecret ? (
        <Card className="border-fuchsia-500/50 bg-fuchsia-500/5">
          <CardHeader><CardTitle className="text-base">À transmettre au testeur · {createdSecret.testerLabel}</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm font-medium text-fuchsia-700 dark:text-fuchsia-200">
              {createdSecret.origin === "renewed" ? "Nouveau mot de passe : l’ancien ne permet plus d’activer l’accès. " : ""}
              {createdSecret.recoverable
                ? "Ce mot de passe reste consultable ici, dans « Mes invitations »."
                : "Copiez le mot de passe maintenant : il ne sera plus affiché après avoir quitté cette page."}
            </p>
            <div className="space-y-2">
              <Label>Lien d’invitation</Label>
              <div className="flex gap-2">
                <Input readOnly value={createdSecret.link} />
                <Button variant="outline" size="icon" aria-label="Copier le lien" onClick={() => void copyInvitationText(createdSecret.link, "Lien")}>
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Mot de passe</Label>
              <div className="flex gap-2">
                <Input readOnly value={createdSecret.code} className="font-mono tracking-wide" />
                <Button variant="outline" size="icon" aria-label="Copier le mot de passe" onClick={() => void copyInvitationText(createdSecret.code, "Mot de passe")}>
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setCreatedSecret(null)}>Masquer</Button>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-3">
            <CardTitle className="text-base">Mes invitations · {activeCount} disponible{activeCount > 1 ? "s" : ""}</CardTitle>
            <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
              <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Actualiser
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? <p className="text-sm text-muted-foreground">Chargement…</p> : null}
          {!loading && invitations.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aucune invitation créée avec ce compte.</p>
          ) : null}
          <div className="space-y-3">
            {invitations.map((invitation) => {
              const label = ENVIRONMENTS.find((candidate) => candidate.id === invitation.environment_id)?.label ?? invitation.environment_id;
              return (
                <div key={invitation.id} className="flex flex-col justify-between gap-3 rounded-lg border p-4 sm:flex-row sm:items-center">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <strong>{invitation.tester_label}</strong>
                      {invitation.multi_use ? (
                        <span className="rounded-full border px-2 py-0.5 text-xs text-muted-foreground">Plusieurs testeurs</span>
                      ) : null}
                      <span className={`rounded-full border px-2 py-0.5 text-xs ${STATUS_CLASSES[invitation.status]}`}>
                        {STATUS_LABELS[invitation.status]}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Sandbox — {label} · valable du {formatInvitationDate(invitation.valid_from ?? invitation.created_at)} au {formatInvitationDate(invitation.expires_at)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {invitation.sessionCount} session{invitation.sessionCount > 1 ? "s" : ""}
                      {invitation.redeemed_at ? ` · activée le ${formatInvitationDate(invitation.redeemed_at)}` : ""}
                    </p>
                  </div>
                  {invitation.status === "available" || invitation.status === "activated" ? (
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => void copyInvitationText(`${window.location.origin}/test/${invitation.id}`, "Lien")}
                      >
                        <Copy className="mr-2 h-4 w-4" /> Copier le lien
                      </Button>
                      {invitation.codeRecoverable ? (
                        <Button variant="outline" size="sm" onClick={() => void reveal(invitation)} disabled={revealing === invitation.id}>
                          <Eye className="mr-2 h-4 w-4" /> Afficher le mot de passe
                        </Button>
                      ) : null}
                      <Button variant="outline" size="sm" onClick={() => void renew(invitation)} disabled={revealing === invitation.id}>
                        <RotateCcw className="mr-2 h-4 w-4" /> Nouveau mot de passe
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => void revoke(invitation)} disabled={revoking === invitation.id}>
                        <ShieldX className="mr-2 h-4 w-4" /> {revoking === invitation.id ? "Révocation…" : "Révoquer"}
                      </Button>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
