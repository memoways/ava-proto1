import { createContext } from "react";

export interface AdminLogout {
  email?: string;
  /** Asks first about unsaved changes. */
  logout: () => void;
}

/** Given by `AdminAuthGate`, so that the new admin can show « Déconnexion » in its menu. */
export const AdminLogoutContext = createContext<AdminLogout | null>(null);
