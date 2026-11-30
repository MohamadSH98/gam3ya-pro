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
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1) {
    throw new Error("لم يُرجع نموذج الذكاء الاصطناعي بيانات JSON صالحة.");
  }
  return JSON.parse(cleaned.slice(start, end + 1));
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
const GEMINI_BUSY_MESSAGE = "سيرفر القراءة الذكية مزدحم مؤقتاً، يرجى المحاولة مرة أخرى بعد ثوانٍ قليلة.";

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

function selectHydrogenModel(models: GeminiModel[]): string {
  const hydrogen = eligibleGeminiModels(models).find(({ name }) => name.toLowerCase().includes("hydrogen"));
  if (!hydrogen) {
    throw new Error("لم يعثر Gemini API على نموذج Hydrogen متاح يدعم generateContent.");
  }
  return hydrogen.name;
}

function prioritizeFallbackModels(models: GeminiModel[]): string[] {
  const eligible = eligibleGeminiModels(models);
  const groups = [
    eligible.filter(({ name }) => name.toLowerCase().includes("hydrogen")),
    eligible.filter(({ name }) => /argon|flash-lite/i.test(name)),
    eligible.filter(({ name }) => /carbon|flash|pro/i.test(name)),
  ];
  return groups.flatMap((group) => group.map(({ name }) => name));
}

async function getAvailableGeminiModels(apiKey: string, signal: AbortSignal): Promise<GeminiModel[]> {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`,
    { signal }
  );
  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(`تعذر جلب نماذج Gemini المتاحة (HTTP ${res.status}): ${errBody.slice(0, 180)}`);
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
        temperature: 0.05,
        responseMimeType: "application/json",
      },
    });

    const requestModel = async (modelName: string) => {
      const sendRequest = () =>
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

      let response = await sendRequest();
      if (response.status === 429 || response.status === 503) {
        await new Promise((resolve) => setTimeout(resolve, 1500));
        response = await sendRequest();
      }
      return response;
    };

    const model = configuredModel || selectHydrogenModel(await getAvailableGeminiModels(apiKey, controller.signal));
    let res = await requestModel(model);
    let lastErrorBody = "";

    if (!res.ok) {
      lastErrorBody = await res.text();
      if (![404, 429, 503].includes(res.status)) {
        throw new Error(`فشل الاتصال بـ Gemini API (HTTP ${res.status}): ${lastErrorBody.slice(0, 180)}`);
      }

      const availableModels = await getAvailableGeminiModels(apiKey, controller.signal);
      const attemptedModels = new Set([model.toLowerCase()]);
      const fallbackModels = prioritizeFallbackModels(availableModels)
        .filter((name) => {
          const normalizedName = name.toLowerCase();
          if (attemptedModels.has(normalizedName)) return false;
          attemptedModels.add(normalizedName);
          return true;
        })
        .slice(0, 4);

      for (const fallbackModel of fallbackModels) {
        res = await requestModel(fallbackModel);
        if (res.ok) break;
        lastErrorBody = await res.text();
      }
    }

    if (!res.ok) {
      if (res.status === 429 || res.status === 503) {
        throw new Error(GEMINI_BUSY_MESSAGE);
      }
      throw new Error(`فشل الاتصال بنموذج Gemini (HTTP ${res.status}): ${lastErrorBody.slice(0, 180)}`);
    }

    const payload = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text || "";
    const parsedJson = parseStrictJsonFromLlm(rawText);
    const validated = ExtractedCompanySchema.parse(parsedJson);

    return { data: validated, modeUsed: "gemini-cloud" };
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
