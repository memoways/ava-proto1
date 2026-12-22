import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.98.0";
import { requireAdmin } from "../_shared/adminAuth.ts";
import {
  decryptInvitationCode,
  deriveInvitationCodeKey,
  encryptInvitationCode,
  externalTestInvitationStatus,
  generateExternalTestCode,
  normalizeExternalTestCode,
  sha256Hex,
} from "../_shared/externalTestInvitationCore.ts";
import { DEFAULT_PUBLIC_ORIGIN, PUBLIC_ORIGINS } from "../_shared/publicOrigins.ts";
import { withHttpSurface } from "../_shared/httpSurface.ts";

const ENVIRONMENT_SWITCH_EMAIL = "ulrich.fischer@memoways.com";

type Action = "list" | "create" | "revoke" | "reveal" | "rotate";
const ACTIONS: Action[] = ["list", "create", "revoke", "reveal", "rotate"];

/** `code_ciphertext` arrives by a Lovable migration; until then, behave as before. */
function missingCipherColumn(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return error.code === "42703" || error.code === "PGRST204" || /code_ciphertext/.test(error.message ?? "");
}

function headersFor(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") ?? "";
  const allowed = PUBLIC_ORIGINS.has(origin)
    || /^https:\/\/[^/]+\.lovableproject\.com$/.test(origin)
    || /^https:\/\/[a-z0-9-]+\.lovable\.app$/.test(origin)
    || /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin);
  return {
    "Access-Control-Allow-Origin": allowed ? origin : DEFAULT_PUBLIC_ORIGIN,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Cache-Control": "no-store",
    "Content-Type": "application/json",
    "Vary": "Origin",
  };
}

function json(req: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: headersFor(req) });
}

