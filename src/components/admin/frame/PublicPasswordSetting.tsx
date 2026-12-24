import { usePublicPassword } from "@/components/admin/access/usePublicPassword";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SaveButton } from "@/components/admin/unsaved/SaveButton";

export function PublicPasswordSetting() {
  const { password, setPassword, saving, save } = usePublicPassword();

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
