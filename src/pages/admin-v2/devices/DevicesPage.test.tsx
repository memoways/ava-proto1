import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DevicesTab from "@/components/admin/DevicesTab";
import { fakeRow, fakeWrites, setFakeRow } from "@/test/fakeAdminSettings";
import { fakeOtherWrites, resetFakeAdminClient } from "@/test/fakeAdminClient";
import { missingSettings, renderAdmin, saveBar, saveFromBar, TEST_ENVIRONMENT } from "@/test/adminPage";
import { DEVICE_SERVICES_KEY, normalizeDeviceServices } from "@/services/deviceServices";
import DevicesPage from "./DevicesPage";

vi.mock("@/integrations/supabase/client", async () => ({ supabase: (await import("@/test/fakeAdminClient")).fakeAdminClient }));

const stored = normalizeDeviceServices({});
const outputMode = "streaming_avatar" as const;
const changeOutputMode = vi.fn(async () => {});
const open = async () => {
  renderAdmin(<DevicesPage outputMode={outputMode} changeOutputMode={changeOutputMode} />);
  await screen.findByTestId("device-result-tablet");
};
const sorted = (value: unknown): unknown => (value && typeof value === "object" && !Array.isArray(value)
  ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([key, part]) => [key, sorted(part)])) : value);

describe("Appareils, nouvel admin", () => {
  beforeEach(() => {
    localStorage.clear();
    resetFakeAdminClient([{ key: DEVICE_SERVICES_KEY, environment_id: TEST_ENVIRONMENT, value: stored }]);
  });
  afterEach(() => { cleanup(); changeOutputMode.mockClear(); });

  it("montre chaque réglage de l'inventaire, sans rien écrire", async () => {
    setFakeRow(DEVICE_SERVICES_KEY, TEST_ENVIRONMENT, { ...stored, tablet: { ...stored.tablet, characters: { ...stored.tablet.characters, max: { ttsProvider: "elevenlabs", legacyVoiceId: "e-main" } } } });
    await open();
    expect(missingSettings("appareils", screen.getByTestId("devices-page"))).toEqual([]);
    expect(fakeWrites()).toEqual([]);
    expect(fakeOtherWrites()).toEqual([]);
  });

  it("enregistre le même objet que l'admin actuel", async () => {
    await open();
    const choice = within(screen.getByRole("region", { name: "Tablette" })).getByRole("combobox") as HTMLSelectElement;
    const voice = [...choice.options].find((option) => option.text === "Voix seule")!;
    fireEvent.change(choice, { target: { value: voice.value } });
    expect(await saveBar()).toHaveTextContent("Tablette");
    fireEvent.click(within(await saveBar()).getByText(/Voir le changement|Voir les/));
    expect(await saveBar()).toHaveTextContent("Voix seule");
    await saveFromBar();
    const mine = fakeRow(DEVICE_SERVICES_KEY, TEST_ENVIRONMENT);
    expect((mine as typeof stored).tablet.output).toBe("voice");

    cleanup();
    localStorage.clear();
    resetFakeAdminClient([{ key: DEVICE_SERVICES_KEY, environment_id: TEST_ENVIRONMENT, value: { ...stored, tablet: { ...stored.tablet, output: "voice" } } }]);
    renderAdmin(<DevicesTab />);
    await waitFor(() => expect(screen.getByTestId("effective-voice-tablet-max")).toBeInTheDocument());
    // The current panel saves the whole object: same fields, same values.
    const { saveDeviceServicesToDB, getDeviceServices } = await import("@/services/deviceServices");
    await saveDeviceServicesToDB(getDeviceServices());
    expect(sorted(mine)).toEqual(sorted(fakeRow(DEVICE_SERVICES_KEY, TEST_ENVIRONMENT)));
  });

  it("garde ce qu'une autre personne a changé ailleurs", async () => {
    await open();
    setFakeRow(DEVICE_SERVICES_KEY, TEST_ENVIRONMENT, { ...stored, desktop: { ...stored.desktop, output: "voice" } });
    const choice = within(screen.getByRole("region", { name: "Tablette" })).getByRole("combobox") as HTMLSelectElement;
    fireEvent.change(choice, { target: { value: [...choice.options].find((option) => option.text === "Voix seule")!.value } });
    await saveFromBar();
    const saved = fakeRow(DEVICE_SERVICES_KEY, TEST_ENVIRONMENT) as typeof stored;
    expect([saved.tablet.output, saved.desktop.output]).toEqual(["voice", "voice"]);
  });

  it("demande avant de couper la vidéo de tout le monde", async () => {
    await open();
    fireEvent.click(within(screen.getByRole("region", { name: "Vidéo ou voix pour tous" })).getByRole("button", { name: "Voix seule" }));
    const dialog = await screen.findByRole("alertdialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Annuler" }));
    expect(changeOutputMode).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole("region", { name: "Vidéo ou voix pour tous" })).getByRole("button", { name: "Voix seule" }));
    fireEvent.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: "Voix seule" }));
    await waitFor(() => expect(changeOutputMode).toHaveBeenCalledWith("tts"));
  });
});
