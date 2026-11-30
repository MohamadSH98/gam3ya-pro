import { ExtractedCompanySchema, type ExtractedCompanyData } from "./schema";

const SYSTEM_PROMPT = `أنت خبير قانوني مصري متخصص في استخراج بيانات السجل التجاري وعقود تأسيس الشركات المصرية.
استخرج البيانات التالية بدقة متناهية بصيغة JSON فقط بدون أي نص إضافي أو شرح خارج كائن الـ JSON.
إذا لم تجد حقلاً في المستند اتركه فارغاً "" أو 0 ولا تخترع بيانات.
أضف أي حقل غير واضح إلى مصفوفة confidence_notes.
المفاتيح المطلوبة بالضبط:
{
  "name_ar": "",
  "name_en": "",
  "company_type": "llc أو opc أو jsc أو partnership_general أو partnership_limited أو sole_to_corp أو foreign_branch",
  "law_type": "law_159_1981 أو law_72_2017 أو law_17_1999",
  "register_number": "",
  "register_office": "",
  "register_date": "YYYY-MM-DD أو null",
  "address": "",
  "contract_date": "YYYY-MM-DD أو null",
  "notarization_number": "",
  "capital": 0,
  "total_shares": 0,
  "current_auditor": "",
  "purpose_text": "",
  "partners": [
    {
      "partner_type": "natural أو legal",
      "partner_role_type": "partner",
      "full_name": "",
      "gender": "male أو female",
      "nationality": "مصري",
      "id_type": "national_id أو passport",
      "id_number": "",
      "id_expiry_date": "YYYY-MM-DD أو null",
      "address": "",
      "shares": 0,
      "is_manager": false
    }
  ],
  "confidence_notes": []
}`;

const DOCX_MIME_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

function parseStrictJsonFromLlm(rawText: string): unknown {
  const cleaned = rawText
    .replace(/```json\s*/gi, "")
    .replace(/```/g, "")
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start === -1 || end === -1) {
      throw new Error("لم يُرجع نموذج الذكاء الاصطناعي بيانات JSON صالحة.");
    }

    try {
      return JSON.parse(cleaned.slice(start, end + 1));
    } catch {
      throw new Error("لم يُرجع نموذج الذكاء الاصطناعي بيانات JSON صالحة.");
    }
  }
}

async function extractDocxText(buffer: Buffer): Promise<string> {
  const mammoth = (await import("mammoth")).default;
  const result = await mammoth.extractRawText({ buffer });
  const text = result.value.trim();
  if (!text) {
    throw new Error("لم يتم العثور على نص قابل للقراءة في ملف Word.");
  }
  return text;
}

type GeminiModel = {
  name?: string;
  supportedGenerationMethods?: string[];
};

const EXCLUDED_GEMINI_MODEL_TYPES = /(embedding|tts|image|audio|aqa|robotics)/i;
const GEMINI_BUSY_MESSAGE =
  "سيرفر القراءة الذكية مزدحم مؤقتاً، اضغط إعادة المحاولة بعد ثوانٍ قليلة أو أدخل البيانات يدوياً.";

