import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { enforceGameRequest } from "../_shared/gameRequestGuard.ts";
import { edgeLanguageCode } from "../_shared/locales.ts";
import { withHttpSurface } from "../_shared/httpSurface.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

serve(withHttpSurface("proxy-stt-whisper", async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const denied = await enforceGameRequest(req, "proxy-stt-whisper", corsHeaders);
  if (denied) return denied;

  try {
    const apiKey = Deno.env.get("OPENAI_API_KEY");
    if (!apiKey) throw new Error("OPENAI_API_KEY not configured");

    const inForm = await req.formData();
    const file = inForm.get("file");
    // Allow-list (lot M2): a known language code or "auto", else French as before.
    const language = edgeLanguageCode(inForm.get("language"), { allowAuto: true });
    const model = (inForm.get("model") as string) || "whisper-1";
    const prompt = (inForm.get("prompt") as string) || "";
    const temperatureRaw = (inForm.get("temperature") as string) || "";
    const temperature = temperatureRaw ? Number.parseFloat(temperatureRaw) : NaN;
    if (!(file instanceof File)) {
      return new Response(JSON.stringify({ error: "Missing 'file' field" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const outForm = new FormData();
    const filename = (file as File).name || "audio.webm";
    outForm.append("file", file, filename);
    outForm.append("model", model);
    if (language && language !== "auto") outForm.append("language", language);
    outForm.append("response_format", "json");
    if (prompt.trim()) outForm.append("prompt", prompt.trim());
    if (Number.isFinite(temperature)) outForm.append("temperature", String(Math.max(0, Math.min(1, temperature))));



    const startedAt = Date.now();
    const res = await fetch("https://api.openai.com/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}` },
      body: outForm,
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error(`[proxy-stt-whisper] ${res.status}: ${errText.slice(0, 500)}`);
      return new Response(JSON.stringify({ error: `Whisper error: ${res.status}` }), {
        status: res.status,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data = await res.json();
    return new Response(
      JSON.stringify({
        text: data.text || "",
        model,
        language,
        upstream_ms: Date.now() - startedAt,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("[proxy-stt-whisper]", message);
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
}, { genericErrors: true, maxBodyBytes: 26 * 1024 * 1024 }));
