import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AdminEntry from "./AdminEntry";

const mounted = vi.hoisted(() => [] as string[]);
const broken = vi.hoisted(() => ({ value: false }));
vi.mock("./Admin", () => ({ default: ({ onTryNewAdmin }: { onTryNewAdmin: () => void }) => { mounted.push("classique"); return <button onClick={onTryNewAdmin}>vers le nouveau</button>; } }));
vi.mock("./admin-v2/AdminV2", () => ({ default: ({ onLeave }: { onLeave: () => void }) => {
  mounted.push("v2");
  if (broken.value) throw new Error("panne d'essai");
  return <button onClick={onLeave}>vers l'actuel</button>;
} }));

const KEY = "ava_admin_version";
async function open(address: string) {
  const router = createMemoryRouter([{ path: "*", element: <AdminEntry /> }], { initialEntries: [address] });
  render(<RouterProvider router={router} />);
  await act(async () => { await vi.dynamicImportSettled(); });
  return () => { const { pathname, search, hash } = router.state.location; return `${pathname}${search}${hash}`; };
}

beforeEach(() => { localStorage.clear(); mounted.length = 0; broken.value = false; });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("aiguillage entre les deux admins", () => {
  it.each([null, "", "V3", "{", "classique"])("montre l'admin actuel quand le choix gardé est %j", async (stored) => {
    if (stored !== null) localStorage.setItem(KEY, stored);
    await open("/admin/video/extraits");
    expect(await screen.findByText("vers le nouveau")).toBeInTheDocument();
    expect(mounted).not.toContain("v2");
  });

  it("?admin= choisit, se retire de l'adresse, garde le reste, et l'autre admin ne se charge jamais", async () => {
    const address = await open("/admin/video/extraits?env=sandbox-benoit&admin=v2#bas");
    expect(await screen.findByText("vers l'actuel")).toBeInTheDocument();
    expect(address()).toBe("/admin/video/extraits?env=sandbox-benoit#bas");
    expect(localStorage.getItem(KEY)).toBe("v2");
    expect(new Set(mounted)).toEqual(new Set(["v2"]));
  });

  it.each(["classique", "autre", ""])("?admin=%s revient à l'admin actuel", async (wish) => {
    localStorage.setItem(KEY, "v2");
    await open(`/admin?admin=${wish}`);
    expect(await screen.findByText("vers le nouveau")).toBeInTheDocument();
    expect(localStorage.getItem(KEY)).toBe("classique");
    expect(mounted).not.toContain("v2");
  });

  it("bascule dans les deux sens à la même adresse", async () => {
    const address = await open("/admin/diffusion/langues");
    fireEvent.click(await screen.findByText("vers le nouveau"));
    fireEvent.click(await screen.findByText("vers l'actuel"));
    expect(await screen.findByText("vers le nouveau")).toBeInTheDocument();
    expect(address()).toBe("/admin/diffusion/langues");
    expect(localStorage.getItem(KEY)).toBe("classique");
  });

  it("marche sans stockage du navigateur", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("refusé"); });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("refusé"); });
    await open("/admin");
    fireEvent.click(await screen.findByText("vers le nouveau"));
    expect(await screen.findByText("vers l'actuel")).toBeInTheDocument();
  });

  it("une panne du nouvel admin laisse revenir à l'actuel", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    broken.value = true;
    await open("/admin?admin=v2");
    fireEvent.click(await screen.findByRole("button", { name: "Revenir à l’admin actuel" }));
    expect(await screen.findByText("vers le nouveau")).toBeInTheDocument();
  });
});
