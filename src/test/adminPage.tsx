import type { ReactNode } from "react";
import { readFileSync } from "node:fs";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { UnsavedChangesProvider } from "@/components/admin/unsaved/UnsavedChanges";
import { HoldPage } from "@/components/adminV2/HoldPage";
import { AdminEnvironmentProvider } from "@/contexts/AdminEnvironmentContext";

export const TEST_ENVIRONMENT = "sandbox-ulrich";
const profile = { user_id: "admin", email: "admin@example.test", display_name: "Admin", default_environment_id: TEST_ENVIRONMENT } as const;

/** A page or a panel with what the admin gives it: the environment, the addresses and the save bar. */
export function renderAdmin(node: ReactNode, path = "/admin/page") {
  const router = createMemoryRouter([{
    path: "*",
    element: <AdminEnvironmentProvider profile={profile}><UnsavedChangesProvider><HoldPage>{node}</HoldPage></UnsavedChangesProvider></AdminEnvironmentProvider>,
  }], { initialEntries: [path] });
  return { router, ...render(<RouterProvider router={router} />) };
}

export const saveBar = () => screen.findByTestId("unsaved-bar");
export async function saveFromBar(): Promise<void> {
  fireEvent.click(within(await saveBar()).getByRole("button", { name: "Enregistrer" }));
  await waitFor(() => { if (screen.queryByTestId("unsaved-bar")) throw new Error("Barre encore affichée"); });
}
/** Opens every fold: what is folded is still on the page. */
export function openFolds(root: ParentNode = document): void {
  for (const fold of root.querySelectorAll("details")) fold.open = true;
}

/** Settings of the inventory whose name a page does not show, in its texts or in the names of its fields. */
export function missingSettings(page: string, root: Element, except: (id: string) => boolean = () => false): string[] {
  openFolds(root);
  const plain = (text: string) => text.replace(/’/g, "'");
  const shown = plain(`${root.textContent} ${[...root.querySelectorAll("[aria-label]")].map((node) => node.getAttribute("aria-label")).join(" ")}`);
  const { settings } = JSON.parse(readFileSync("docs/inventaire_reglages_admin.json", "utf8")) as { settings: Array<{ id: string; page: string; label: string }> };
  return settings.filter((setting) => setting.page === page && !except(setting.id) && !shown.includes(plain(setting.label))).map(({ id }) => id);
}
