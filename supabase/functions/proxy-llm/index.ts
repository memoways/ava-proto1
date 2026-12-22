import { createMonotonicSpans } from "../_shared/monotonicSpans.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { enforceGameRequest } from "../_shared/gameRequestGuard.ts";
import { requireAdmin } from "../_shared/adminAuth.ts";
import { besideQuota } from "../_shared/quotaOverlap.ts";
import { buildOpenRouterPayload } from "./payload.ts";
import { PROXY_LLM_MAX_MESSAGE_CHARS, PROXY_LLM_MAX_MESSAGES } from "../_shared/proxyLlmLimits.ts";
import { keepErrorDetail, withHttpSurface } from "../_shared/httpSurface.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const OPENROUTER_GENERATION_URL = "https://openrouter.ai/api/v1/generation";

interface Message {
  role: "system" | "user" | "assistant";
  content: string;
}

interface LLMRequest {
  messages?: Message[];
  model?: string;
  temperature?: number;
  max_tokens?: number;
  top_p?: number;
  stream?: boolean;
  timeout_ms?: number;
  /** Explicit reasoning toggle from client. undefined => disabled by default for reasoning models. */
  reasoning?: boolean;
  /** Opt-in: reasoning off even for models that think by default (see payload.ts). */
  disable_reasoning?: boolean;
  /** Admin diagnostic mode: return request metadata, never credentials/headers. */
  diagnostic_trace?: boolean;
  // Special action for cost lookup
  _action?: string;
  generation_id?: string;
}

function getLookupErrorType(status: number) {
  if (status === 404) return "not_found";
  if (status === 408) return "timeout";
  if (status >= 500) return "server_error";
  return "http_error";
}

function clampTimeoutMs(value: unknown, fallback: number): number {
  const parsed = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(1000, Math.min(25000, Math.round(parsed)));
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const abort = () => controller.abort(init.signal?.reason);
  if (init.signal?.aborted) abort();
  else init.signal?.addEventListener("abort", abort, { once: true });
  let timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  const clean = () => { clearTimeout(timeoutId); init.signal?.removeEventListener("abort", abort); };
  try {
    const response = await fetch(url, { ...init, signal: controller.signal });
    if (!response.body) { clean(); return response; }
    const reader = response.body.getReader();
    const body = new ReadableStream<Uint8Array>({
      async pull(target) {
        try {
          const { done, value } = await reader.read();
          if (done) { clean(); reader.releaseLock(); target.close(); }
          else {
            clearTimeout(timeoutId);
            timeoutId = setTimeout(() => controller.abort(), timeoutMs);
            target.enqueue(value);
          }
        } catch (error) { clean(); target.error(error); }
      },
      async cancel(reason) { controller.abort(reason); clean(); await reader.cancel(reason).catch(() => {}); },
    });
    return new Response(body, { status: response.status, statusText: response.statusText, headers: response.headers });
  } catch (error) { clean(); throw error; }
}

