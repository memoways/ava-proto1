/**
 * Audit lot A3c (I10/I11): what every browser-facing Edge Function answers with,
 * in one place. Pure web APIs, tested with vitest.
 *
 * - CORS: only the known public, preview and local origins get Allow-Origin.
 * - Headers: nosniff, no referrer, no store.
 * - Request body: bounded when `maxBodyBytes` is set.
 * - Errors (`genericErrors`): provider and internal text stays in the log; the
 *   browser gets a short code and a request id.
 */
import { isAllowedOrigin } from "./publicOrigins.ts";

export interface HttpSurfaceOptions {
  maxBodyBytes?: number;
  genericErrors?: boolean;
}

const DEFAULT_ALLOW_HEADERS = "authorization, x-client-info, apikey, content-type";
/** Set by a handler on an answer meant for a verified admin: the detail is kept. */
const KEEP_DETAIL_HEADER = "x-ava-admin-detail";
const MACHINE_CODE = /^[a-z0-9_]{1,60}$/i;
const LEAKY_FIELDS = ["detail", "raw", "skipped_props"];

export function keepErrorDetail(response: Response): Response {
  const headers = new Headers(response.headers);
  headers.set(KEEP_DETAIL_HEADER, "1");
  return new Response(response.body, { status: response.status, headers });
}

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

/** Keeps the provider's machine codes (the app chooses its fallback on them), never its prose. */
export function providerCodes(details: unknown): { detail: Record<string, string> } | null {
  let value = details;
  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch {
      return null;
    }
  }
  if (!value || typeof value !== "object") return null;
  const outer = value as Record<string, unknown>;
  const inner = outer.detail && typeof outer.detail === "object" ? outer.detail as Record<string, unknown> : outer;
  const codes: Record<string, string> = {};
  for (const key of ["type", "code", "status"]) {
    const code = inner[key];
    if (typeof code === "string" && MACHINE_CODE.test(code)) codes[key] = code;
  }
  return Object.keys(codes).length ? { detail: codes } : null;
}

async function genericError(name: string, response: Response): Promise<Response> {
  const requestId = crypto.randomUUID().slice(0, 8);
  const text = await response.text().catch(() => "");
  let body: Record<string, unknown> | null = null;
  try {
    const parsed = JSON.parse(text);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) body = parsed;
  } catch { /* not JSON */ }

  const headers = new Headers(response.headers);
  headers.set("Content-Type", "application/json");
  headers.delete("Content-Length");
  const safe: Record<string, unknown> = body ? { ...body } : { error: "internal_error" };
  let changed = !body;
  for (const field of LEAKY_FIELDS) {
    if (field in safe) {
      delete safe[field];
      changed = true;
    }
  }
  if ("details" in safe) {
    const codes = providerCodes(safe.details);
    if (codes) safe.details = codes;
    else delete safe.details;
    changed = true;
  }
  if (response.status >= 500 && !(typeof safe.error === "string" && MACHINE_CODE.test(safe.error))) {
    safe.error = "internal_error";
    changed = true;
  }
  if (!changed) return new Response(text, { status: response.status, headers });
  safe.request_id = requestId;
  console.error(`[${name}] ${response.status} request_id=${requestId} ${text.slice(0, 600)}`);
  return new Response(JSON.stringify(safe), { status: response.status, headers });
}

/** Returns null when the body is over the limit. */
async function boundedRequest(req: Request, limit: number): Promise<Request | null> {
  if (!req.body) return req;
  const declared = req.headers.get("content-length");
  if (declared !== null) return Number(declared) <= limit ? req : null;
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new Request(req.url, { method: req.method, headers: req.headers, body: bytes, signal: req.signal });
}

export function applySurface(req: Request, response: Response): Response {
  const headers = new Headers(response.headers);
  const origin = req.headers.get("origin") ?? "";
  if (isAllowedOrigin(origin)) headers.set("Access-Control-Allow-Origin", origin);
  else headers.delete("Access-Control-Allow-Origin");
  if (!headers.has("Access-Control-Allow-Headers")) headers.set("Access-Control-Allow-Headers", DEFAULT_ALLOW_HEADERS);
  if (!/(^|,)\s*origin\s*(,|$)/i.test(headers.get("Vary") ?? "")) headers.append("Vary", "Origin");
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "no-referrer");
  if (!headers.has("Cache-Control")) headers.set("Cache-Control", "no-store");
  headers.delete(KEEP_DETAIL_HEADER);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export function withHttpSurface(
  name: string,
  handler: (req: Request) => Response | Promise<Response>,
  options: HttpSurfaceOptions = {},
): (req: Request) => Promise<Response> {
  return async (req) => {
    let response: Response;
    try {
      const bounded = options.maxBodyBytes === undefined ? req : await boundedRequest(req, options.maxBodyBytes);
      response = bounded ? await handler(bounded) : jsonResponse({ error: "payload_too_large" }, 413);
    } catch (error) {
      console.error(`[${name}] unhandled error:`, error);
      response = jsonResponse({ error: "internal_error" }, 500);
    }
    if (options.genericErrors && response.status >= 400 && !response.headers.has(KEEP_DETAIL_HEADER)) {
      response = await genericError(name, response);
    }
    return applySurface(req, response);
  };
}
