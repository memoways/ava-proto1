import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { besideQuota } from "../../supabase/functions/_shared/quotaOverlap";
import { createTtlCache, deadlineSignal, RAG_EMBEDDING_DEADLINE_MS, RAG_RERANK_DEADLINE_MS } from "../../supabase/functions/_shared/ragServerTiming";

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

const refusal = () => new Response(JSON.stringify({ error: "Rate limit exceeded" }), { status: 429 });

describe("besideQuota — lot 3 latence (A3/A4)", () => {
  it("lance l'appel au fournisseur sans attendre le quota, puis le rend après son accord", async () => {
    const quota = deferred<Response | null>();
    const start = vi.fn(async () => "réponse");
    const outcome = besideQuota(quota.promise, start);
    await Promise.resolve();
    expect(start).toHaveBeenCalledTimes(1);
    quota.resolve(null);
    await expect(outcome).resolves.toEqual({ value: "réponse" });
  });

  it("refus pendant un appel en cours : appel annulé, 429 rendu, rien livré", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const quota = deferred<Response | null>();
    let providerSignal: AbortSignal | undefined;
    const delivered: string[] = [];
    const outcome = besideQuota(quota.promise, (signal) => {
      providerSignal = signal;
      return new Promise<string>((resolve, reject) => {
        signal.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
        setTimeout(() => resolve("premiers mots"), 50);
      });
    }, { label: "proxy-llm" });
    quota.resolve(refusal());
    const result = await outcome;
    expect(result.denied?.status).toBe(429);
    expect(result.value).toBeUndefined();
    if (result.value) delivered.push(result.value);
    expect(providerSignal?.aborted).toBe(true);
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(delivered).toEqual([]);
  });

  it("refus après l'arrivée des en-têtes : le flux du fournisseur est abandonné, jamais rendu", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const quota = deferred<Response | null>();
    const cancel = vi.fn();
    const upstream = new Response(new ReadableStream({ cancel }));
    const outcome = besideQuota(quota.promise, async () => upstream);
    await new Promise((resolve) => setTimeout(resolve, 0));
    quota.resolve(refusal());
    const result = await outcome;
    expect(result.denied?.status).toBe(429);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(cancel).toHaveBeenCalled();
  });

  it("contrôle de quota en erreur : appel annulé et erreur relancée", async () => {
    let providerSignal: AbortSignal | undefined;
    const outcome = besideQuota(Promise.reject(new Error("rpc down")), async (signal) => { providerSignal = signal; return "x"; });
    await expect(outcome).rejects.toThrow("rpc down");
    expect(providerSignal?.aborted).toBe(true);
  });

  it("le départ du navigateur annule aussi l'appel au fournisseur", async () => {
    const parent = new AbortController();
    let providerSignal: AbortSignal | undefined;
    const outcome = besideQuota(Promise.resolve(null), async (signal) => { providerSignal = signal; return "x"; }, { parentSignal: parent.signal });
    await outcome;
    parent.abort();
    expect(providerSignal?.aborted).toBe(true);
  });
});

describe("ragServerTiming — profil gardé et délais maximaux", () => {
  it("garde le profil pendant sa durée, puis le relit", async () => {
    let now = 0;
    const cache = createTtlCache<string>(1_000, () => now);
    const load = vi.fn(async () => ({ value: `profil-${now}`, cacheable: true }));
    expect(await cache.get(load)).toBe("profil-0");
    now = 999;
    expect(await cache.get(load)).toBe("profil-0");
    now = 1_000;
    expect(await cache.get(load)).toBe("profil-1000");
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("ne garde jamais une lecture en échec", async () => {
    const cache = createTtlCache<string>(1_000, () => 0);
    const load = vi.fn(async () => ({ value: "erreur", cacheable: false }));
    await cache.get(load);
    await cache.get(load);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("le délai coupe l'appel à l'échéance, pas avant", async () => {
    vi.useFakeTimers();
    try {
      const deadline = deadlineSignal(null, 100);
      vi.advanceTimersByTime(99);
      expect(deadline.signal.aborted).toBe(false);
      vi.advanceTimersByTime(1);
      expect(deadline.signal.aborted).toBe(true);
    } finally { vi.useRealTimers(); }
  });

  it("les délais restent sous le budget le plus long d'un appelant (5 s)", () => {
    expect(RAG_EMBEDDING_DEADLINE_MS).toBeLessThan(RAG_RERANK_DEADLINE_MS);
    expect(RAG_RERANK_DEADLINE_MS).toBeLessThan(5_000);
  });
});

describe("fonctions serveur — le quota n'est plus attendu avant le fournisseur", () => {
  const read = (path: string) => readFileSync(`supabase/functions/${path}`, "utf8");

  it.each(["proxy-llm/index.ts", "proxy-tts/index.ts", "query-rag/index.ts"])("%s : fournisseur lancé à côté du quota, refus prioritaire", (path) => {
    const source = read(path);
    expect(source).toMatch(/besideQuota\(quota,/);
    expect(source).not.toMatch(/const denied = await (spans\.run\("control_quota"|enforceGameRequest)/);
    expect(source).toMatch(/if \(\w+\.denied\) return \w+\.denied;/);
    expect(source).toMatch(/const denied = await quota\.catch\(\(\) => null\);\s*if \(denied\) return denied;/);
  });

  it("proxy-llm : la recherche de coût et le mode diagnostic attendent le quota d'abord", () => {
    const source = read("proxy-llm/index.ts");
    expect(source).toMatch(/get_generation_cost" && body\.generation_id\) \{\s*const denied = await quota;\s*if \(denied\) return denied;/);
    expect(source).toMatch(/diagnostic_trace === true\) \{\s*const denied = await quota;\s*if \(denied\) return denied;/);
  });
});
