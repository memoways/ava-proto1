import { describe, expect, it } from "vitest";
import { buildOpenRouterPayload } from "../../supabase/functions/proxy-llm/payload";

describe("proxy-llm — payload OpenRouter exact", () => {
  it("applique toutes les valeurs par défaut avant l'envoi", () => {
    const messages = [{ role: "user" as const, content: "Bonjour" }];
    const result = buildOpenRouterPayload({ messages });

    expect(result.upstreamBody).toEqual({
      model: "qwen/qwen-2.5-72b-instruct",
      messages,
      temperature: 0.8,
      max_tokens: 500,
      top_p: 0.95,
      stream: true,
      usage: { include: true },
    });
  });

  it("omet les paramètres de sampling non supportés par GPT-5 mini", () => {
    const result = buildOpenRouterPayload({
      messages: [{ role: "system", content: "Exact" }],
      model: "openai/gpt-5-mini",
      temperature: 0.2,
      max_tokens: 321,
      top_p: 0.75,
      stream: false,
      reasoning: true,
    });

    expect(result.upstreamBody).toMatchObject({
      model: "openai/gpt-5-mini",
      max_tokens: 321,
      stream: false,
      reasoning: { enabled: true, exclude: false },
    });
    expect(result.upstreamBody).not.toHaveProperty("temperature");
    expect(result.upstreamBody).not.toHaveProperty("top_p");
  });

  it("conserve temperature et top_p pour un modèle compatible", () => {
    const result = buildOpenRouterPayload({
      messages: [{ role: "user", content: "Bonjour" }],
      model: "google/gemini-2.5-flash",
      temperature: 0.4,
      top_p: 0.7,
    });
    expect(result.upstreamBody).toMatchObject({ temperature: 0.4, top_p: 0.7 });
  });

  it("force l'effort minimal pour un modèle OpenAI reasoning non activé", () => {
    const result = buildOpenRouterPayload({
      messages: [{ role: "user", content: "Test" }],
      model: "openai/o3-mini",
      reasoning: false,
    });

    expect(result.upstreamBody.reasoning).toEqual({ effort: "minimal", exclude: true });
  });

  it("laisse Gemini 2.5 Flash inchangé sans demande explicite (GM et autres appelants)", () => {
    const result = buildOpenRouterPayload({
      messages: [{ role: "user", content: "Test" }],
      model: "google/gemini-2.5-flash",
      reasoning: false,
    });
    expect(result.upstreamBody).not.toHaveProperty("reasoning");
  });

  it("coupe la réflexion de Gemini 2.5 Flash sur demande explicite (sélection en superposition)", () => {
    const flash = buildOpenRouterPayload({
      messages: [{ role: "user", content: "Test" }],
      model: "google/gemini-2.5-flash",
      reasoning: false,
      disable_reasoning: true,
    });
    expect(flash.upstreamBody.reasoning).toEqual({ enabled: false, exclude: true });
    const lite = buildOpenRouterPayload({ model: "google/gemini-2.5-flash-lite", disable_reasoning: true });
    expect(lite.upstreamBody.reasoning).toEqual({ enabled: false, exclude: true });
  });

  it("ne touche ni Gemini Pro ni une réflexion demandée", () => {
    expect(buildOpenRouterPayload({ model: "google/gemini-2.5-pro", disable_reasoning: true }).upstreamBody)
      .not.toHaveProperty("reasoning");
    expect(buildOpenRouterPayload({ model: "google/gemini-2.5-flash", reasoning: true, disable_reasoning: true }).upstreamBody.reasoning)
      .toEqual({ enabled: true, exclude: false });
    expect(buildOpenRouterPayload({ model: "openai/o3-mini", disable_reasoning: true }).upstreamBody.reasoning)
      .toEqual({ effort: "minimal", exclude: true });
  });
});

describe("préférence de fournisseur OpenRouter (banc de latence, lot 2)", () => {
  it("n'ajoute rien sans demande : les appelants d'Ava gardent le même payload", () => {
    expect(buildOpenRouterPayload({ model: "openai/gpt-5.6-luna" }).upstreamBody).not.toHaveProperty("provider");
    expect(buildOpenRouterPayload({ model: "openai/gpt-5.6-luna", provider: "latency" }).upstreamBody).not.toHaveProperty("provider");
    expect(buildOpenRouterPayload({ model: "openai/gpt-5.6-luna", provider: { sort: "fastest", only: [42] } }).upstreamBody).not.toHaveProperty("provider");
  });

  it("transmet seulement les champs connus et bornés", () => {
    const result = buildOpenRouterPayload({
      model: "openai/gpt-oss-120b",
      provider: { sort: "latency", only: ["cerebras", "bad slug!", 3], order: ["groq"], allow_fallbacks: false, data_collection: "allow" },
    });
    expect(result.upstreamBody.provider).toEqual({ sort: "latency", only: ["cerebras"], order: ["groq"], allow_fallbacks: false });
  });
});

