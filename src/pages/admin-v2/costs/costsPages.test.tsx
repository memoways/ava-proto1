import type { ComponentType } from "react";
import { cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const provider = vi.hoisted(() => ({ retry: vi.fn() }));
vi.mock("@/integrations/supabase/client", async () => ({ supabase: (await import("@/test/fakeAdminClient")).fakeAdminClient }));
vi.mock("@/services/llmUsageTracker", () => ({ retryCostForRow: provider.retry }));

import LLMUsageTab from "@/components/admin/LLMUsageTab";
import StreamingAvatarUsageTab from "@/components/admin/StreamingAvatarUsageTab";
import VoiceUsageTab from "@/components/admin/VoiceUsageTab";
import { applyTier, emptyPlan, serviceById, type SavedServicePlan } from "@/services/servicePlans";
import { missingSettings, renderAdmin, saveBar, saveFromBar } from "@/test/adminPage";
import { failFake, fakeOtherWrites, resetFakeAdminClient, setFakeTable } from "@/test/fakeAdminClient";
import { failFakeReads, fakeRow, fakeWrites, setFakeRow } from "@/test/fakeAdminSettings";
import AvatarCostsPage from "./AvatarCostsPage";
import ModelCostsPage from "./ModelCostsPage";
import VoiceCostsPage from "./VoiceCostsPage";

globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;

const KEY = "billing.service_plans";
const ago = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();
const plans: Record<string, SavedServicePlan> = {
  gradium: { ...applyTier(serviceById("gradium")!, "xs", "yearly", emptyPlan()), included: 1000, firstYearFeeUsd: 143 },
  elevenlabs: applyTier(serviceById("elevenlabs")!, "creator", "monthly", emptyPlan()),
  inworld: { ...emptyPlan(), funding: "prepaid", balanceUsd: 10, usdPerUnit: 0.00005 },
  cartesia: { ...emptyPlan(), account: "cancelled", monthlyFeeUsd: 5 },
  tavus: applyTier(serviceById("tavus")!, "builder", "monthly", emptyPlan()),
  heygen: applyTier(serviceById("heygen")!, "essential", "monthly", emptyPlan()),
  openrouter: { ...emptyPlan(), funding: "prepaid", balanceUsd: 5 },
};
const call = (id: number, over: object = {}) => ({
  id: `u${id}`, created_at: ago(id + 1), session_id: `s${id}`, feature_key: id % 2 ? "game_master" : "character_reply", request_type: "chat",
  model: id % 3 ? "a/model-one" : "b/model-two", prompt_tokens: 900, completion_tokens: 100 + id, total_tokens: 1000 + id, generation_id: `gen-${id}`,
  cost_usd: 0.0123 * (id + 1), status: "completed", metadata_json: null, error_message: null, ...over,
});
const speech = (id: number, service: string, over: object = {}, meta: object = {}) => ({
  id: `a${id}`, created_at: ago(id + 1), direction: "out", t_tts_first_byte_ms: 300 + id, t_tts_total_ms: 900 + id, tts_text_len: 700,
  metadata_json: { provider: service, model: service === "elevenlabs" ? "eleven_v3" : "default", status_code: 200, error_type: "ok", ...meta }, ...over,
});
const session = (id: number, service: string, over: object = {}) => ({
  id: `s${id}`, started_at: ago(id + 1), ended_at: ago(id + 0.9), duration_seconds: 420, output_mode: "streaming_avatar", streaming_avatar_provider: service,
  streaming_avatar_session_id: null, streaming_avatar_connect_ms: 1500 + id, streaming_avatar_first_frame_ms: 2500 + id, streaming_avatar_first_speech_ms: 3500 + id,
  streaming_avatar_fallback_reason: null, context_type: "production", ...over,
});

beforeEach(() => {
  localStorage.clear();
  provider.retry.mockReset();
  resetFakeAdminClient([{ key: KEY, environment_id: "prod", value: { plans } }]);
  setFakeTable("llm_usage", [...Array.from({ length: 8 }, (_, id) => call(id)), call(20, { status: "cost_fetch_failed", cost_usd: 0 }), call(24 * 60, { id: "old", cost_usd: 7 })]);
  setFakeTable("openrouter_cost_error_logs", [
    { id: "e1", occurred_at: ago(2), session_id: null, generation_id: "gen-20", error_type: "not_found", status_code: 404, error_message: "introuvable", source: "cost_fetch_retry", metadata_json: null },
    { id: "e2", occurred_at: ago(900), session_id: null, generation_id: "gen-1", error_type: "timeout", status_code: null, error_message: null, source: "cost_fetch_admin_retry", metadata_json: null },
  ]);
  setFakeTable("audio_latencies", [
    ...[0, 1, 2, 3].map((id) => speech(id, "gradium")), ...[4, 5, 6].map((id) => speech(id, "elevenlabs")), speech(7, "inworld"), speech(8, "fish"), speech(9, "cartesia"),
    speech(10, "gradium", {}, { error_type: "rate_limit", status_code: 429, error_message: "trop vite" }),
  ]);
  setFakeTable("sessions", [session(1, "tavus"), session(2, "heygen"), session(3, "anam"), session(4, "tavus", { streaming_avatar_fallback_reason: "connect_timeout", streaming_avatar_first_frame_ms: null })]);
});

const plain = (text: string | null | undefined) => (text ?? "").replace(/’/g, "'").replace(/\s+/g, " ").trim();
/** Value shown under or beside a label, in the current screen. */
const oldValue = (label: string) => plain(screen.getAllByText((_, node) => node?.tagName === "P" && plain(node.textContent) === label)[0].nextElementSibling?.textContent);
const stat = (page: HTMLElement, label: string) => {
  const name = [...page.querySelectorAll(".adm2-stat-name > span")].find((node) => plain(node.textContent) === label)!;
  return name.closest(".adm2-stat")! as HTMLElement;
};
const newValue = (page: HTMLElement, label: string) => plain(stat(page, label).querySelector(".adm2-stat-value")?.textContent);
/** Opens a page and waits for its figures. */
async function open(Page: ComponentType, id: string, first: string) {
  renderAdmin(<Page />);
  const page = await screen.findByTestId(id);
  await waitFor(() => expect(newValue(page, first)).not.toBe("…"));
  await waitFor(() => expect(within(page).queryByText("Lecture des forfaits…")).toBeNull());
  await waitFor(() => expect(newValue(page, id === "model-costs-page" ? "Reste chez OpenRouter" : "Forfait le plus entamé")).not.toBe("…"));
  return page;
}
const models = () => open(ModelCostsPage, "model-costs-page", "Requêtes");
const voices = () => open(VoiceCostsPage, "voice-costs-page", "Requêtes (période)");
const avatars = () => open(AvatarCostsPage, "avatar-costs-page", "Sessions avatar");
const card = (page: HTMLElement, name: string) => within(page).getByRole("article", { name });
const planCard = (page: HTMLElement, name: string) => page.querySelector<HTMLElement>(`li[aria-label="Forfait ${name}"]`)!;
const field = (page: HTMLElement, name: string, service: string) => within(planCard(page, service)).getByLabelText(`${name}, ${service}`, { selector: "input, select" }) as HTMLInputElement;
const typed = (page: HTMLElement, name: string, service: string, value: string) => fireEvent.change(field(page, name, service), { target: { value } });
const answerQuestion = async (name: string) => fireEvent.click(await screen.findByRole("button", { name }));
const stored = () => (fakeRow(KEY, "prod") as { plans: Record<string, SavedServicePlan> }).plans;

describe("mêmes chiffres que l'admin classique", () => {
  it("modèles", async () => {
    const pairs = [["Coût total (filtre)", "Coût total (filtre)"], ["Coût aujourd'hui", "Coût aujourd'hui"], ["Coût 30 jours", "Coût 30 jours"], ["Requêtes", "Requêtes"], ["Tokens total", ""], ["Erreurs coût total", "err"], ["404 coût", "err"], ["Timeouts / 5xx", "err"]];
    renderAdmin(<LLMUsageTab />);
    await waitFor(() => expect(oldValue("Requêtes")).toBe("9"));
    const old = Object.fromEntries(pairs.map(([label]) => [label, oldValue(label)]));
    expect(old["Coût total (filtre)"]).toMatch(/^\$0\.4428/);
    cleanup();
    const page = await models();
    for (const label of ["Coût total (filtre)", "Coût aujourd'hui", "Coût 30 jours", "Requêtes"]) expect(newValue(page, label), label).toBe(old[label]);
    expect(plain(stat(page, "Requêtes").textContent)).toContain(`Tokens total : ${old["Tokens total"]}`);
    fireEvent.mouseDown(within(page).getByRole("tab", { name: "Erreurs de coût (2)" }), { button: 0 });
    for (const label of ["Erreurs coût total", "404 coût", "Timeouts / 5xx"]) expect(newValue(page, label), label).toBe(old[label]);
  });

  /** The cost of a service in the current screen: the first line under its name. */
  const oldCards = () => Object.fromEntries([...document.querySelectorAll("h3")].flatMap((title) => {
    const box = title.closest("div.border");
    const cost = box?.querySelector("p.text-2xl");
    return cost ? [[title.textContent!, [...cost.parentElement!.children].map((node) => plain(node.textContent)).slice(0, 3)]] : [];
  }));

  it.each(["24 heures", "7 jours", "30 jours", "Tout"])("voix, %s", async (period) => {
    renderAdmin(<VoiceUsageTab />);
    await waitFor(() => expect(document.querySelectorAll("p.text-2xl").length).toBeGreaterThan(3));
    fireEvent.click(screen.getByRole("button", { name: period }));
    const old = oldCards();
    const totals = ["Requêtes (période)", "Taux d'erreur global", "Caractères TTS"].map(oldValue);
    const errors = oldValue("Erreurs");
    cleanup();
    const page = await voices();
    fireEvent.click(within(page).getByRole("button", { name: period }));
    expect(["Requêtes (période)", "Taux d'erreur global", "Caractères TTS"].map((label) => newValue(page, label))).toEqual(totals);
    expect(plain(stat(page, "Taux d'erreur global").textContent)).toContain(`Erreurs : ${errors}`);
    for (const name of ["ElevenLabs", "Gradium TTS", "Fish Audio"]) for (const text of old[name]) expect(plain(card(page, name).textContent), name).toContain(text);
  });

  it("vidéo", async () => {
    renderAdmin(<StreamingAvatarUsageTab />);
    await waitFor(() => expect(document.querySelectorAll("p.text-2xl").length).toBeGreaterThan(2));
    const old = oldCards();
    const totals = ["Sessions avatar", "Taux de repli", "Minutes streamées"].map(oldValue);
    cleanup();
    const page = await avatars();
    expect(["Sessions avatar", "Taux de repli", "Minutes streamées"].map((label) => newValue(page, label))).toEqual(totals);
    for (const name of ["Tavus", "Anam", "HeyGen LiveAvatar"]) for (const text of old[name]) expect(plain(card(page, name).textContent), name).toContain(text);
  });
});

describe("réglages des forfaits", () => {
  it("montre chaque réglage et n'écrit rien à l'ouverture", async () => {
    const voice = missingSettings("couts", await voices());
    cleanup();
    const video = missingSettings("couts", await avatars());
    expect(voice.filter((id) => video.includes(id))).toEqual([]);
    expect(fakeWrites()).toEqual([]);
    expect(fakeOtherWrites()).toEqual([]);
  });

  it("dit que c'est partagé, demande, puis enregistre le même objet et garde le changement d'un collègue", async () => {
    const page = await voices();
    typed(page, "Prix payé par mois", "ElevenLabs", "30");
    setFakeRow(KEY, "prod", { plans: { ...plans, elevenlabs: { ...plans.elevenlabs, startedOn: "2026-10-01" }, tavus: { ...plans.tavus, monthlyFeeUsd: 61 } } });
    const saving = saveFromBar();
    expect((await screen.findByRole("alertdialog")).textContent).toMatch(/production.*Prix payé par mois : 22,00 \$ → 30,00 \$/);
    expect(fakeWrites()).toEqual([]);
    await answerQuestion("Enregistrer pour tous");
    await saving;
    expect(stored().elevenlabs).toEqual({ ...plans.elevenlabs, tierId: "custom", monthlyFeeUsd: 30, startedOn: "2026-10-01" });
    expect(stored().tavus.monthlyFeeUsd).toBe(61);
    expect(fakeWrites().every(({ key, environment_id }) => key === KEY && environment_id === "prod")).toBe(true);
    // The cost of the period follows the new price: 30 × 7 / 30.
    await waitFor(() => expect(card(page, "ElevenLabs").textContent).toContain("7,00 $"));
  });

  it("n'écrit rien si la personne renonce", async () => {
    const page = await voices();
    typed(page, "Prix payé par mois", "ElevenLabs", "30");
    fireEvent.click(within(await saveBar()).getByRole("button", { name: "Enregistrer" }));
    await answerQuestion("Annuler");
    expect(fakeWrites()).toEqual([]);
    expect(field(page, "Prix payé par mois", "ElevenLabs").value).toBe("30");
  });

  it("montre le conflit au lieu d'écraser la même valeur changée par un collègue", async () => {
    const page = await voices();
    typed(page, "Prix payé par mois", "ElevenLabs", "30");
    setFakeRow(KEY, "prod", { plans: { ...plans, elevenlabs: { ...plans.elevenlabs, monthlyFeeUsd: 25 } } });
    fireEvent.click(within(await saveBar()).getByRole("button", { name: "Enregistrer" }));
    await answerQuestion("Enregistrer pour tous");
    const alert = await within(planCard(page, "ElevenLabs")).findByRole("alert");
    expect(alert.textContent).toMatch(/25,00 \$.*30,00 \$/);
    expect(fakeWrites()).toEqual([]);
    expect(field(page, "Prix payé par mois", "ElevenLabs").value).toBe("30");
    fireEvent.click(within(alert).getByRole("button"));
    expect(field(page, "Prix payé par mois", "ElevenLabs").value).toBe("25");
  });

  it("après avoir vu le conflit, enregistrer de nouveau remplace la valeur du collègue", async () => {
    const page = await voices();
    typed(page, "Prix payé par mois", "ElevenLabs", "30");
    setFakeRow(KEY, "prod", { plans: { ...plans, elevenlabs: { ...plans.elevenlabs, monthlyFeeUsd: 25 } } });
    fireEvent.click(within(await saveBar()).getByRole("button", { name: "Enregistrer" }));
    await answerQuestion("Enregistrer pour tous");
    await within(planCard(page, "ElevenLabs")).findByRole("alert");
    const saving = saveFromBar();
    expect((await screen.findByRole("alertdialog")).textContent).toMatch(/25,00 \$ → 30,00 \$/);
    await answerQuestion("Enregistrer pour tous");
    await saving;
    expect(stored().elevenlabs.monthlyFeeUsd).toBe(30);
  });

  it("vouvoie dans les notes des forfaits", async () => {
    for (const read of [voices, avatars, models]) {
      expect((await read()).textContent).not.toMatch(/\b(saisis|inscris|indique|corrige|mets|tu)\b/i);
      cleanup();
    }
  });

  it("garde le brouillon quand on filtre un autre service ou qu'on rafraîchit", async () => {
    const page = await voices();
    typed(page, "Crédit chargé", "Inworld", "12.5");
    fireEvent.change(within(page).getByLabelText("Service"), { target: { value: "gradium" } });
    expect(planCard(page, "Inworld").hidden).toBe(true);
    fireEvent.click(within(page).getByRole("button", { name: "Rafraîchir" }));
    await waitFor(() => expect(within(page).getByRole("button", { name: "Rafraîchir" })).toBeTruthy());
    fireEvent.change(within(page).getByLabelText("Service"), { target: { value: "all" } });
    expect(field(page, "Crédit chargé", "Inworld").value).toBe("12.5");
  });

  it("choisir un forfait publié remplit les montants ; le prix se saisit pour 1 000 caractères ; aucun montant négatif", async () => {
    const page = await voices();
    const tier = field(page, "Forfait choisi", "ElevenLabs") as unknown as HTMLSelectElement;
    fireEvent.change(tier, { target: { value: String([...tier.options].findIndex(({ text }) => text.startsWith("Pro"))) } });
    expect(field(page, "Prix payé par mois", "ElevenLabs").value).toBe("99");
    expect(field(page, "Volume inclus par mois", "ElevenLabs").value).toBe("600000");
    expect(field(page, "Prix à l’usage", "Inworld").value).toBe("0.05");
    typed(page, "Prix à l’usage", "Inworld", "0.08");
    typed(page, "Crédit chargé", "Inworld", "-3");
    fireEvent.click(within(await saveBar()).getByRole("button", { name: /^(Tout enregistrer|Enregistrer tout)/ }));
    await answerQuestion("Enregistrer pour tous");
    await waitFor(() => expect(screen.queryByText(/forfait Inworld.* pour tout le monde/)).toBeTruthy());
    await answerQuestion("Enregistrer pour tous");
    await waitFor(() => expect(screen.queryByTestId("unsaved-bar")).toBeNull());
    expect(stored().elevenlabs).toEqual(applyTier(serviceById("elevenlabs")!, "pro", "monthly", plans.elevenlabs));
    expect(stored().inworld).toMatchObject({ usdPerUnit: 0.00008, balanceUsd: 10 });
  });

  it("retient le bloc ouvert dans ce navigateur, par famille", async () => {
    const page = await avatars();
    fireEvent.click(within(page).getByRole("switch", { hidden: true }));
    expect(localStorage.getItem("ava:admin:service-plans-open:video")).toBe("1");
    expect(localStorage.getItem("ava:admin:service-plans-open:voice")).toBeNull();
    expect(fakeWrites()).toEqual([]);
  });
});

describe("lectures ratées et chiffres incomplets", () => {
  it("dit que les forfaits n'ont pas été lus, sans les montrer vides", async () => {
    failFakeReads((key) => key === KEY);
    renderAdmin(<VoiceCostsPage />);
    const page = await screen.findByTestId("voice-costs-page");
    expect(await within(page).findByText(/Forfaits non chargés : lecture refusée/)).toBeTruthy();
    await waitFor(() => expect(newValue(page, "Coût estimé de la période")).toBe("Non lu"));
    expect(newValue(page, "Forfait le plus entamé")).toBe("Non lu");
    expect(page.textContent).not.toContain("non saisi");
    expect(planCard(page, "Gradium")).toBeNull();
  });

  it.each([
    [ModelCostsPage, "model-costs-page", "llm_usage", "Requêtes"],
    [VoiceCostsPage, "voice-costs-page", "audio_latencies", "Requêtes (période)"],
    [AvatarCostsPage, "avatar-costs-page", "sessions", "Sessions avatar"],
  ] as const)("ne montre pas zéro quand la consommation n'est pas lue (%#)", async (Page, id, table, label) => {
    failFake(table);
    renderAdmin(<Page />);
    const page = await screen.findByTestId(id);
    await waitFor(() => expect(newValue(page, label)).toBe("Non lu"));
    expect(within(page).getAllByRole("alert")[0].textContent).toContain("lecture refusée");
    await waitFor(() => expect(within(page).getByText(/Les montants saisis sont là, pas ce qui a été consommé/)).toBeTruthy());
  });

  it("dit quand les sandboxes n'ont pas pu être retirées", async () => {
    const page = await models();
    failFake("sessions");
    fireEvent.click(within(page).getByLabelText("Inclure les sandboxes"));
    expect(newValue(page, "Requêtes")).toBe("…");
    expect(await within(page).findByText(/Sandboxes non retirées/)).toBeTruthy();
    expect(newValue(page, "Requêtes")).toBe("9");
  });

  it("retire les appels des sandboxes, mais pas du crédit OpenRouter", async () => {
    const page = await models();
    const left = newValue(page, "Reste chez OpenRouter");
    setFakeTable("sessions", [{ id: "s0" }, { id: "s1" }]);
    fireEvent.click(within(page).getByLabelText("Inclure les sandboxes"));
    await waitFor(() => expect(newValue(page, "Requêtes")).toBe("2"));
    expect(newValue(page, "Reste chez OpenRouter")).toBe(left);
  });

  it("dit « au moins » quand la liste a été coupée", async () => {
    setFakeTable("llm_usage", Array.from({ length: 1000 }, (_, id) => call(id / 100, { id: `u${id}`, cost_usd: 0.001 })));
    const page = await models();
    expect(newValue(page, "Requêtes")).toBe("au moins 1000");
    expect(newValue(page, "Reste chez OpenRouter")).toMatch(/^au plus/);
  });

  it("nomme le service sans prix, et celui dont le compte est arrêté", async () => {
    const page = await voices();
    expect(stat(page, "Coût estimé de la période").textContent).toContain("Sans prix : Fish Audio");
    expect(page.textContent).toContain("Compte arrêté, hors des totaux ci-dessus : Cartesia");
    expect(stat(page, "Forfait le plus entamé").textContent).toContain("Dépassé : Gradium");
  });
});

describe("appels des modèles", () => {
  it("demande avant de redemander les coûts, et n'appelle personne si on renonce", async () => {
    provider.retry.mockResolvedValue(true);
    const page = await models();
    const button = () => within(page).getByRole("button", { name: "Recalculer coûts manquants (1)" });
    fireEvent.click(button());
    await answerQuestion("Annuler");
    expect(provider.retry).not.toHaveBeenCalled();
    fireEvent.click(button());
    await answerQuestion("Redemander");
    await waitFor(() => expect(provider.retry).toHaveBeenCalledTimes(1));
    expect(provider.retry.mock.calls[0][0]).toMatchObject({ id: "u20", generation_id: "gen-20" });
  });

  it("filtre les appels et dit lesquels sont comptés", async () => {
    const page = await models();
    fireEvent.change(within(page).getByLabelText("Statut"), { target: { value: "cost_fetch_failed" } });
    expect(newValue(page, "Requêtes")).toBe("1");
    expect(stat(page, "Coût total (filtre)").textContent).toMatch(/1 appel sans coût connu.*Filtré : coût non récupéré/);
    fireEvent.mouseDown(within(page).getByRole("tab", { name: "Derniers appels" }), { button: 0 });
    expect(within(page).getByText("1 appel.")).toBeTruthy();
    expect(within(page).getAllByRole("row")).toHaveLength(2);
  });
});
