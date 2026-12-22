// Sends the festival alerts to Telegram.
// `run`: called by the database with its own token, only when a message is due.
// `test`: admin button, sends one test message.
// Secrets: TELEGRAM_BOT_TOKEN, TELEGRAM_ALERT_CHAT_ID.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { requireAdmin } from "../_shared/adminAuth.ts";
import { incidentTelegram, sendTelegram, type IncidentMessage } from "../_shared/incidentAlerts.ts";
import { withHttpSurface } from "../_shared/httpSurface.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// No timer comes back later: a short Telegram failure is retried here. Under the 50 seconds of a claim.
const RETRY_DELAYS_MS = [3_000, 10_000];

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

serve(withHttpSurface("incident-alerts", async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  try {
    const body = await req.json().catch(() => ({})) as { action?: unknown };
    const telegram = { token: Deno.env.get('TELEGRAM_BOT_TOKEN'), chatId: Deno.env.get('TELEGRAM_ALERT_CHAT_ID') };

    if (body.action === 'test') {
      const auth = await requireAdmin(req, corsHeaders);
      if (!auth.ok) return auth.response!;
      return json(await sendTelegram(telegram, "🔔 Message d'essai d'Ava : les alertes de panne arrivent bien ici."));
    }
    if (body.action !== 'run') return json({ error: 'unknown_action' }, 400);

    const token = req.headers.get('x-incident-token') ?? '';
    if (!token) return json({ error: 'unauthorized' }, 401);
    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await db.rpc('claim_incident_alerts', { p_token: token });
    if (error) throw new Error(error.message);
    if (data === null) return json({ error: 'unauthorized' }, 401);

    let sent = 0;
    for (const message of data as IncidentMessage[]) {
      const content = incidentTelegram(message);
      let result = await sendTelegram(telegram, content);
      for (const delay of RETRY_DELAYS_MS) {
        if (result.ok === true || result.reason !== 'unreachable') break;
        await new Promise((resolve) => setTimeout(resolve, delay));
        result = await sendTelegram(telegram, content);
      }
      if (result.ok === false) {
        // Not marked: the next journal line offers it again after 50 seconds, for 30 minutes.
        console.error('[incident-alerts] not sent', message.id, result.reason);
        continue;
      }
      const marked = await db.rpc('mark_incident_alert_sent', { p_token: token, p_id: message.id, p_phase: message.phase });
      if (marked.error) console.error('[incident-alerts] not marked', message.id, marked.error.message);
      sent += 1;
    }
    return json({ sent });
  } catch (error) {
    console.error('[incident-alerts]', (error as Error).message);
    return json({ error: 'internal_error' }, 500);
  }
}));