describe("effort de raisonnement facultatif (banc de latence, lot 2)", () => {
  it("abaisse la réflexion de gpt-oss sur demande, et ignore une valeur inconnue ou une réflexion demandée", () => {
    expect(buildOpenRouterPayload({ model: "openai/gpt-oss-120b" }).upstreamBody).not.toHaveProperty("reasoning");
    expect(buildOpenRouterPayload({ model: "openai/gpt-oss-120b", reasoning_effort: "low" }).upstreamBody.reasoning)
      .toEqual({ effort: "low", exclude: true });
    expect(buildOpenRouterPayload({ model: "openai/gpt-oss-120b", reasoning_effort: "max" }).upstreamBody).not.toHaveProperty("reasoning");
    expect(buildOpenRouterPayload({ model: "openai/gpt-oss-120b", reasoning: true, reasoning_effort: "low" }).upstreamBody.reasoning)
      .toEqual({ enabled: true, exclude: false });
  });
});

describe("sortie structurée facultative (note du questionnaire, v2 lot 2)", () => {
  it("transmet un json_schema borné et rien d'autre", () => {
    const format = { type: "json_schema", json_schema: { name: "questionnaire_score", strict: true, schema: { type: "object", properties: {} } } };
    expect(buildOpenRouterPayload({ model: "google/gemini-2.5-flash-lite", response_format: format }).upstreamBody.response_format).toEqual(format);
    expect(buildOpenRouterPayload({ model: "google/gemini-2.5-flash-lite" }).upstreamBody).not.toHaveProperty("response_format");
    for (const bad of [{ type: "json_object" }, { type: "json_schema", json_schema: { name: "bad name!", schema: { type: "object" } } },
      { type: "json_schema", json_schema: { name: "x", schema: { type: "array" } } },
      { type: "json_schema", json_schema: { name: "x", schema: { type: "object", big: "a".repeat(5000) } } }, "json"]) {
      expect(buildOpenRouterPayload({ model: "google/gemini-2.5-flash-lite", response_format: bad }).upstreamBody).not.toHaveProperty("response_format");
    }
  });
});

describe("pénalités de répétition facultatives (comparatif des modèles, lot 1)", () => {
  const messages = [{ role: "user" as const, content: "Bonjour" }];

  it("laisse le payload des appels d'Ava identique, champ par champ", () => {
    // Body of `streamLLM` for a character reply, then the exact upstream body before this lot.
    expect(buildOpenRouterPayload({
      messages, stream: true, model: "openai/gpt-5.6-luna", max_tokens: 360, reasoning: false, provider: { sort: "latency" },
    }).upstreamBody).toEqual({
      model: "openai/gpt-5.6-luna", messages, max_tokens: 360, stream: true, usage: { include: true },
      reasoning: { effort: "none", exclude: true }, provider: { sort: "latency" },
    });
    expect(buildOpenRouterPayload({ messages, stream: false, model: "google/gemini-3.5-flash-lite", temperature: 0.3, top_p: 0.9, max_tokens: 200 }).upstreamBody).toEqual({
      model: "google/gemini-3.5-flash-lite", messages, max_tokens: 200, stream: false, usage: { include: true }, temperature: 0.3, top_p: 0.9,
    });
  });

  it("transmet les pénalités demandées, bornées à [-2, 2]", () => {
    expect(buildOpenRouterPayload({ model: "mistralai/mistral-large-4-0", frequency_penalty: 0.4, presence_penalty: 0 }).upstreamBody)
      .toMatchObject({ frequency_penalty: 0.4, presence_penalty: 0 });
    expect(buildOpenRouterPayload({ model: "mistralai/mistral-large-4-0", frequency_penalty: 9, presence_penalty: -9 }).upstreamBody)
      .toMatchObject({ frequency_penalty: 2, presence_penalty: -2 });
  });

  it("écarte une valeur invalide et un modèle sans réglage d'échantillonnage", () => {
    const invalid = buildOpenRouterPayload({ model: "mistralai/mistral-large-4-0", frequency_penalty: "0.4", presence_penalty: Number.NaN }).upstreamBody;
    const luna = buildOpenRouterPayload({ model: "openai/gpt-5.6-luna", frequency_penalty: 0.4, presence_penalty: 0.4 }).upstreamBody;
    for (const body of [invalid, luna]) {
      expect(body).not.toHaveProperty("frequency_penalty");
      expect(body).not.toHaveProperty("presence_penalty");
    }
  });

  it("retire température et top_p de Mistral 5 (refusés en 400), pas les pénalités", () => {
    for (const model of ["mistralai/mistral-5-flash", "mistralai/mistral-5-nano"]) {
      const { upstreamBody } = buildOpenRouterPayload({ model, temperature: 1.2, top_p: 0.8, frequency_penalty: 0.5 });
      expect(upstreamBody).not.toHaveProperty("temperature");
      expect(upstreamBody).not.toHaveProperty("top_p");
      expect(upstreamBody).toMatchObject({ frequency_penalty: 0.5 });
    }
    expect(buildOpenRouterPayload({ model: "mistralai/mistral-large-4-0", temperature: 1.2 }).upstreamBody).toMatchObject({ temperature: 1.2 });
  });
});
