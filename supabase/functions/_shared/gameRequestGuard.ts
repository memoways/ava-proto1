import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { isGameGuardDisabled, unguardedRequestWarning } from "./gameGuardMode.ts";
import { anonymousUserId, capClientKey } from "./edgeCaps.ts";

interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  retry_after: number;
}

function jsonError(
  message: string,
  status: number,
  corsHeaders: Record<string, string>,
  extraHeaders: Record<string, string> = {},
) {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: {
      ...corsHeaders,
      ...extraHeaders,
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}

/**
 * The Edge gateway verifies the JWT before the handler runs. This second layer
 * consumes the caller's atomic PostgreSQL quota using auth.uid() from that JWT.
 */
export async function enforceGameRequest(
  req: Request,
  bucket: string,
  corsHeaders: Record<string, string>,
  sessionId: string | null = null,
  alwaysEnforce = false,
): Promise<Response | null> {
  // Audit lot A3b (I5): on by default. Only GAME_SECURITY_ENFORCED=false turns
  // it off (incident rollback), and every request served that way is logged.
  if (!alwaysEnforce && isGameGuardDisabled(Deno.env.get("GAME_SECURITY_ENFORCED"))) {
    console.warn(unguardedRequestWarning(bucket));
    return null;
  }

  const authorization = req.headers.get("Authorization") ?? "";
  if (!authorization.startsWith("Bearer ")) {
    return jsonError("Authentication required", 401, corsHeaders);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const publishableKey = Deno.env.get("SUPABASE_PUBLISHABLE_KEY")
    ?? Deno.env.get("SUPABASE_ANON_KEY");
  if (!supabaseUrl || !publishableKey) {
    console.error("[game-guard] Supabase environment is incomplete");
    return jsonError("Security service unavailable", 503, corsHeaders);
  }

  const client = createClient(supabaseUrl, publishableKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.rpc("consume_game_rate_limit", {
    p_bucket: bucket,
    p_session_id: sessionId,
  });

  if (error) {
    console.error(`[game-guard] ${bucket} rate-limit error:`, error.code, error.message);
    const status = error.code === "42501" ? 401 : 503;
    return jsonError(
      status === 401 ? "Invalid game identity" : "Security service unavailable",
      status,
      corsHeaders,
    );
  }

  const limit = data as unknown as RateLimitResult;
  if (!limit?.allowed) {
    return jsonError("Rate limit exceeded", 429, corsHeaders, {
      "Retry-After": String(Math.max(1, limit?.retry_after ?? 60)),
      "X-RateLimit-Limit": String(limit?.limit ?? 0),
      "X-RateLimit-Remaining": "0",
    });
  }

  return enforceSharedCaps(req, bucket, authorization, corsHeaders);
}

/**
 * Audit lot A3c (I6): caps per address and for everyone, since an anonymous
 * identity can be created at will. A failing check never blocks a call: the
 * per-identity quota above still applies, and the failure is logged.
 */
async function enforceSharedCaps(
  req: Request,
  bucket: string,
  authorization: string,
  corsHeaders: Record<string, string>,
): Promise<Response | null> {
  try {
    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !serviceKey) {
      console.error("[game-guard] service key missing: address and global caps NOT applied");
      return null;
    }
    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await admin.rpc("consume_edge_rate_limit", {
      p_bucket: bucket,
      p_client_key: await capClientKey(req.headers),
      p_user_id: anonymousUserId(authorization),
    });
    if (error) {
      console.error(`[game-guard] ${bucket} caps unavailable, NOT applied:`, error.code, error.message);
      return null;
    }
    const cap = data as unknown as { allowed?: boolean; scope?: string; retry_after?: number };
    if (cap?.allowed !== false) return null;
    console.warn(`[game-guard] ${bucket} refused by the ${cap.scope} cap`);
    return jsonError("Rate limit exceeded", 429, corsHeaders, {
      "Retry-After": String(Math.max(1, cap.retry_after ?? 60)),
    });
  } catch (error) {
    console.error(`[game-guard] ${bucket} caps failed, NOT applied:`, error);
    return null;
  }
}
