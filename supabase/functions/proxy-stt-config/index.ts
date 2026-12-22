import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { enforceGameRequest } from "../_shared/gameRequestGuard.ts";
import { withHttpSurface } from "../_shared/httpSurface.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(withHttpSurface("proxy-stt-config", async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  const denied = await enforceGameRequest(req, "proxy-stt-config", corsHeaders);
  if (denied) return denied;

  // Gamilab STT was unwired on 22 Dec 2026 (docs/gamilab_stt_historique.md):
  // no Gamilab credential leaves the server any more. Only booleans go out.
  return new Response(
    JSON.stringify({
      configured: {
        deepgram: Boolean(Deno.env.get("DEEPGRAM_API_KEY")),
        openai_whisper: Boolean(Deno.env.get("OPENAI_API_KEY")),
        assemblyai: Boolean(Deno.env.get("ASSEMBLYAI_API_KEY")),
        gradium: Boolean(Deno.env.get("GRADIUM_API_KEY")),
      },
    }),
    {
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      },
    },
  );
}, { genericErrors: true, maxBodyBytes: 64 * 1024 }));