serve(withHttpSurface("manage-test-invitations", async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: headersFor(req) });
  if (req.method !== "POST") return json(req, { error: "Method not allowed" }, 405);

  const auth = await requireAdmin(req, headersFor(req));
  if (!auth.ok || !auth.userId) return auth.response!;

  const body = await req.json().catch(() => null) as Record<string, unknown> | null;
  const action = body?.action as Action | undefined;
  if (!body || !action || !ACTIONS.includes(action)) {
    return json(req, { error: "Invalid action" }, 400);
  }

  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) return json(req, { error: "Service unavailable" }, 503);
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
  const codeKey = await deriveInvitationCodeKey(serviceKey);
  const linkOrigin = req.headers.get("origin") ?? DEFAULT_PUBLIC_ORIGIN;

  const { data: profile, error: profileError } = await admin
    .from("admin_users")
    .select("user_id,default_environment_id")
    .eq("user_id", auth.userId)
    .single();
  const { data: authUser } = await admin.auth.admin.getUserById(auth.userId);
  if (profileError || !profile || !authUser?.user) {
    return json(req, { error: "Admin profile unavailable" }, 403);
  }

  if (action === "list") {
    const { data, error } = await admin
      .from("external_test_invitations")
      .select("id,environment_id,tester_label,created_at,valid_from,expires_at,redeemed_at,revoked_at,multi_use")
      .eq("created_by_user_id", auth.userId)
      .order("created_at", { ascending: false });
    if (error) return json(req, { error: "Unable to list invitations" }, 500);

    const recoverable = new Set<string>();
    const { data: ciphers, error: cipherError } = await admin
      .from("external_test_invitations")
      .select("id,code_ciphertext")
      .eq("created_by_user_id", auth.userId)
      .not("code_ciphertext", "is", null);
    if (!cipherError) for (const row of ciphers ?? []) recoverable.add(row.id);

    const ids = (data ?? []).map((row) => row.id);
    const sessionCounts = new Map<string, number>();
    if (ids.length > 0) {
      const { data: sessions } = await admin
        .from("sessions")
        .select("test_invitation_id")
        .in("test_invitation_id", ids);
      for (const session of sessions ?? []) {
        if (!session.test_invitation_id) continue;
        sessionCounts.set(
          session.test_invitation_id,
          (sessionCounts.get(session.test_invitation_id) ?? 0) + 1,
        );
      }
    }
    return json(req, {
      invitations: (data ?? []).map((row) => ({
        ...row,
        status: externalTestInvitationStatus(row),
        sessionCount: sessionCounts.get(row.id) ?? 0,
        codeRecoverable: recoverable.has(row.id),
      })),
    });
  }

  if (action === "revoke") {
    const invitationId = typeof body.invitationId === "string" ? body.invitationId : "";
    const { data, error } = await admin
      .from("external_test_invitations")
      .update({ revoked_at: new Date().toISOString() })
      .eq("id", invitationId)
      .eq("created_by_user_id", auth.userId)
      .is("revoked_at", null)
      .select("id")
      .maybeSingle();
    if (error) return json(req, { error: "Unable to revoke invitation" }, 500);
    if (!data) return json(req, { error: "Invitation not found" }, 404);
    return json(req, { ok: true });
  }

  if (action === "reveal" || action === "rotate") {
    const invitationId = typeof body.invitationId === "string" ? body.invitationId : "";
    const { data: invitation, error } = await admin
      .from("external_test_invitations")
      .select("id,expires_at,revoked_at")
      .eq("id", invitationId)
      .eq("created_by_user_id", auth.userId)
      .maybeSingle();
    if (error) return json(req, { error: "Unable to read invitation" }, 500);
    if (!invitation) return json(req, { error: "Invitation not found" }, 404);
    const link = `${linkOrigin}/test/${invitation.id}`;

    if (action === "reveal") {
      const { data: stored, error: readError } = await admin
        .from("external_test_invitations")
        .select("code_ciphertext")
        .eq("id", invitation.id)
        .maybeSingle();
      const code = readError ? null : await decryptInvitationCode(codeKey, invitation.id, stored?.code_ciphertext);
      if (!code) {
        return json(req, { error: "Mot de passe non conservé pour cette invitation : générez-en un nouveau.", link, recoverable: false }, 409);
      }
      return json(req, { link, code });
    }

    if (invitation.revoked_at || new Date(invitation.expires_at).getTime() <= Date.now()) {
      return json(req, { error: "Invitation révoquée ou expirée." }, 409);
    }
    const code = generateExternalTestCode();
    const codeHash = await sha256Hex(normalizeExternalTestCode(code));
    const cipher = await encryptInvitationCode(codeKey, invitation.id, code);
    let { error: updateError } = await admin
      .from("external_test_invitations")
      .update({ code_hash: codeHash, code_ciphertext: cipher })
      .eq("id", invitation.id)
      .eq("created_by_user_id", auth.userId);
    let recoverable = !updateError;
    if (missingCipherColumn(updateError)) {
      ({ error: updateError } = await admin
        .from("external_test_invitations")
        .update({ code_hash: codeHash })
        .eq("id", invitation.id)
        .eq("created_by_user_id", auth.userId));
      recoverable = false;
    }
    if (updateError) return json(req, { error: "Unable to renew the code" }, 500);
    return json(req, { link, code, recoverable });
  }

  const environmentId = typeof body.environmentId === "string" ? body.environmentId : "";
  const testerLabel = typeof body.testerLabel === "string" ? body.testerLabel.trim() : "";
  if (!testerLabel || testerLabel.length > 80) {
    return json(req, { error: "Tester label must contain 1 to 80 characters" }, 400);
  }
  const { data: environment } = await admin
    .from("environments")
    .select("id,type")
    .eq("id", environmentId)
    .eq("type", "sandbox")
    .maybeSingle();
  const email = (authUser.user.email ?? "").trim().toLowerCase();
  const mayUseEnvironment = environment
    && (email === ENVIRONMENT_SWITCH_EMAIL || profile.default_environment_id === environmentId);
  if (!mayUseEnvironment) {
    return json(req, { error: "Sandbox not available for this account" }, 403);
  }

  const now = Date.now();
  const fromMs = typeof body.validFrom === "string" ? Date.parse(body.validFrom) : now;
  const toMs = typeof body.validUntil === "string"
    ? Date.parse(body.validUntil)
    : now + 7 * 24 * 60 * 60 * 1000;
  if (!Number.isFinite(fromMs) || !Number.isFinite(toMs) || toMs <= fromMs || toMs <= now) {
    return json(req, { error: "La date de fin doit être après la date de début et dans le futur." }, 400);
  }
  if (toMs - fromMs > 366 * 24 * 60 * 60 * 1000) {
    return json(req, { error: "La période de validité ne peut pas dépasser un an." }, 400);
  }

  const code = generateExternalTestCode();
  const codeHash = await sha256Hex(normalizeExternalTestCode(code));
  const invitationId = crypto.randomUUID();
  const row = {
    id: invitationId,
    environment_id: environmentId,
    created_by_user_id: auth.userId,
    tester_label: testerLabel,
    code_hash: codeHash,
    valid_from: new Date(fromMs).toISOString(),
    expires_at: new Date(toMs).toISOString(),
    multi_use: body.multiUse === true,
  };
  const columns = "id,environment_id,tester_label,created_at,valid_from,expires_at,multi_use";
  const cipher = await encryptInvitationCode(codeKey, invitationId, code);
  let { data: invitation, error } = await admin
    .from("external_test_invitations")
    .insert({ ...row, code_ciphertext: cipher })
    .select(columns)
    .single();
  let codeRecoverable = !error;
  if (missingCipherColumn(error)) {
    ({ data: invitation, error } = await admin.from("external_test_invitations").insert(row).select(columns).single());
    codeRecoverable = false;
  }
  if (error || !invitation) return json(req, { error: "Unable to create invitation" }, 500);

  return json(req, {
    invitation: { ...invitation, redeemed_at: null, revoked_at: null, status: externalTestInvitationStatus({ ...invitation, redeemed_at: null, revoked_at: null }), sessionCount: 0, codeRecoverable },
    link: `${linkOrigin}/test/${invitation.id}`,
    code,
  }, 201);
}));
