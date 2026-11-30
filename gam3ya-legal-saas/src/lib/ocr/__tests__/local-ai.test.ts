import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { extractCompanyWithLocalAI } from "../local-ai";

function geminiResponse(status = 200): Response {
  return new Response(
    JSON.stringify(status === 200 ? {
      candidates: [{ content: { parts: [{ text: "{}" }] } }],
    } : { error: { message: "RAW GEMINI ERROR DETAILS" } }),
    { status }
  );
}

function modelsResponse(names: string[]): Response {
  return new Response(
    JSON.stringify({
      models: names.map((name) => ({
        name: `models/${name}`,
        supportedGenerationMethods: ["generateContent"],
      })),
    }),
    { status: 200 }
  );
}

describe("Gemini OCR model selection and fallback", () => {
  beforeEach(() => {
    vi.stubEnv("AI_PROVIDER", "gemini");
    vi.stubEnv("GEMINI_API_KEY", "test-api-key");
    vi.stubEnv("GEMINI_MODEL", "");
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("uses the first eligible Hydrogen model when no model is configured", async () => {
    vi.mocked(fetch).mockImplementation(async (input) => {
      if (String(input).includes("/models?")) {
        return new Response(
          JSON.stringify({
            models: [
              { name: "models/hydrogen-image", supportedGenerationMethods: ["generateContent"] },
              { name: "models/hydrogen-not-generated", supportedGenerationMethods: ["embedContent"] },
              { name: "models/hydrogen-live", supportedGenerationMethods: ["generateContent"] },
            ],
          }),
          { status: 200 }
        );
      }
      return geminiResponse();
    });

    await extractCompanyWithLocalAI({ buffer: Buffer.from("document"), mimeType: "image/png" });

    expect(vi.mocked(fetch).mock.calls.map(([url]) => String(url))).toEqual([
      "https://generativelanguage.googleapis.com/v1beta/models?key=test-api-key",
      "https://generativelanguage.googleapis.com/v1beta/models/hydrogen-live:generateContent",
    ]);
  });

  it("requests JSON with sufficient output tokens and ignores thinking parts", async () => {
    vi.stubEnv("GEMINI_MODEL", "primary-model");
    vi.mocked(fetch).mockImplementation(async (_input, init) => {
      const request = JSON.parse(String(init?.body));
      expect(request.generationConfig).toEqual({
        temperature: 0.1,
        maxOutputTokens: 8192,
        responseMimeType: "application/json",
      });
      return new Response(
        JSON.stringify({
          candidates: [{
            content: {
              parts: [
                { thought: true, text: '{"name_ar":"incorrect"}' },
                { text: '```json\n{"name_ar":' },
                { text: '"الشركة"}\n```' },
              ],
            },
          }],
        }),
        { status: 200 }
      );
    });

    const result = await extractCompanyWithLocalAI({ buffer: Buffer.from("document"), mimeType: "image/png" });

    expect(result.data.name_ar).toBe("الشركة");
  });

  it.each([
    ["unparseable JSON", { content: { parts: [{ text: "not JSON" }] } }],
    ["empty JSON", { content: { parts: [{ text: "  " }] } }],
    ["MAX_TOKENS", { finishReason: "MAX_TOKENS", content: { parts: [{ text: '{"name_ar":"' }] } }],
  ])("tries a fallback model after %s", async (_failure, candidate) => {
    vi.stubEnv("GEMINI_MODEL", "primary-model");
    vi.mocked(fetch).mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/models?")) return modelsResponse(["flash-lite-live"]);
      if (url.endsWith("/primary-model:generateContent")) {
        return new Response(JSON.stringify({ candidates: [candidate] }), { status: 200 });
      }
      return geminiResponse();
    });

    await expect(
      extractCompanyWithLocalAI({ buffer: Buffer.from("document"), mimeType: "image/png" })
    ).resolves.toMatchObject({ data: { name_ar: "" }, modeUsed: "gemini-cloud" });

    expect(vi.mocked(fetch).mock.calls.map(([url]) => String(url)).filter((url) => url.endsWith(":generateContent"))).toEqual([
      "https://generativelanguage.googleapis.com/v1beta/models/primary-model:generateContent",
      "https://generativelanguage.googleapis.com/v1beta/models/flash-lite-live:generateContent",
    ]);
  });

  it("tries fallback models in priority order and stops when one succeeds", async () => {
    vi.stubEnv("GEMINI_MODEL", "models/primary-model");
    vi.mocked(fetch).mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/models?")) {
        return modelsResponse([
          "hydrogen-image",
          "hydrogen-live",
          "argon-live",
          "flash-lite-live",
          "carbon-live",
          "flash-live",
          "pro-live",
        ]);
      }
      if (url.endsWith("/primary-model:generateContent")) return geminiResponse(404);
      if (url.endsWith("/carbon-live:generateContent")) return geminiResponse();
      return geminiResponse(404);
    });

    await extractCompanyWithLocalAI({ buffer: Buffer.from("document"), mimeType: "image/png" });

    const modelUrls = vi
      .mocked(fetch)
      .mock.calls.map(([url]) => String(url))
      .filter((url) => url.endsWith(":generateContent"));
    expect(modelUrls).toEqual([
      "https://generativelanguage.googleapis.com/v1beta/models/primary-model:generateContent",
      "https://generativelanguage.googleapis.com/v1beta/models/flash-lite-live:generateContent",
      "https://generativelanguage.googleapis.com/v1beta/models/hydrogen-live:generateContent",
      "https://generativelanguage.googleapis.com/v1beta/models/argon-live:generateContent",
      "https://generativelanguage.googleapis.com/v1beta/models/carbon-live:generateContent",
    ]);
  });

  it("returns the Arabic busy message after retries and fallback models are exhausted", async () => {
    vi.stubEnv("GEMINI_MODEL", "primary-model");
    vi.useFakeTimers();
    const setTimeoutSpy = vi.spyOn(globalThis, "setTimeout");
    vi.mocked(fetch).mockImplementation(async (input) => {
      if (String(input).includes("/models?")) {
        return modelsResponse(["hydrogen-live", "argon-live", "flash-lite-live", "carbon-live", "pro-live"]);
      }
      return geminiResponse(503);
    });

    const extraction = extractCompanyWithLocalAI({
      buffer: Buffer.from("document"),
      mimeType: "image/png",
    });
    const expectedRejection = expect(extraction).rejects.toThrow(
      "سيرفر القراءة الذكية مزدحم مؤقتاً، اضغط إعادة المحاولة بعد ثوانٍ قليلة أو أدخل البيانات يدوياً."
    );
    await vi.runAllTimersAsync();
    await expectedRejection;

    const calls = vi.mocked(fetch).mock.calls;
    const modelUrls = calls.map(([url]) => String(url))
      .filter((url) => url.endsWith(":generateContent"));
    expect(modelUrls).toHaveLength(7);
    expect(modelUrls.slice(0, 2)).toEqual([
      "https://generativelanguage.googleapis.com/v1beta/models/primary-model:generateContent",
      "https://generativelanguage.googleapis.com/v1beta/models/primary-model:generateContent",
    ]);
    expect(setTimeoutSpy).toHaveBeenCalledWith(expect.any(Function), 1000);
    await expect(extraction).rejects.not.toThrow("RAW GEMINI ERROR DETAILS");
  });

  it("tries no more than five untried fallback models", async () => {
    vi.stubEnv("GEMINI_MODEL", "primary-model");
    vi.mocked(fetch).mockImplementation(async (input) => {
      if (String(input).includes("/models?")) {
        return modelsResponse([
          "flash-lite-a",
          "hydrogen-a",
          "argon-a",
          "flash-a",
          "carbon-a",
          "pro-a",
          "unranked-model",
        ]);
      }
      return geminiResponse(404);
    });

    await expect(
      extractCompanyWithLocalAI({ buffer: Buffer.from("document"), mimeType: "image/png" })
    ).rejects.toThrow("HTTP 404");

    expect(vi.mocked(fetch).mock.calls.filter(([url]) => String(url).endsWith(":generateContent"))).toHaveLength(6);
  });
});
