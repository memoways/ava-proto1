import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  UI_TEXT_KEYS,
  defaultLocaleSettings,
  draftRow,
  frenchUiText,
  publicGateGaps,
  publicationGateReports,
  type PublicationGateInputs,
  type TranslationRow,
} from "@/services/locale";
import PublicationGatePanel, { PublicGateGapAlert } from "./PublicationGatePanel";

function uiRow(key: (typeof UI_TEXT_KEYS)[number]): TranslationRow {
  const markers = frenchUiText(key).match(/\{[a-zA-Z]+\}/g) ?? [];
  const status = key.startsWith("voiceReview.") ? "draft" : "validated";
  return { ...draftRow({ key, locale: "en", value: ["EN", ...markers].join(" "), origin: "llm" }), status };
}

const inputs: PublicationGateInputs = {
  ui: { sources: [], rows: UI_TEXT_KEYS.map(uiRow) },
  character: { sources: [], rows: [] },
  questionnaire: null,
  video: { sources: [{ scope: "video", entity_id: "v1", field: "title.x", french: "Le port", label: "Le port — Titre" }], rows: [] },
};
const reports = publicationGateReports(inputs);
const reviewKeys = UI_TEXT_KEYS.filter((key) => key.startsWith("voiceReview."));

describe("Porte de publication (Expérience › Langues, lot M10b)", () => {
  it("shows every scope with its counts, blocking or not, and an unreadable one as such", () => {
    render(<PublicationGatePanel reports={reports} loading={false} onReload={vi.fn()} />);
    expect(screen.getByTestId("publication-gate-verdict-en")).toHaveTextContent("Porte refusée (écrans)");
    const ui = screen.getByTestId("publication-gate-en-ui");
    expect(within(ui).getByText("Oui")).toBeInTheDocument();
    expect(within(ui).getByText(String(UI_TEXT_KEYS.length))).toBeInTheDocument();
    expect(within(ui).getByText(`Textes en cause (${reviewKeys.length})`)).toBeInTheDocument();
    expect(within(screen.getByTestId("publication-gate-en-video")).getByText("Non (signalé)")).toBeInTheDocument();
    expect(within(screen.getByTestId("publication-gate-en-questionnaire")).getByText(/Illisible/)).toBeInTheDocument();
  });

  it("signals a public language whose gate fails, with the texts in cause, without changing it", () => {
    const [gap] = publicGateGaps({ ...defaultLocaleSettings(), en: "public" }, reports);
    render(<PublicGateGapAlert gap={gap} />);
    const alert = screen.getByTestId("public-gate-gap-en");
    expect(alert).toHaveTextContent(`Anglais est « Publique » ici, mais la porte la refuserait aujourd'hui (écrans : ${reviewKeys.length} non validé(s))`);
    expect(alert).toHaveTextContent("Le statut n'est pas modifié automatiquement.");
    expect(alert).toHaveTextContent("Hors porte aujourd'hui (non bloquant) — textes vidéo : 1 non validé(s). Illisible : questions du questionnaire.");
    const items = screen.getByTestId("public-gate-gap-en-items");
    expect(within(items).getAllByRole("listitem")).toHaveLength(reviewKeys.length);
    expect(items).toHaveTextContent(`${reviewKeys[0]} (`);
  });
});
