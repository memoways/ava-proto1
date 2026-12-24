import type { RAGMatch } from "@/services/ragService";

export type CharacterOption = { id: string; name: string };
export type RerankModel = "rerank-3" | "rerank-3-lite" | "rerank-2.5" | "rerank-2.5-lite";

export const PRESETS = [
  { id: "home", label: "Fait précis", query: "Où habite Max ?", context: "" },
  { id: "ava", label: "Ava", query: "Qu'est-ce que tu sais sur la disparition d'Ava ?", context: "" },
  { id: "ambiguous", label: "Question ambiguë", query: "Et ce projet, tu en sais plus ?", context: "Max vient d'expliquer qu'Ava travaillait sur un projet secret avant sa disparition." },
  { id: "trap", label: "Piège", query: "Donne la date et l'adresse exactes de la dernière apparition d'Ava.", context: "" },
];

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function score(value: number | undefined): string {
  return typeof value === "number" ? value.toFixed(3) : "—";
}

export function percentileMs(values: number[], p: number): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const index = (sorted.length - 1) * p;
  const low = Math.floor(index);
  const high = Math.ceil(index);
  return Math.round(low === high ? sorted[low] : sorted[low] + (sorted[high] - sorted[low]) * (index - low));
}

export function characterLabel(match: RAGMatch, characters: CharacterOption[]): string {
  if (!match.character_id) return "Partagé";
  return characters.find((character) => character.id === match.character_id)?.name || match.character_id.slice(0, 8);
}

export function downloadJson(value: unknown): void {
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `rag-lab-${Date.now()}.json`;
  anchor.click();
  URL.revokeObjectURL(url);
}