function eligibleGeminiModels(models: GeminiModel[]): Array<{ name: string }> {
  return models.flatMap((model) => {
    const name = model.name?.replace(/^models\//, "").trim() || "";
    if (
      !name ||
      EXCLUDED_GEMINI_MODEL_TYPES.test(name) ||
      !model.supportedGenerationMethods?.includes("generateContent")
    ) {
      return [];
    }
    return [{ name }];
  });
}

function prioritizeFallbackModels(models: GeminiModel[]): string[] {
  const eligible = eligibleGeminiModels(models);
  const groups = [
    eligible.filter(({ name }) => /flash-lite/i.test(name)),
    eligible.filter(({ name }) => /hydrogen|argon/i.test(name)),
    eligible.filter(({ name }) => /flash|carbon|pro/i.test(name) && !/flash-lite/i.test(name)),
  ];
  return [...new Set(groups.flatMap((group) => group.map(({ name }) => name)))];
}

async function getAvailableGeminiModels(apiKey: string, signal: AbortSignal): Promise<GeminiModel[]> {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`,
    { signal }
  );
  if (!res.ok) {
    throw new Error(`تعذر جلب نماذج Gemini المتاحة (HTTP ${res.status}).`);
  }

  const payload = (await res.json()) as { models?: GeminiModel[] };
  return payload.models || [];
}

async function extractWithGemini(params: {
  buffer: Buffer;
  mimeType: string;
}): Promise<{ data: ExtractedCompanyData; modeUsed: "gemini-cloud" }> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey.includes("your-gemini")) {
    throw new Error("مفتاح GEMINI_API_KEY غير مضبوط في ملف .env.local. احصل عليه مجاناً من aistudio.google.com.");
  }

  const configuredModel = (process.env.GEMINI_MODEL || "").replace(/^models\//, "");

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 60_000);

  try {
    const isDocx = params.mimeType === DOCX_MIME_TYPE;
    const userParts = isDocx
      ? [
          {
            text: `استخرج بيانات الشركة من النص المستخرج من ملف Word بدقة وبصيغة JSON:\n\n${await extractDocxText(params.buffer)}`,
          },
        ]
      : [
          {
            text: "اقرأ السجل التجاري أو عقد التأسيس المرفق (سواء صورة أو ملف PDF) واستخرج كافة البيانات بدقة بصيغة JSON.",
          },
          {
            inline_data: {
              mime_type: params.mimeType,
              data: params.buffer.toString("base64"),
            },
          },
        ];
    const body = JSON.stringify({
      system_instruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents: [{ role: "user", parts: userParts }],
      generationConfig: {
        temperature: 0.1,
        maxOutputTokens: 8192,
        responseMimeType: "application/json",
      },
    });

    const requestModel = (modelName: string) =>
      fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          signal: controller.signal,
          body,
        }
      );

    let availableModels: GeminiModel[] | undefined;
    let model = configuredModel;
    if (!model) {
      availableModels = await getAvailableGeminiModels(apiKey, controller.signal);
      const eligible = eligibleGeminiModels(availableModels);
      model =
        eligible.find(({ name }) => name.toLowerCase().includes("hydrogen"))?.name ||
        prioritizeFallbackModels(availableModels)[0] ||
        "";
      if (!model) {
        throw new Error("لم يعثر Gemini API على نموذج متاح يدعم generateContent.");
      }
    }

    const attemptedModels = new Set<string>();
    const failureStatuses: number[] = [];
    let lastModelError: Error | undefined;
    let modelsToTry = [model];
    let fallbackModelsAdded = false;

    for (let index = 0; index < modelsToTry.length; index += 1) {
      const currentModel = modelsToTry[index];
      attemptedModels.add(currentModel.toLowerCase());

      let res = await requestModel(currentModel);
      if (index === 0 && (res.status === 429 || res.status === 503)) {
        await new Promise((resolve) => setTimeout(resolve, 1000));
        res = await requestModel(currentModel);
      }

      if (!res.ok) {
        failureStatuses.push(res.status);
        if (index === 0 && ![404, 429, 503].includes(res.status)) {
          throw new Error(`فشل الاتصال بنموذج Gemini (HTTP ${res.status}).`);
        }
      } else {
        const payload = (await res.json()) as {
          candidates?: Array<{
            finishReason?: string;
            content?: { parts?: Array<{ thought?: boolean; text?: string }> };
          }>;
        };
        const candidate = payload.candidates?.[0];

        if (candidate?.finishReason === "MAX_TOKENS") {
          lastModelError = new Error("انتهى حد الإخراج قبل اكتمال بيانات JSON.");
        } else {
          const rawText = candidate?.content?.parts
            ?.filter((part) => part.thought !== true && typeof part.text === "string")
            .map((part) => part.text)
            .join("") || "";
          try {
            const parsedJson = parseStrictJsonFromLlm(rawText);
            const validated = ExtractedCompanySchema.parse(parsedJson);
            return { data: validated, modeUsed: "gemini-cloud" };
          } catch (error) {
            lastModelError =
              error instanceof Error ? error : new Error("لم يُرجع نموذج الذكاء الاصطناعي بيانات JSON صالحة.");
          }
        }
      }

      if (!fallbackModelsAdded) {
        availableModels ||= await getAvailableGeminiModels(apiKey, controller.signal);
        const fallbackModels = prioritizeFallbackModels(availableModels)
          .filter((name) => !attemptedModels.has(name.toLowerCase()))
          .slice(0, 5);
        modelsToTry = [...modelsToTry, ...fallbackModels];
        fallbackModelsAdded = true;
      }
    }

    if (lastModelError) {
      throw lastModelError;
    }
    if (failureStatuses.length > 0 && failureStatuses.every((status) => status === 429 || status === 503)) {
      throw new Error(GEMINI_BUSY_MESSAGE);
    }
    const lastStatus = failureStatuses[failureStatuses.length - 1];
    throw new Error(`فشل الاتصال بنموذج Gemini (HTTP ${lastStatus}).`);
  } finally {
    clearTimeout(timeout);
  }
}

async function extractWithOllama(params: {
  buffer: Buffer;
  mimeType: string;
}): Promise<{ data: ExtractedCompanyData; modeUsed: "ollama-vision" | "ollama-text" }> {
  // SSRF Protection: URL comes strictly from server env var
  const rawUrl = (process.env.OLLAMA_BASE_URL || "http://127.0.0.1:11434").trim().replace(/\/+$/, "");
  const parsedUrl = new URL(rawUrl);
  if (!["http:", "https:"].includes(parsedUrl.protocol)) {
    throw new Error("Invalid OLLAMA_BASE_URL protocol.");
  }

  const visionModel = process.env.OLLAMA_VISION_MODEL || "qwen2.5vl:3b";
  const textModel = process.env.OLLAMA_TEXT_MODEL || "qwen3.5:9b";
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 90_000);

  try {
    if (params.mimeType === DOCX_MIME_TYPE || params.mimeType === "application/pdf") {
      const extractedText =
        params.mimeType === DOCX_MIME_TYPE
          ? await extractDocxText(params.buffer)
          : ((await (await import("pdf-parse")).default(params.buffer)).text || "").trim();

      if (params.mimeType === DOCX_MIME_TYPE && extractedText.length < 1) {
        throw new Error("لم يتم العثور على نص قابل للقراءة في ملف Word.");
      }
      if (params.mimeType === "application/pdf" && extractedText.length < 40) {
        throw new Error(
          "ملف الـ PDF عبارة عن صور ممسوحة ضوئياً (Scanned). ارفعه كصورة (JPG/PNG) مع Ollama، أو فعّل AI_PROVIDER=gemini في .env.local."
        );
      }

      const res = await fetch(`${parsedUrl.origin}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          model: textModel,
          format: "json",
          stream: false,
          options: { temperature: 0.05 },
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content: `استخرج بيانات الشركة من النص التالي:\n\n${extractedText.slice(0, 14000)}` },
          ],
        }),
      });

      if (!res.ok) {
        throw new Error(`فشل الاتصال بنموذج Ollama النصي (${textModel}): HTTP ${res.status}`);
      }

      const payload = (await res.json()) as { message?: { content?: string } };
      return {
        data: ExtractedCompanySchema.parse(parseStrictJsonFromLlm(payload.message?.content || "")),
        modeUsed: "ollama-text",
      };
    }

    const res = await fetch(`${parsedUrl.origin}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        model: visionModel,
        format: "json",
        stream: false,
        options: { temperature: 0.05 },
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          {
            role: "user",
            content: "اقرأ صورة السجل التجاري أو عقد التأسيس المرفقة واستخرج كافة البيانات بدقة بصيغة JSON.",
            images: [params.buffer.toString("base64")],
          },
        ],
      }),
    });

    if (!res.ok) {
      throw new Error(`فشل الاتصال بموديل الرؤية المحلي (${visionModel}): HTTP ${res.status}. تأكد من تشغيل Ollama.`);
    }

    const payload = (await res.json()) as { message?: { content?: string } };
    return {
      data: ExtractedCompanySchema.parse(parseStrictJsonFromLlm(payload.message?.content || "")),
      modeUsed: "ollama-vision",
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function extractCompanyWithLocalAI(params: {
  buffer: Buffer;
  mimeType: string;
}): Promise<{ data: ExtractedCompanyData; modeUsed: "gemini-cloud" | "ollama-vision" | "ollama-text" }> {
  const configured = process.env.AI_PROVIDER?.trim().toLowerCase();
  const hasGeminiKey = Boolean(process.env.GEMINI_API_KEY && !process.env.GEMINI_API_KEY.includes("your-gemini"));

  if (configured === "gemini" || (!configured && hasGeminiKey)) {
    return extractWithGemini(params);
  }
  return extractWithOllama(params);
}
