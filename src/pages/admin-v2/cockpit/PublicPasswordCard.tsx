import { usePublicPassword } from "@/components/admin/access/usePublicPassword";
import { FactRow } from "@/components/adminV2/SettingField";

/** Password of the public site, on the Cockpit only (Ulrich, 26 Dec 2026). One value, always written on production. */
export function PublicPasswordCard({ production }: { production: boolean }) {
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
