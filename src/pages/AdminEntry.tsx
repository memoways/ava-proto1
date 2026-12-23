import { lazy, Suspense, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useConfirmLeave } from "@/components/admin/unsaved/context";
import {
  ADMIN_VERSION_PARAM,
  parseAdminVersion,
  readAdminVersion,
  storeAdminVersion,
  type AdminVersion,
} from "@/services/adminVersion";
import { AdminErrorBoundary } from "./admin-v2/AdminErrorBoundary";

const ClassicAdmin = lazy(() => import("./Admin"));
const AdminV2 = lazy(() => import("./admin-v2/AdminV2"));

const loading = <div className="p-6 text-sm">Chargement de l’admin…</div>;

/**
 * Shows the current admin (default) or the new one. `?admin=v2` and `?admin=classique` choose, the
 * browser remembers, and each admin has a button to the other. Both use the same addresses.
 */
export default function AdminEntry() {
  const location = useLocation();
  const navigate = useNavigate();
  const confirmLeave = useConfirmLeave();
  const asked = new URLSearchParams(location.search).get(ADMIN_VERSION_PARAM);
  const [version, setVersion] = useState<AdminVersion>(() => (asked === null ? readAdminVersion() : parseAdminVersion(asked)));

  useEffect(() => {
    if (asked === null) return;
    const chosen = parseAdminVersion(asked);
    storeAdminVersion(chosen);
    setVersion(chosen);
    const search = new URLSearchParams(location.search);
    search.delete(ADMIN_VERSION_PARAM);
    navigate({ pathname: location.pathname, search: search.toString(), hash: location.hash }, { replace: true });
  }, [asked, location, navigate]);

  // Neither admin is mounted before the choice is known: opening one loads its data.
  if (asked !== null) return loading;

  const show = (next: AdminVersion) => confirmLeave(() => {
    storeAdminVersion(next);
    setVersion(next);
  });

  if (version === "classique") {
    return <Suspense fallback={loading}><ClassicAdmin onTryNewAdmin={() => show("v2")} /></Suspense>;
  }
  return (
    <AdminErrorBoundary
      fallback={(
        <div role="alert" className="space-y-4 p-6 text-sm">
          <p>Le nouvel admin ne s’affiche pas. Rien n’a été enregistré ni perdu en base.</p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => show("classique")}>Revenir à l’admin actuel</Button>
            <Button variant="outline" onClick={() => window.location.reload()}>Recharger</Button>
          </div>
        </div>
      )}
    >
      <Suspense fallback={loading}><AdminV2 onLeave={() => show("classique")} /></Suspense>
    </AdminErrorBoundary>
  );
}
