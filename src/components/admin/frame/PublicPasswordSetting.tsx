import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useUnsavedChanges } from "@/components/admin/unsaved/context";
import { SaveButton } from "@/components/admin/unsaved/SaveButton";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";
import { hashPublicPassword } from "../../../../supabase/functions/_shared/publicAccessPassword";

export function PublicPasswordSetting() {
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (password.length < 8) {
      toast.error("Utilisez au moins 8 caractères pour le mot de passe public.");
      return false;
    }
    setSaving(true);
    // Audit lot A3b (G2): salted, slow hash (PBKDF2), checked by verify-public-access.
    const value = await hashPublicPassword(password);
    const { error } = await supabase
      .from("admin_settings" as never)
      .upsert({
        key: "public_access.password",
        environment_id: "prod",
        value,
        updated_at: new Date().toISOString(),
      } as never, { onConflict: "key,environment_id" });
    setSaving(false);
    if (error) {
      return toastSaveError(error);
    }
    setPassword("");
    toast.success("Mot de passe public mis à jour pour les nouvelles visites.");
  };

  useUnsavedChanges({
    dirty: password.length > 0,
    label: "Mot de passe d’accès public",
    saving,
    save,
    discard: () => setPassword(""),
    blocked: password.length < 8 ? "8 caractères au minimum." : null,
  });

  return (
    <div className="border-t pt-4">
      <Label htmlFor="public-access-password">Mot de passe d'accès public (global)</Label>
      <p className="mb-2 text-xs text-muted-foreground">
        La valeur actuelle n'est jamais relue dans le navigateur. Saisissez une nouvelle valeur pour la remplacer.
      </p>
      <div className="flex max-w-lg gap-2">
        <Input
          id="public-access-password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="Nouveau mot de passe"
        />
        <SaveButton size="default" dirty={password.length > 0} saving={saving} onClick={() => void save()} />
      </div>
    </div>
  );
}
