import { createClient } from "https://esm.sh/@supabase/supabase-js@2.98.0";
import { DEFAULT_PUBLIC_ORIGIN, PUBLIC_ORIGINS } from "../_shared/publicOrigins.ts";
import {
  attemptClientKey,
  clientAddressSource,
  hashPublicPassword,
  parseStoredPassword,
  verifyPublicPassword,
} from "../_shared/publicAccessPassword.ts";
import { withHttpSurface } from "../_shared/httpSurface.ts";

function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") ?? "";
  const allowedOrigin = PUBLIC_ORIGINS.has(origin)
    || /^https:\/\/[^/]+\.lovableproject\.com$/.test(origin)
    || /^https:\/\/[a-z0-9-]+\.lovable\.app$/.test(origin)
    ? origin
    : DEFAULT_PUBLIC_ORIGIN;
  return {
    "Access-Control-Allow-Origin": allowedOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Expose-Headers": "Retry-After",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

const JSON_HEADERS = { "Content-Type": "application/json", "Cache-Control": "no-store" };

function reply(headers: Record<string, string>, body: Record<string, unknown>, status = 200, extra: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), { status, headers: { ...headers, ...JSON_HEADERS, ...extra } });
}

interface AttemptResult {
  allowed: boolean;
  retry_after: number;
  hot?: boolean;
}

Deno.serve(withHttpSurface("verify-public-access", async (req) => {
  const headers = corsHeaders(req);
  if (req.method === "OPTIONS") return new Response(null, { headers });
  if (req.method !== "POST") {
    return reply(headers, { ok: false }, 405);
  }

  try {
    const body = await req.json() as { password?: unknown };
    const password = typeof body.password === "string" ? body.password : "";
    if (password.length === 0 || password.length > 256) return reply(headers, { ok: false });

    const client = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
    // Audit lot A3b (G2): attempt limit per client and global, checked before
    // the slow hash and again when the outcome is recorded (atomic in SQL).
    const clientKey = await attemptClientKey(req.headers);
    const attempt = async (success: boolean | null): Promise<AttemptResult | null> => {
      const { data, error } = await client.rpc("public_access_attempt", { p_client_key: clientKey, p_success: success });
      if (error) {
        // Deployed before its migration: the RPC does not exist yet. Check the
        // password without the limit rather than lock every player out.
        if (error.code === "PGRST202" || error.code === "42883") {
          console.error("[verify-public-access] public_access_attempt missing: attempt limit NOT applied");
          return { allowed: true, retry_after: 0 };
        }
        console.error("[verify-public-access] attempt limit unavailable:", error.code, error.message);
        return null;
      }
      return data as unknown as AttemptResult;
    };
    const locked = (result: AttemptResult) =>
      reply(headers, { ok: false, retryAfter: Math.max(1, result.retry_after) }, 429, {
        "Retry-After": String(Math.max(1, result.retry_after)),
      });

    const before = await attempt(null);
    // Fail closed: without the limit, no password is checked.
    if (!before) return reply(headers, { ok: false }, 503);
    if (!before.allowed) return locked(before);

    const { data, error } = await client
      .from("admin_settings")
      .select("value")
      .eq("key", "public_access.password")
      .eq("environment_id", "prod")
      .maybeSingle();
    // A read error is not the player's failure: answer 503 without counting it.
    if (error) {
      console.error("[verify-public-access] password setting unreadable:", error.code);
      return reply(headers, { ok: false }, 503);
    }
    const stored = parseStoredPassword(data?.value);
    const ok = await verifyPublicPassword(password, stored);

    const after = await attempt(ok);
    if (!after) return reply(headers, { ok: false }, 503);
    if (!after.allowed) return locked(after);
    if (!ok) {
      console.log(`[verify-public-access] wrong password; client from ${clientAddressSource(req.headers)}${after.hot ? "; global limit HOT (100+ failures in 15 min)" : ""}`);
    }

    if (ok && stored.kind === "legacy-sha256") {
      // First correct entry since the lot: replace the unsalted SHA-256.
      // Only if the row still holds that legacy hash (an admin may have just changed it).
      const { error: upgradeError } = await client
        .from("admin_settings")
        .update({ value: await hashPublicPassword(password), updated_at: new Date().toISOString() })
        .eq("key", "public_access.password")
        .eq("environment_id", "prod")
        .eq("value->>sha256", stored.hash);
      if (upgradeError) console.error("[verify-public-access] hash upgrade failed:", upgradeError.code);
      else console.log("[verify-public-access] unsalted hash upgraded to PBKDF2");
    }
    return reply(headers, { ok });
  } catch {
    return reply(headers, { ok: false });
  }
}, { genericErrors: true, maxBodyBytes: 16 * 1024 }));
