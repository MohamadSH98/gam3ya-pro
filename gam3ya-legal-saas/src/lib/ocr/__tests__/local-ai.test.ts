import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { extractCompanyWithLocalAI } from "../local-ai";

function geminiResponse(status = 200): Response {
  return new Response(
    JSON.stringify({
      candidates: [{ content: { parts: [{ text: "{}" }] } }],
    }),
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
      "https://generativelanguage.googleapis.com/v1beta/models/hydrogen-live:generateContent",
      "https://generativelanguage.googleapis.com/v1beta/models/argon-live:generateContent",
      "https://generativelanguage.googleapis.com/v1beta/models/flash-lite-live:generateContent",
      "https://generativelanguage.googleapis.com/v1beta/models/carbon-live:generateContent",
    ]);
  });

  it("returns the Arabic busy message after retries and fallback models are exhausted", async () => {
    vi.stubEnv("GEMINI_MODEL", "primary-model");
    vi.useFakeTimers();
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
      "سيرفر القراءة الذكية مزدحم مؤقتاً، يرجى المحاولة مرة أخرى بعد ثوانٍ قليلة."
    );
    await vi.runAllTimersAsync();
    await expectedRejection;

    const modelUrls = vi
      .mocked(fetch)
      .mock.calls.map(([url]) => String(url))
      .filter((url) => url.endsWith(":generateContent"));
    expect(modelUrls).toHaveLength(10);
    expect(modelUrls.slice(0, 2)).toEqual([
      "https://generativelanguage.googleapis.com/v1beta/models/primary-model:generateContent",
      "https://generativelanguage.googleapis.com/v1beta/models/primary-model:generateContent",
    ]);
  });
});
