import type { EvalPromptVariant } from "@/services/evalJudgePipeline";

export type EvalRunMode = "compare" | "ofat";

export interface LeverToggles {
  tempZero: boolean;
  tempHigh: boolean;
  ragConservative: boolean;
  ragGenerous: boolean;
}

export interface CompareSideState {
  variant: EvalPromptVariant;
  snapshotJson: string;
}

export function notionUrl(id: string): string {
  const clean = id.replace(/-/g, "");
  return clean ? `https://www.notion.so/${clean}` : "https://www.notion.so";
}
