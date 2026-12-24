import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useUnsavedChanges } from "@/components/admin/unsaved/context";
import { toastSaveError } from "@/components/admin/unsaved/toastSaveError";
import { hashPublicPassword } from "../../../../supabase/functions/_shared/publicAccessPassword";

/** Password of the public site: one value, always on production, never read back. */
export function usePublicPassword() {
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

  return { password, setPassword, saving, save };
}
