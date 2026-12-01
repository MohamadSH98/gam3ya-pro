import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { extractCompanyWithLocalAI } from "../local-ai";

function geminiResponse(status = 200, payload?: unknown): Response {
  return new Response(
    JSON.stringify(payload ?? (status === 200
      ? { candidates: [{ content: { parts: [{ text: "{}" }] } }] }
      : { error: { message: "RAW GEMINI ERROR DETAILS" } })),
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
    vi.stubEnv("AI_PROVIDER", "ollama");
    vi.stubEnv("GEMINI_API_KEY", "test-api-key");
    vi.stubEnv("GEMINI_API_KEYS", "");
    vi.stubEnv("GEMINI_API_KEY_BACKUP", "");
    vi.stubEnv("GEMINI_MODEL", "");
    vi.stubEnv("OPENROUTER_API_KEY", "");
    vi.stubEnv("OPENROUTER_MODEL", "");
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("uses only eligible strong models, tiered and versioned by priority", async () => {
    vi.mocked(fetch).mockImplementation(async (input) => {
      if (String(input).includes("/models?")) {
        return modelsResponse([
          "gemini-2.5-flash-preview",
          "gemini-2.5-pro",
          "gemini-3-pro-preview",
          "hydrogen-3-live",
          "argon-2-live",
          "carbon-2-live",
          "flash-lite-live",
          "gemini-2.0-pro",
          "gemini-1.5-pro",
          "gemini-nano-pro",
          "gemini-8b-pro",
          "gemini-3-embedding-pro",
          "unranked-model",
        ]);
      }
      return geminiResponse();
    });

    const result = await extractCompanyWithLocalAI({ buffer: Buffer.from("document"), mimeType: "image/png" });

    expect(result.modelUsed).toBe("gemini-2.5-flash-preview");
    expect(vi.mocked(fetch).mock.calls.map(([url]) => String(url))).toEqual([
      "https://generativelanguage.googleapis.com/v1beta/models?key=test-api-key",
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview:generateContent",
    ]);
  });

  it("ignores a configured weak model and returns the actual strong model name", async () => {
    vi.stubEnv("GEMINI_MODEL", "models/gemini-2.5-flash-lite");
    vi.mocked(fetch).mockImplementation(async (input) => {
      if (String(input).includes("/models?")) return modelsResponse(["gemini-2.5-flash", "gemini-3-pro"]);
      return geminiResponse();
    });

    const result = await extractCompanyWithLocalAI({ buffer: Buffer.from("document"), mimeType: "image/png" });

    expect(result).toMatchObject({ modeUsed: "gemini-cloud", modelUsed: "gemini-2.5-flash" });
    expect(String(vi.mocked(fetch).mock.calls[1][0])).toContain("/gemini-2.5-flash:generateContent");
  });

  it("requests JSON, ignores thinking parts, and sends original PDF bytes unchanged", async () => {
    const pdfBytes = Buffer.from("%PDF-original-content");
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      if (String(input).includes("/models?")) return modelsResponse(["gemini-3-pro"]);
      const request = JSON.parse(String(init?.body));
      expect(request.generationConfig).toEqual({
        temperature: 0.1,
        maxOutputTokens: 8192,
        responseMimeType: "application/json",
      });
      expect(request.contents[0].parts[1]).toEqual({
        inline_data: { mime_type: "application/pdf", data: pdfBytes.toString("base64") },
      });
      expect(request.system_instruction.parts[0].text).toContain("تأشيرات التعديل");
      expect(request.system_instruction.parts[0].text).toContain("٠١٢٣٤٥٦٧٨٩");
      return geminiResponse(200, {
        candidates: [{
          content: {
            parts: [
              { thought: true, text: '{"name_ar":"incorrect"}' },
              { text: '```json\n{"name_ar":' },
              { text: '"الشركة"}\n```' },
            ],
          },
        }],
      });
    });

    const result = await extractCompanyWithLocalAI({ buffer: pdfBytes, mimeType: "application/pdf" });

    expect(result.data.name_ar).toBe("الشركة");
    expect(result.modelUsed).toBe("gemini-3-pro");
  });

  it("tries the next strong model after malformed output", async () => {
    vi.mocked(fetch).mockImplementation(async (input) => {
      if (String(input).includes("/models?")) return modelsResponse(["gemini-3-pro", "gemini-2.5-pro"]);
      if (String(input).endsWith("/gemini-3-pro:generateContent")) {
        return geminiResponse(200, { candidates: [{ content: { parts: [{ text: "not JSON" }] } }] });
      }
      return geminiResponse();
    });

    const result = await extractCompanyWithLocalAI({ buffer: Buffer.from("document"), mimeType: "image/png" });

    expect(result.modelUsed).toBe("gemini-2.5-pro");
  });

  it("retries each 503 model once after 800ms, then returns the Arabic busy message", async () => {
    vi.useFakeTimers();
    const setTimeoutSpy = vi.spyOn(globalThis, "setTimeout");
    vi.mocked(fetch).mockImplementation(async (input) => {
      if (String(input).includes("/models?")) {
        return modelsResponse([
          "gemini-3-pro",
          "carbon-2-live",
          "hydrogen-3-live",
          "argon-2-live",
          "gemini-2.5-flash",
        ]);
      }
      return geminiResponse(503);
    });

    const extraction = extractCompanyWithLocalAI({ buffer: Buffer.from("document"), mimeType: "image/png" });
    const expectedRejection = expect(extraction).rejects.toThrow(
      "سيرفر القراءة الذكية مزدحم مؤقتاً، اضغط إعادة المحاولة بعد ثوانٍ قليلة أو أدخل البيانات يدوياً."
    );
    await vi.runAllTimersAsync();
    await expectedRejection;

    const modelUrls = vi.mocked(fetch).mock.calls
      .map(([url]) => String(url))
      .filter((url) => url.endsWith(":generateContent"));
    expect(modelUrls).toHaveLength(10);
    for (let index = 0; index < modelUrls.length; index += 2) {
      expect(modelUrls[index]).toBe(modelUrls[index + 1]);
    }
    expect(modelUrls.filter((_, index) => index % 2 === 0).map((url) =>
      url.match(/models\/([^:]+):generateContent/)?.[1]
    )).toEqual([
      "gemini-2.5-flash",
      "hydrogen-3-live",
      "argon-2-live",
      "gemini-3-pro",
      "carbon-2-live",
    ]);
    expect(setTimeoutSpy).toHaveBeenCalledWith(expect.any(Function), 800);
    expect(await extraction.catch((error: Error) => error.message)).not.toContain("RAW GEMINI ERROR DETAILS");
  });

  it("fails closed when no strong model is available, even if a weak one is configured", async () => {
    vi.stubEnv("GEMINI_MODEL", "flash-lite-live");
    vi.mocked(fetch).mockResolvedValue(modelsResponse(["flash-lite-live", "gemini-2.0-pro"]));

    await expect(
      extractCompanyWithLocalAI({ buffer: Buffer.from("document"), mimeType: "image/png" })
    ).rejects.toThrow("لم يعثر Gemini API على نموذج قوي متاح");
    expect(vi.mocked(fetch).mock.calls).toHaveLength(1);
  });

  it("tries every eligible strong model", async () => {
    vi.mocked(fetch).mockImplementation(async (input) => {
      if (String(input).includes("/models?")) {
        return modelsResponse([
          "gemini-3-pro",
          "gemini-2.5-pro",
          "carbon-live",
          "hydrogen-live",
          "argon-live",
          "flash-live",
        ]);
      }
      return geminiResponse(404);
    });

    await expect(
      extractCompanyWithLocalAI({ buffer: Buffer.from("document"), mimeType: "image/png" })
    ).rejects.toThrow("HTTP 404");

    expect(vi.mocked(fetch).mock.calls.filter(([url]) => String(url).endsWith(":generateContent"))).toHaveLength(6);
  });

  it("does not retry 429 models and returns the free-tier quota message", async () => {
    vi.mocked(fetch).mockImplementation(async (input) => {
      if (String(input).includes("/models?")) {
        return modelsResponse(["gemini-3-pro", "gemini-2.5-flash"]);
      }
      return geminiResponse(429);
    });

    await expect(
      extractCompanyWithLocalAI({ buffer: Buffer.from("document"), mimeType: "image/png" })
    ).rejects.toThrow(
      "تم استهلاك حد القراءة المجاني مؤقتاً، انتظر دقيقة واحدة واضغط إعادة المحاولة (أو أضف مفتاح Gemini احتياطي)."
    );

    expect(vi.mocked(fetch).mock.calls.filter(([url]) => String(url).endsWith(":generateContent"))).toHaveLength(2);
  });

  it("moves through configured Gemini backup keys after each key's models are rate-limited", async () => {
    vi.stubEnv("GEMINI_API_KEYS", "backup-key");
    vi.stubEnv("GEMINI_API_KEY_BACKUP", "second-backup");
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes("/models?")) return modelsResponse(["gemini-2.5-flash"]);
      const key = new Headers(init?.headers).get("x-goog-api-key");
      return key === "second-backup" ? geminiResponse() : geminiResponse(429);
    });

    const result = await extractCompanyWithLocalAI({ buffer: Buffer.from("document"), mimeType: "image/png" });

    expect(result.modelUsed).toBe("gemini-2.5-flash");
    expect(vi.mocked(fetch).mock.calls.filter(([url]) => String(url).includes("/models?")).map(([url]) => String(url))).toEqual([
      "https://generativelanguage.googleapis.com/v1beta/models?key=test-api-key",
      "https://generativelanguage.googleapis.com/v1beta/models?key=backup-key",
      "https://generativelanguage.googleapis.com/v1beta/models?key=second-backup",
    ]);
  });

  it("uses OpenRouter vision only after all Gemini keys fail", async () => {
    vi.stubEnv("OPENROUTER_API_KEY", "openrouter-test-key");
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes("/models?")) return modelsResponse(["gemini-2.5-flash"]);
      if (url.includes("generativelanguage.googleapis.com")) return geminiResponse(429);

      const request = JSON.parse(String(init?.body));
      expect(url).toBe("https://openrouter.ai/api/v1/chat/completions");
      expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer openrouter-test-key");
      expect(request.model).toBe("google/gemini-2.5-flash");
      expect(request.messages[1].content[1].image_url.url).toBe(
        `data:image/png;base64,${Buffer.from("document").toString("base64")}`
      );
      return new Response(
        JSON.stringify({ choices: [{ message: { content: '{"name_ar":"شركة"}' } }] }),
        { status: 200 }
      );
    });

    const result = await extractCompanyWithLocalAI({ buffer: Buffer.from("document"), mimeType: "image/png" });

    expect(result).toMatchObject({
      modeUsed: "gemini-cloud",
      modelUsed: "google/gemini-2.5-flash",
      data: { name_ar: "شركة" },
    });
  });

  it("logs model name, status, and invalid JSON reason", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.mocked(fetch).mockImplementation(async (input) => {
      if (String(input).includes("/models?")) return modelsResponse(["gemini-2.5-flash"]);
      return geminiResponse(200, {
        candidates: [{ content: { parts: [{ text: "not JSON" }] } }],
      });
    });

    await expect(
      extractCompanyWithLocalAI({ buffer: Buffer.from("document"), mimeType: "image/png" })
    ).rejects.toThrow("بيانات JSON صالحة");

    expect(errorSpy).toHaveBeenCalledWith("[ocr] Model attempt failed", {
      provider: "gemini",
      model: "gemini-2.5-flash",
      status: 200,
      reason: "invalid JSON output or schema",
    });
  });
});
