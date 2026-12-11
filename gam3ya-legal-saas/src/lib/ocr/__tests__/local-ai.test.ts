import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { extractCompanyWithLocalAI, generateStructuredJsonWithGemini } from "../local-ai";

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
        name: name.startsWith("models/") ? name : `models/${name}`,
        supportedGenerationMethods: ["generateContent"],
      })),
    }),
    { status: 200 }
  );
}

describe("Gemini OCR model discovery and fallback", () => {
  beforeEach(() => {
    vi.stubEnv("MISTRAL_API_KEY", "");
    vi.stubEnv("MISTRAL_OCR_MODEL", "");
    vi.stubEnv("MISTRAL_TEXT_MODEL", "");
    vi.stubEnv("GROQ_API_KEY", "");
    vi.stubEnv("GROQ_VISION_MODEL", "");
    vi.stubEnv("GROQ_TEXT_MODEL", "");
    vi.stubEnv("GEMINI_API_KEY", "test-api-key");
    vi.stubEnv("GEMINI_API_KEYS", "");
    vi.stubEnv("GEMINI_API_KEY_BACKUP", "");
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

  it("uses only supported live models and prefers stable flash before preview and pro", async () => {
    vi.mocked(fetch).mockImplementation(async (input) => {
      if (String(input).includes("/models?")) {
        return modelsResponse([
          "gemini-2.5-pro",
          "gemini-2.5-flash-preview",
          "gemini-2.5-flash",
          "gemini-2.0-flash",
        ]);
      }
      return geminiResponse();
    });

    const result = await extractCompanyWithLocalAI({ buffer: Buffer.from("document"), mimeType: "image/png" });

    expect(result.modelUsed).toBe("gemini-2.5-flash");
    expect(String(vi.mocked(fetch).mock.calls[1][0])).toBe(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent"
    );
  });

  it("uses strict JSON generation and ignores Gemini thought parts for structured requests", async () => {
    let generationBody: Record<string, unknown> | undefined;
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      if (String(input).includes("/models?")) return modelsResponse(["gemini-2.5-flash"]);
      generationBody = JSON.parse(String(init?.body)) as Record<string, unknown>;
      return geminiResponse(200, {
        candidates: [{
          content: {
            parts: [
              { thought: true, text: '{"activePresets":["name"]}' },
              { text: '{"activePresets":["headquarters"]}' },
            ],
          },
        }],
      });
    });

    const result = await generateStructuredJsonWithGemini({
      systemPrompt: "structured-only",
      userPrompt: "parse intent",
      buffer: Buffer.from("attachment"),
      mimeType: "application/pdf",
    });

    expect(result.data).toEqual({ activePresets: ["headquarters"] });
    expect(result.modelUsed).toBe("gemini-2.5-flash");
    expect(generationBody?.generationConfig).toEqual({
      temperature: 0.1,
      maxOutputTokens: 2048,
      responseMimeType: "application/json",
    });
    expect(generationBody?.system_instruction).toEqual({ parts: [{ text: "structured-only" }] });
    expect(generationBody?.contents).toEqual([{
      role: "user",
      parts: [
        { text: "parse intent" },
        { inline_data: { mime_type: "application/pdf", data: Buffer.from("attachment").toString("base64") } },
      ],
    }]);
  });

  it("uses the verified model fallback IDs when structured requests cannot list live models", async () => {
    vi.mocked(fetch).mockImplementation(async (input) => {
      if (String(input).includes("/models?")) return geminiResponse(500);
      if (String(input).endsWith("/gemini-2.5-flash:generateContent")) return geminiResponse(404);
      return geminiResponse(200, {
        candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }],
      });
    });

    const result = await generateStructuredJsonWithGemini({
      systemPrompt: "structured-only",
      userPrompt: "parse intent",
    });

    expect(result).toEqual({ data: { ok: true }, modelUsed: "gemini-2.5-pro" });
    expect(vi.mocked(fetch).mock.calls.slice(1).map(([url]) => String(url))).toEqual([
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-pro:generateContent",
    ]);
  });

  it("normalizes the models/ prefix and ignores entries without generateContent support", async () => {
    vi.mocked(fetch).mockImplementation(async (input) => {
      if (String(input).includes("/models?")) {
        return new Response(JSON.stringify({
          models: [
            { name: "models/gemini-2.5-pro", supportedGenerationMethods: ["embedContent"] },
            { name: "models/gemini-2.5-flash", supportedGenerationMethods: ["generateContent"] },
          ],
        }), { status: 200 });
      }
      return geminiResponse();
    });

    const result = await extractCompanyWithLocalAI({ buffer: Buffer.from("document"), mimeType: "image/png" });

    expect(result.modelUsed).toBe("gemini-2.5-flash");
    expect(String(vi.mocked(fetch).mock.calls[1][0])).toBe(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent"
    );
  });

  it("uses only the verified fallback IDs when ListModels fails", async () => {
    vi.mocked(fetch).mockImplementation(async (input) => {
      if (String(input).includes("/models?")) return geminiResponse(500);
      if (String(input).endsWith("/gemini-2.5-flash:generateContent")) return geminiResponse(404);
      return geminiResponse();
    });

    const result = await extractCompanyWithLocalAI({ buffer: Buffer.from("document"), mimeType: "image/png" });

    expect(result.modelUsed).toBe("gemini-2.5-pro");
    expect(vi.mocked(fetch).mock.calls.slice(1).map(([url]) => String(url))).toEqual([
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-pro:generateContent",
    ]);
  });

  it("aborts ListModels after ten seconds and then uses verified fallback IDs", async () => {
    vi.useFakeTimers();
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      if (String(input).includes("/models?")) {
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")), { once: true });
        });
      }
      return geminiResponse();
    });

    const extraction = extractCompanyWithLocalAI({ buffer: Buffer.from("document"), mimeType: "image/png" });
    await vi.advanceTimersByTimeAsync(9_999);
    expect(vi.mocked(fetch).mock.calls.filter(([url]) => String(url).endsWith(":generateContent"))).toHaveLength(0);

    await vi.advanceTimersByTimeAsync(1);
    const result = await extraction;

    expect(result.modelUsed).toBe("gemini-2.5-flash");
    expect(vi.mocked(fetch).mock.calls[0][1]?.signal?.aborted).toBe(true);
  });

  it("does not use fallback IDs when a successful ListModels response has no eligible models", async () => {
    vi.mocked(fetch).mockResolvedValue(modelsResponse(["gemini-2.0-flash"]));

    await expect(
      extractCompanyWithLocalAI({ buffer: Buffer.from("document"), mimeType: "image/png" })
    ).rejects.toThrow("no eligible strong model supports generateContent");

    expect(vi.mocked(fetch)).toHaveBeenCalledTimes(1);
  });

  it("tries no more than three distinct models from the live list", async () => {
    vi.mocked(fetch).mockImplementation(async (input) => {
      if (String(input).includes("/models?")) {
        return modelsResponse([
          "gemini-2.5-flash",
          "gemini-2.5-flash-preview",
          "gemini-2.5-pro",
          "gemini-2.5-pro-preview",
        ]);
      }
      return geminiResponse(404);
    });

    await expect(
      extractCompanyWithLocalAI({ buffer: Buffer.from("document"), mimeType: "image/png" })
    ).rejects.toThrow("(404)");

    const modelUrls = vi.mocked(fetch).mock.calls
      .map(([url]) => String(url))
      .filter((url) => url.endsWith(":generateContent"));
    expect(modelUrls).toHaveLength(3);
    expect(new Set(modelUrls).size).toBe(3);
  });

  it("moves directly to the next model on 429 and 503 without retrying either model", async () => {
    vi.mocked(fetch).mockImplementation(async (input) => {
      if (String(input).includes("/models?")) return modelsResponse(["gemini-2.5-flash", "gemini-2.5-pro"]);
      if (String(input).endsWith("/gemini-2.5-flash:generateContent")) return geminiResponse(429);
      return geminiResponse(503);
    });

    await expect(
      extractCompanyWithLocalAI({ buffer: Buffer.from("document"), mimeType: "image/png" })
    ).rejects.toThrow("السيرفر مزدحم (503) — النموذج: gemini-2.5-pro");

    expect(vi.mocked(fetch).mock.calls.filter(([url]) => String(url).endsWith(":generateContent"))).toHaveLength(2);
  });

  it.each([400, 401, 403])("stops immediately on HTTP %i", async (status) => {
    vi.mocked(fetch).mockImplementation(async (input) => {
      if (String(input).includes("/models?")) return modelsResponse(["gemini-2.5-flash", "gemini-2.5-pro"]);
      return geminiResponse(status);
    });

    const expected = status === 400
      ? "بيانات الملف أو الطلب غير مقبولة (400)"
      : `مفتاح Gemini غير صالح (${status})`;
    await expect(
      extractCompanyWithLocalAI({ buffer: Buffer.from("document"), mimeType: "image/png" })
    ).rejects.toThrow(expected);

    expect(vi.mocked(fetch).mock.calls.filter(([url]) => String(url).endsWith(":generateContent"))).toHaveLength(1);
  });

  it("retries the next model after a 40-second per-model timeout", async () => {
    vi.useFakeTimers();
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      if (String(input).includes("/models?")) return modelsResponse(["gemini-2.5-flash", "gemini-2.5-pro"]);
      if (String(input).endsWith("/gemini-2.5-flash:generateContent")) {
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")), { once: true });
        });
      }
      return geminiResponse();
    });

    const extraction = extractCompanyWithLocalAI({ buffer: Buffer.from("document"), mimeType: "image/png" });
    await vi.advanceTimersByTimeAsync(40_000);
    const result = await extraction;

    expect(result.modelUsed).toBe("gemini-2.5-pro");
    expect(vi.mocked(fetch).mock.calls.filter(([url]) => String(url).endsWith(":generateContent"))).toHaveLength(2);
  });

  it("falls back to an explicitly configured OpenRouter model after Gemini quota failures", async () => {
    vi.stubEnv("OPENROUTER_API_KEY", "openrouter-test-key");
    vi.stubEnv("OPENROUTER_MODEL", "google/gemini-2.5-flash");
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes("/models?")) return modelsResponse(["gemini-2.5-flash"]);
      if (url.includes("generativelanguage.googleapis.com")) return geminiResponse(429);

      const request = JSON.parse(String(init?.body));
      expect(url).toBe("https://openrouter.ai/api/v1/chat/completions");
      expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer openrouter-test-key");
      expect(request.model).toBe("google/gemini-2.5-flash");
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

  it("logs modelId, status, and the response body snippet", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.mocked(fetch).mockImplementation(async (input) => {
      if (String(input).includes("/models?")) return modelsResponse(["gemini-2.5-flash"]);
      return geminiResponse(404);
    });

    await expect(
      extractCompanyWithLocalAI({ buffer: Buffer.from("document"), mimeType: "image/png" })
    ).rejects.toThrow("النموذج غير متاح (404) — النموذج: gemini-2.5-flash");

    expect(errorSpy).toHaveBeenCalledWith("[ocr] Model request failed", {
      provider: "gemini",
      modelId: "gemini-2.5-flash",
      status: 404,
      responseBodySnippet: '{"error":{"message":"RAW GEMINI ERROR DETAILS"}}',
      reason: "model not found: RAW GEMINI ERROR DETAILS",
    });
  });

  it("coerces nulls, Arabic numerals, Arabic enum values, and DD/MM/YYYY dates instead of failing schema validation", async () => {
    vi.mocked(fetch).mockImplementation(async (input) => {
      if (String(input).includes("/models?")) return modelsResponse(["gemini-3.8-flash"]);
      return geminiResponse(200, {
        candidates: [{
          content: {
            parts: [{
              text: JSON.stringify({
                name_ar: "شركة ايمرلد للتجارة",
                name_en: null,
                company_type: "شركة ذات مسئولية محدودة",
                law_type: "قانون 159 لسنة 1981",
                register_number: "٢٣٣٢٥٣",
                register_office: null,
                register_date: "02/05/2024",
                address: null,
                capital: "١٠٠٬٠٠٠ جنيه مصري",
                total_shares: "1,000",
                purpose_text: null,
                partners: [{
                  partner_type: "طبيعي",
                  partner_role_type: "شريك",
                  full_name: "أحمد محمد",
                  gender: "ذكر",
                  nationality: null,
                  id_type: "بطاقة رقم قومي",
                  id_number: "٢٩٠٠٨١٦٣٤٠٠٠٣١",
                  address: null,
                  shares: "٥٠٠",
                  is_manager: "نعم",
                }],
                confidence_notes: [{ field: "address", note: "غير واضح" }],
              }),
            }],
          },
        }],
      });
    });

    const result = await extractCompanyWithLocalAI({ buffer: Buffer.from("pdf"), mimeType: "application/pdf" });

    expect(result.data.name_ar).toBe("شركة ايمرلد للتجارة");
    expect(result.data.company_type).toBe("llc");
    expect(result.data.law_type).toBe("law_159_1981");
    expect(result.data.register_number).toBe("233253");
    expect(result.data.register_date).toBe("2024-05-02");
    expect(result.data.capital).toBe(100000);
    expect(result.data.total_shares).toBe(1000);
    expect(result.data.partners[0]).toMatchObject({
      partner_type: "natural",
      gender: "male",
      id_type: "national_id",
      id_number: "29008163400031",
      shares: 500,
      is_manager: true,
    });
    expect(result.data.confidence_notes).toHaveLength(1);
  });

  it("falls back to the next Gemini model when the first model returns invalid or empty JSON", async () => {
    vi.mocked(fetch).mockImplementation(async (input) => {
      if (String(input).includes("/models?")) {
        return modelsResponse(["gemini-3.8-flash", "gemini-2.5-flash"]);
      }
      if (String(input).endsWith("/gemini-3.8-flash:generateContent")) {
        return geminiResponse(200, {
          candidates: [{ content: { parts: [{ text: "not valid json at all" }] } }],
        });
      }
      return geminiResponse(200, {
        candidates: [{ content: { parts: [{ text: '{"name_ar":"شركة ايمرلد"}' }] } }],
      });
    });

    const result = await extractCompanyWithLocalAI({ buffer: Buffer.from("pdf"), mimeType: "application/pdf" });

    expect(result.modelUsed).toBe("gemini-2.5-flash");
    expect(result.data.name_ar).toBe("شركة ايمرلد");
  });

  it("salvages truncated JSON when finishReason is MAX_TOKENS", async () => {
    vi.mocked(fetch).mockImplementation(async (input) => {
      if (String(input).includes("/models?")) return modelsResponse(["gemini-3.8-flash"]);
      return geminiResponse(200, {
        candidates: [{
          finishReason: "MAX_TOKENS",
          content: {
            parts: [{ text: '{"name_ar":"شركة ايمرلد","register_number":"12345","capital":50000,"purpose_text":"تجارة عامة ومقاولات' }],
          },
        }],
      });
    });

    const result = await extractCompanyWithLocalAI({ buffer: Buffer.from("pdf"), mimeType: "application/pdf" });

    expect(result.data.name_ar).toBe("شركة ايمرلد");
    expect(result.data.register_number).toBe("12345");
    expect(result.data.capital).toBe(50000);
    expect(result.data.confidence_notes.some((n) => n.includes("اقتطاع"))).toBe(true);
  });

  it("recovers from Gemini RECITATION filter by retrying with a paraphrase prompt", async () => {
    let calls = 0;
    vi.mocked(fetch).mockImplementation(async (input) => {
      if (String(input).includes("/models?")) return modelsResponse(["gemini-3.8-flash"]);
      calls += 1;
      if (calls === 1) {
        return geminiResponse(200, {
          candidates: [{ content: {}, finishReason: "RECITATION" }],
        });
      }
      return geminiResponse(200, {
        candidates: [{ content: { parts: [{ text: '{"name_ar":"شركة ايمرلد","register_number":"99887"}' }] } }],
      });
    });

    const result = await extractCompanyWithLocalAI({ buffer: Buffer.from("pdf"), mimeType: "application/pdf" });

    expect(calls).toBe(2);
    expect(result.data.name_ar).toBe("شركة ايمرلد");
    expect(result.data.register_number).toBe("99887");
  });

  it("retries without thinkingConfig when a flash model rejects thinkingConfig with HTTP 400", async () => {
    let calls = 0;
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      if (String(input).includes("/models?")) return modelsResponse(["gemini-3.8-flash"]);
      calls += 1;
      const body = JSON.parse(String(init?.body)) as { generationConfig?: { thinkingConfig?: unknown } };
      if (body.generationConfig?.thinkingConfig) {
        return geminiResponse(400, { error: { message: "Invalid JSON payload: thinkingConfig unsupported" } });
      }
      return geminiResponse(200, {
        candidates: [{ content: { parts: [{ text: '{"name_ar":"شركة ايمرلد"}' }] } }],
      });
    });

    const result = await extractCompanyWithLocalAI({ buffer: Buffer.from("pdf"), mimeType: "application/pdf" });

    expect(calls).toBe(2);
    expect(result.data.name_ar).toBe("شركة ايمرلد");
  });

  it("uses Mistral OCR as primary provider for PDFs when MISTRAL_API_KEY is configured", async () => {
    vi.stubEnv("MISTRAL_API_KEY", "mistral-test-key");
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      const url = String(input);
      expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer mistral-test-key");
      if (url === "https://api.mistral.ai/v1/ocr") {
        const body = JSON.parse(String(init?.body)) as { model: string; document: { type: string; document_url: string } };
        expect(body.model).toBe("mistral-ocr-latest");
        expect(body.document.type).toBe("document_url");
        expect(body.document.document_url.startsWith("data:application/pdf;base64,")).toBe(true);
        return new Response(
          JSON.stringify({ pages: [{ markdown: "# السجل التجاري\nاسم الشركة: شركة ايمرلد\nرقم القيد: 554433" }] }),
          { status: 200 }
        );
      }
      expect(url).toBe("https://api.mistral.ai/v1/chat/completions");
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: JSON.stringify({ name_ar: "شركة ايمرلد", register_number: "554433" }) } }],
        }),
        { status: 200 }
      );
    });

    const result = await extractCompanyWithLocalAI({ buffer: Buffer.from("pdf-bytes"), mimeType: "application/pdf" });

    expect(result.modeUsed).toBe("mistral-ocr");
    expect(result.modelUsed).toBe("mistral-ocr-latest + mistral-small-latest");
    expect(result.data.name_ar).toBe("شركة ايمرلد");
    expect(result.data.register_number).toBe("554433");
  });

  it("falls back to Gemini when Mistral OCR fails and GEMINI_API_KEY is also configured", async () => {
    vi.stubEnv("MISTRAL_API_KEY", "mistral-test-key");
    vi.mocked(fetch).mockImplementation(async (input) => {
      const url = String(input);
      if (url.startsWith("https://api.mistral.ai/")) {
        return geminiResponse(429);
      }
      if (url.includes("/models?")) return modelsResponse(["gemini-2.5-flash"]);
      return geminiResponse(200, {
        candidates: [{ content: { parts: [{ text: '{"name_ar":"شركة احتياطية"}' }] } }],
      });
    });

    const result = await extractCompanyWithLocalAI({ buffer: Buffer.from("pdf-bytes"), mimeType: "application/pdf" });

    expect(result.modeUsed).toBe("gemini-cloud");
    expect(result.modelUsed).toBe("gemini-2.5-flash");
    expect(result.data.name_ar).toBe("شركة احتياطية");
  });

  it("uses Groq openai/gpt-oss-120b with preExtractedText for scanned PDFs without calling Gemini", async () => {
    vi.stubEnv("GROQ_API_KEY", "groq-test-key");
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      expect(String(input)).toBe("https://api.groq.com/openai/v1/chat/completions");
      expect(new Headers(init?.headers).get("Authorization")).toBe("Bearer groq-test-key");
      const body = JSON.parse(String(init?.body)) as { model: string };
      expect(body.model).toBe("openai/gpt-oss-120b");
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: JSON.stringify({ name_ar: "شركة ايمرلد", capital: "100,000" }) } }],
        }),
        { status: 200 }
      );
    });

    const result = await extractCompanyWithLocalAI({
      buffer: Buffer.from("scanned-pdf-bytes"),
      mimeType: "application/pdf",
      preExtractedText: "سجل تجاري رقم 123456 شركة ايمرلد للتجارة رأس المال 100000 جنيه",
    });

    expect(result.modeUsed).toBe("groq-ocr");
    expect(result.modelUsed).toBe("openai/gpt-oss-120b");
    expect(result.data.name_ar).toBe("شركة ايمرلد");
    expect(result.data.capital).toBe(100000);
    expect(vi.mocked(fetch)).toHaveBeenCalledTimes(1);
  });

  it("skips Gemini and uses Groq openai/gpt-oss-120b when Mistral returns 402 and preExtractedText is provided", async () => {
    vi.stubEnv("MISTRAL_API_KEY", "mistral-test-key");
    vi.stubEnv("GROQ_API_KEY", "groq-test-key");
    vi.mocked(fetch).mockImplementation(async (input) => {
      const url = String(input);
      if (url === "https://api.mistral.ai/v1/ocr") {
        return new Response(JSON.stringify({ message: "You need a subscription to access this API." }), { status: 402 });
      }
      expect(url).toBe("https://api.groq.com/openai/v1/chat/completions");
      return new Response(
        JSON.stringify({
          choices: [{ message: { content: JSON.stringify({ name_ar: "شركة ايمرلد", register_number: "991122" }) } }],
        }),
        { status: 200 }
      );
    });

    const result = await extractCompanyWithLocalAI({
      buffer: Buffer.from("scanned-pdf"),
      mimeType: "application/pdf",
      preExtractedText: "مستخرج رسمي من السجل التجاري شركة ايمرلد رقم القيد 991122",
    });

    expect(result.modeUsed).toBe("groq-ocr");
    expect(result.modelUsed).toBe("openai/gpt-oss-120b");
    expect(result.data.register_number).toBe("991122");
  });

  it("keeps gemini-2.5-flash inside the 3-model cap even when multiple 3.x flash models are listed", async () => {
    vi.mocked(fetch).mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes("/models?")) {
        return modelsResponse([
          "gemini-3.8-flash",
          "gemini-3.7-flash",
          "gemini-3.6-flash",
          "gemini-2.5-flash",
        ]);
      }
      if (url.endsWith("/gemini-3.8-flash:generateContent")) return geminiResponse(503);
      return geminiResponse(200, {
        candidates: [{ content: { parts: [{ text: '{"name_ar":"شركة سريعة"}' }] } }],
      });
    });

    const result = await extractCompanyWithLocalAI({ buffer: Buffer.from("pdf"), mimeType: "application/pdf" });

    expect(result.modelUsed).toBe("gemini-2.5-flash");
    expect(result.data.name_ar).toBe("شركة سريعة");
  });
});
