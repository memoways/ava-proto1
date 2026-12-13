import { getCachedSession } from "@/services/gameAuth";
import type { CinematicPlan, PlanAction } from "../../supabase/functions/_shared/cinematicPlans";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;

export interface SendToProductionInput {
  plan_id: string | null;
  action: PlanAction;
  ref: string;
  testers: string[];
  texts: string[];
  video_title: string;
  replaces_page_id: string;
}

export interface SendToProductionResult {
  status: "created" | "completed" | "already";
  plan: CinematicPlan;
}

const ERROR_MESSAGES: Record<string, string> = {
  notion_403: "L'intégration Notion n'a pas le droit d'écrire dans « Plans cinématiques ».",
  notion_404: "L'intégration Notion ne trouve pas « Plans cinématiques » (partage à vérifier).",
  not_a_plan: "Cette page n'est plus un plan cinématique.",
};

async function call<T>(body: Record<string, unknown>): Promise<T> {
  const session = await getCachedSession();
  const token = session?.access_token;
  if (!token) throw new Error("Connecte-toi en administrateur pour voir les plans.");
  // A function that is not deployed fails the CORS preflight: the browser only reports a network error.
  const res = await fetch(`${SUPABASE_URL}/functions/v1/cinematic-plans`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  }).catch(() => {
    throw new Error("La fonction des plans ne répond pas : elle n'est pas encore déployée dans Lovable Cloud, ou le réseau est coupé.");
  });
  const parsed = await res.json().catch(() => null) as (T & { error?: string }) | null;
  if (!res.ok || !parsed) {
    const code = parsed?.error ?? `HTTP ${res.status}`;
    throw new Error(ERROR_MESSAGES[code] ?? code);
  }
  return parsed;
}

export async function loadCinematicPlans(): Promise<CinematicPlan[]> {
  return (await call<{ plans: CinematicPlan[] }>({ action_name: "list" })).plans;
}

export function sendToProduction(input: SendToProductionInput): Promise<SendToProductionResult> {
  return call<SendToProductionResult>({ action_name: "send", ...input });
}