serve(withHttpSurface("proxy-llm", async (req) => {
  const proxyStartedAt = performance.now();
  const spans = createMonotonicSpans();
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }
  // Lot 3 (A3): the quota check starts now and the chat completion below starts
  // beside it. Every other path waits for the quota first, exactly as before.
  const quota = spans.run("control_quota", () => enforceGameRequest(req, "proxy-llm", corsHeaders), (response) => response !== null);
  quota.catch(() => undefined);
  // A refusal always wins over any other answer (400, 500, ...), as before.
  const afterQuota = async (response: Response) => (await quota) ?? response;

  try {
    const OPENROUTER_API_KEY = Deno.env.get('OPENROUTER_API_KEY');
    if (!OPENROUTER_API_KEY) {
      throw new Error('OPENROUTER_API_KEY is not configured');
    }

    const body: LLMRequest = await req.json();

    if (body.diagnostic_trace === true) {
      const denied = await quota;
      if (denied) return denied;
      const adminAuth = await requireAdmin(req, corsHeaders);
      if (!adminAuth.ok) return adminAuth.response!;
    }

    // ===== GENERATION COST LOOKUP =====
    if (body._action === "get_generation_cost" && body.generation_id) {
      const denied = await quota;
      if (denied) return denied;
      console.log(`[proxy-llm] Looking up generation cost for: ${body.generation_id}`);
      const genRes = await fetch(`${OPENROUTER_GENERATION_URL}?id=${body.generation_id}`, {
        headers: {
          'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
        },
      });

      if (!genRes.ok) {
        const errText = await genRes.text();
        console.error(`[proxy-llm] OpenRouter generation lookup error [${genRes.status}]:`, errText);
        return new Response(
          JSON.stringify({
            available: false,
            retryable: genRes.status === 404 || genRes.status === 408 || genRes.status >= 500,
            error: `Generation lookup failed: ${genRes.status}`,
            error_type: getLookupErrorType(genRes.status),
            status_code: genRes.status,
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const genData = await genRes.json();
      console.log(`[proxy-llm] Generation data:`, JSON.stringify(genData));
      const data = genData.data || genData;
      return new Response(
        JSON.stringify({
          available: true,
          cost_usd: data.total_cost ?? data.usage ?? 0,
          prompt_tokens: data.tokens_prompt ?? data.native_tokens_prompt ?? 0,
          completion_tokens: data.tokens_completion ?? data.native_tokens_completion ?? 0,
          total_tokens: (data.tokens_prompt ?? 0) + (data.tokens_completion ?? 0),
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // ===== STANDARD CHAT COMPLETION =====
    const { model, max_tokens, stream, upstreamBody } = buildOpenRouterPayload(body);
    // Messages are already held by the authenticated diagnostic client. Returning
    // them again in both payloads multiplies response and trace size for no gain.
    const { messages: _upstreamMessages, ...upstreamTracePayload } = upstreamBody;
    const timeoutMs = clampTimeoutMs(body.timeout_ms, stream ? 18000 : 15000);

    // Guardrails against turning this endpoint into an open LLM proxy.
    // Allowed model provider prefixes actually used by the AVA game.
    const ALLOWED_MODEL_PREFIXES = [
      'google/', 'qwen/', 'anthropic/', 'openai/', 'meta-llama/',
      'x-ai/', 'mistralai/', 'deepseek/',
      // Model comparison of the characters' speech (bench only, December 2026).
      'meta/',
    ];
    if (typeof model !== 'string' || !ALLOWED_MODEL_PREFIXES.some((p) => model.startsWith(p))) {
      return afterQuota(new Response(
        JSON.stringify({ error: `Model not allowed: ${model}` }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      ));
    }
    if (!Array.isArray(body.messages) || body.messages.length === 0) {
      return afterQuota(new Response(
        JSON.stringify({ error: 'messages must be a non-empty array' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      ));
    }
    if (body.messages.length > PROXY_LLM_MAX_MESSAGES) {
      return afterQuota(new Response(
        JSON.stringify({ error: 'messages array too large' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      ));
    }
    const totalChars = body.messages.reduce((s, m) => s + (typeof m?.content === 'string' ? m.content.length : 0), 0);
    if (totalChars > PROXY_LLM_MAX_MESSAGE_CHARS) {
      return afterQuota(new Response(
        JSON.stringify({ error: 'messages payload too large' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      ));
    }
    if (typeof max_tokens !== 'number' || max_tokens > 4000 || max_tokens < 1) {
      return afterQuota(new Response(
        JSON.stringify({ error: 'max_tokens out of range (1-4000)' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      ));
    }

    const upstreamStartedAt = performance.now();
    const upstream = await besideQuota(quota, (signal) => spans.run("upstream_headers", () => fetchWithTimeout(OPENROUTER_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://ava-prototype.lovable.app',
        'X-Title': 'AVA Prototype 1',
      },
      body: JSON.stringify(upstreamBody),
      signal,
    }, timeoutMs)).catch((error) => {
      if (error instanceof DOMException && error.name === "AbortError") {
        return new Response(

          JSON.stringify({ error: `OpenRouter timeout after ${timeoutMs}ms` }),
          { status: 504, headers: { 'Content-Type': 'application/json' } },
        );
      }
      throw error;
    }), { parentSignal: req.signal, label: "proxy-llm" });
    if (upstream.denied) return upstream.denied;
    const response = upstream.value;
    const upstreamLatencyMs = Math.round(performance.now() - upstreamStartedAt);

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`OpenRouter error [${response.status}]:`, errorText);
      const diagnostic = body.diagnostic_trace === true ? {
        clientPayload: {
          stream,
          model: body.model,
          temperature: body.temperature,
          max_tokens: body.max_tokens,
          top_p: body.top_p,
          timeout_ms: body.timeout_ms,
          reasoning: body.reasoning === true,
          disable_reasoning: body.disable_reasoning === true,
        },
        upstreamPayload: upstreamTracePayload,
        requestedModel: model,
        returnedModel: model,
        provider: null,
        generationId: null,
        usage: null,
        upstreamLatencyMs,
        proxyLatencyMs: Math.round(performance.now() - proxyStartedAt),
      } : undefined;
      const failed = new Response(
        JSON.stringify({ error: `OpenRouter error: ${response.status}`, details: errorText, _ava_trace: diagnostic, _ava_observability: spans.snapshot() }),
        {
          status: response.status,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
      // diagnostic_trace was checked against requireAdmin above.
      return body.diagnostic_trace === true ? keepErrorDetail(failed) : failed;
    }

    // For streaming, return the response body directly
    if (stream) {
      const reader = response.body?.getReader();
      if (!reader) throw new Error("Upstream streaming body missing");
      const body = new ReadableStream<Uint8Array>({
        start(target) {
          target.enqueue(new TextEncoder().encode(`data: ${JSON.stringify({ _ava_observability: spans.snapshot() })}\n\n`));
        },
        async pull(target) {
          try { const { done, value } = await reader.read(); if (done) target.close(); else target.enqueue(value); }
          catch (error) { target.error(error); }
        },
        async cancel(reason) { await reader.cancel(reason).catch(() => {}); },
      });
      return new Response(body, {
        headers: { ...corsHeaders, 'Content-Type': 'text/event-stream' },
      });
    }

    // For non-streaming, return JSON
    const data = await spans.run("upstream_body", () => response.json());
    data._ava_observability = spans.snapshot();
    if (body.diagnostic_trace === true) {
      data._ava_trace = {
        clientPayload: {
          stream,
          model: body.model,
          temperature: body.temperature,
          max_tokens: body.max_tokens,
          top_p: body.top_p,
          timeout_ms: body.timeout_ms,
          reasoning: body.reasoning === true,
          disable_reasoning: body.disable_reasoning === true,
        },
        upstreamPayload: upstreamTracePayload,
        requestedModel: model,
        returnedModel: typeof data.model === "string" && data.model ? data.model : model,
        provider: typeof data.provider === "string" ? data.provider : null,
        generationId: typeof data.id === "string" ? data.id : null,
        usage: data.usage || null,
        upstreamLatencyMs,
        proxyLatencyMs: Math.round(performance.now() - proxyStartedAt),
      };
    }
    return new Response(JSON.stringify(data), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error: unknown) {
    const denied = await quota.catch(() => null);
    if (denied) return denied;
    console.error('Error in proxy-llm:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
}, { genericErrors: true, maxBodyBytes: 1024 * 1024 }));
