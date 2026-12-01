import { ExtractedCompanySchema, type ExtractedCompanyData } from "./schema";

const SYSTEM_PROMPT = `أنت خبير قانوني مصري متخصص في استخراج بيانات السجل التجاري وعقود تأسيس الشركات المصرية.
استخرج البيانات التالية بدقة متناهية بصيغة JSON فقط بدون أي نص إضافي أو شرح خارج كائن الـ JSON.
إذا لم تجد حقلاً في المستند اتركه فارغاً "" أو 0 ولا تخترع بيانات.
أضف أي حقل غير واضح إلى مصفوفة confidence_notes.
افحص كل صفحة بعناية من أعلى إلى أسفل، ولا تتجاوز أي نص باهت أو مائل أو مغطى جزئياً. انتبه للأختام المطاطية والعلامات المائية والجداول والأرقام المكتوبة بخط اليد وتأشيرات التعديل اللاحقة.
استخدم السياق القانوني واللغوي المصري لقراءة الكلمات العربية غير الواضحة قليلاً، مع مراعاة مصطلحات الهيئة العامة للاستثمار (GAFI) والسجل التجاري مثل: "الاسم التجاري"، "السمة التجارية"، "رقم القيد"، "مكتب سجل استثمار"، "شركة ذات مسئولية محدودة"، "شركة شخص واحد"، "قانون 159 لسنة 1981"، "قانون 72 لسنة 2017"، وأسماء المحافظات المصرية.
حوّل كل الأرقام العربية الهندية ٠١٢٣٤٥٦٧٨٩ إلى أرقام غربية 0-9 في جميع القيم المستخرجة. لا تتجاوز أي حقل يمكن قراءة جزء منه؛ استخرج الجزء المقروء وأضف ملاحظة توضح عدم اليقين. لا تخمّن أو تختلق أي رقم أو معرّف يتعذر قراءته بالكامل.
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

async function extractPdfText(buffer: Buffer): Promise<string> {
  const pdfParse = (await import("pdf-parse")).default;
  const result = await pdfParse(buffer);
  const text = result.text.trim();
  if (!text) {
    throw new Error("لم يتم العثور على نص قابل للاستخراج من ملف PDF.");
  }
  return text;
}

type GeminiModel = {
  name?: string;
  supportedGenerationMethods?: string[];
};

const EXCLUDED_GEMINI_MODEL_TYPES = /(lite|nano|8b|1\.5|2\.0|embedding|tts|image|audio|aqa|robotics)/i;
const GEMINI_QUOTA_MESSAGE =
  "تم استهلاك حد القراءة المجاني مؤقتاً، انتظر دقيقة واحدة واضغط إعادة المحاولة (أو أضف مفتاح Gemini احتياطي).";
const GEMINI_BUSY_MESSAGE =
  "سيرفر القراءة الذكية مزدحم مؤقتاً، اضغط إعادة المحاولة بعد ثوانٍ قليلة أو أدخل البيانات يدوياً.";
const GEMINI_ATTEMPT_WINDOW_MS = 38_000;
const OPENROUTER_TIMEOUT_MS = 12_000;
const OPENROUTER_DEFAULT_MODEL = "google/gemini-2.5-flash";

function modelTier(name: string): number | undefined {
  if (/flash/i.test(name)) return 0;
  if (/hydrogen|argon/i.test(name)) return 1;
  if (/pro|carbon/i.test(name)) return 2;
  return undefined;
}

function compareModelVersions(a: string, b: string): number {
  const aVersions = a.match(/\d+(?:\.\d+)*/g)?.flatMap((version) => version.split(".").map(Number)) || [];
  const bVersions = b.match(/\d+(?:\.\d+)*/g)?.flatMap((version) => version.split(".").map(Number)) || [];
  const length = Math.max(aVersions.length, bVersions.length);
  for (let index = 0; index < length; index += 1) {
    const difference = (bVersions[index] || 0) - (aVersions[index] || 0);
    if (difference) return difference;
  }
  return b.localeCompare(a);
}

function eligibleGeminiModels(models: GeminiModel[]): Array<{ name: string; tier: number }> {
  return models.flatMap((model) => {
    const name = model.name?.replace(/^models\//, "").trim() || "";
    const tier = modelTier(name);
    if (
      !name ||
      tier === undefined ||
      EXCLUDED_GEMINI_MODEL_TYPES.test(name) ||
      !model.supportedGenerationMethods?.includes("generateContent")
    ) {
      return [];
    }
    return [{ name, tier }];
  });
}

function prioritizeStrongModels(models: GeminiModel[]): string[] {
  const eligible = eligibleGeminiModels(models);
  return [...new Map(
    eligible
      .sort((a, b) => a.tier - b.tier || compareModelVersions(a.name, b.name))
      .map(({ name }) => [name.toLowerCase(), name])
  ).values()];
}

type ModelAttemptFailure = {
  provider: "gemini" | "openrouter";
  model: string;
  status: number | null;
  reason: string;
};

function logModelFailure(
  failures: ModelAttemptFailure[],
  failure: ModelAttemptFailure,
) {
  failures.push(failure);
  const log = failure.status === 429 || failure.status === 503 ? console.warn : console.error;
  log("[ocr] Model attempt failed", failure);
}

function statusReason(status: number, detail?: string): string {
  const category =
    status === 429 ? "quota/rate limit"
      : status === 503 ? "temporarily overloaded"
        : status === 404 ? "model not found"
          : `HTTP ${status}`;
  const shortDetail = detail?.replace(/\s+/g, " ").trim().slice(0, 160);
  return shortDetail ? `${category}: ${shortDetail}` : category;
}

async function responseErrorDetail(response: Response): Promise<string | undefined> {
  const body = await response.text().catch(() => "");
  if (!body) return undefined;

  try {
    const payload = JSON.parse(body) as { error?: { message?: string }; message?: string };
    return payload.error?.message || payload.message || undefined;
  } catch {
    return body;
  }
}

function configuredGeminiApiKeys(): string[] {
  const configured = [
    process.env.GEMINI_API_KEY,
    ...(process.env.GEMINI_API_KEYS || "").split(","),
    ...(process.env.GEMINI_API_KEY_BACKUP || "").split(","),
  ];

  return [...new Set(
    configured
      .map((key) => key?.trim() || "")
      .filter((key) => key && !key.toLowerCase().includes("your-gemini"))
  )];
}

async function getAvailableGeminiModels(
  apiKey: string,
  signal: AbortSignal,
  failures: ModelAttemptFailure[],
): Promise<GeminiModel[] | undefined> {
  let response: Response;
  try {
    response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`,
      { signal }
    );
  } catch (error) {
    logModelFailure(failures, {
      provider: "gemini",
      model: "models:list",
      status: null,
      reason: error instanceof Error ? error.message : "model list request failed",
    });
    return undefined;
  }

  if (!response.ok) {
    const detail = await responseErrorDetail(response);
    logModelFailure(failures, {
      provider: "gemini",
      model: "models:list",
      status: response.status,
      reason: statusReason(response.status, detail),
    });
    return undefined;
  }

  try {
    const payload = (await response.json()) as { models?: GeminiModel[] };
    if (!Array.isArray(payload.models)) {
      logModelFailure(failures, {
        provider: "gemini",
        model: "models:list",
        status: response.status,
        reason: "invalid JSON: models list missing",
      });
      return undefined;
    }
    return payload.models;
  } catch {
    logModelFailure(failures, {
      provider: "gemini",
      model: "models:list",
      status: response.status,
      reason: "invalid JSON response",
    });
    return undefined;
  }
}

async function parseAndValidateOutput(
  rawText: string,
  provider: ModelAttemptFailure["provider"],
  model: string,
  status: number,
  failures: ModelAttemptFailure[],
): Promise<ExtractedCompanyData | undefined> {
  try {
    return ExtractedCompanySchema.parse(parseStrictJsonFromLlm(rawText));
  } catch {
    logModelFailure(failures, {
      provider,
      model,
      status,
      reason: "invalid JSON output or schema",
    });
    return undefined;
  }
}

async function extractWithOpenRouter(params: {
  buffer: Buffer;
  mimeType: string;
  docxText?: string;
  failures: ModelAttemptFailure[];
}): Promise<{ data: ExtractedCompanyData; modeUsed: "gemini-cloud"; modelUsed: string }> {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("OPENROUTER_API_KEY is not configured.");
  }

  const model = process.env.OPENROUTER_MODEL?.trim() || OPENROUTER_DEFAULT_MODEL;
  let content: string | Array<Record<string, unknown>>;
  if (params.docxText) {
    content = `استخرج بيانات الشركة من النص المستخرج من ملف Word بدقة وبصيغة JSON:\n\n${params.docxText}`;
  } else if (params.mimeType.startsWith("image/")) {
    content = [
      {
        type: "text",
        text: "افحص كل صفحات السجل التجاري أو عقد التأسيس المرفق من أعلى إلى أسفل، واستخرج كل البيانات المقروءة بدقة بصيغة JSON. لا تخمّن الأرقام غير المقروءة.",
      },
      {
        type: "image_url",
        image_url: {
          url: `data:${params.mimeType};base64,${params.buffer.toString("base64")}`,
        },
      },
    ];
  } else if (params.mimeType === "application/pdf") {
    const pdfText = await extractPdfText(params.buffer);
    content = `استخرج بيانات الشركة من النص المستخرج من ملف PDF بدقة وبصيغة JSON. حافظ على الأرقام العربية بعد تحويلها إلى أرقام غربية ولا تخمّن النص غير الواضح:\n\n${pdfText}`;
  } else {
    throw new Error(`Unsupported OpenRouter OCR input type: ${params.mimeType}`);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), OPENROUTER_TIMEOUT_MS);
  try {
    let response: Response;
    try {
      response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        signal: controller.signal,
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            { role: "user", content },
          ],
          temperature: 0.1,
          max_tokens: 8192,
          response_format: { type: "json_object" },
        }),
      });
    } catch (error) {
      logModelFailure(params.failures, {
        provider: "openrouter",
        model,
        status: null,
        reason: error instanceof Error ? error.message : "request failed",
      });
      throw new Error("تعذر الاتصال بمزود القراءة الاحتياطي OpenRouter.");
    }

    if (!response.ok) {
      const detail = await responseErrorDetail(response);
      logModelFailure(params.failures, {
        provider: "openrouter",
        model,
        status: response.status,
        reason: statusReason(response.status, detail),
      });
      throw new Error(`فشل نموذج OpenRouter (HTTP ${response.status}).`);
    }

    let payload: {
      choices?: Array<{ message?: { content?: string | Array<{ type?: string; text?: string }> } }>;
    };
    try {
      payload = await response.json();
    } catch {
      logModelFailure(params.failures, {
        provider: "openrouter",
        model,
        status: response.status,
        reason: "invalid JSON response",
      });
      throw new Error("أعاد OpenRouter استجابة غير صالحة بصيغة JSON.");
    }

    const messageContent = payload.choices?.[0]?.message?.content;
    const rawText = typeof messageContent === "string"
      ? messageContent
      : messageContent?.map((part) => part.text || "").join("") || "";
    const data = await parseAndValidateOutput(rawText, "openrouter", model, response.status, params.failures);
    if (!data) {
      throw new Error("لم يُرجع نموذج OpenRouter بيانات JSON صالحة.");
    }

    return { data, modeUsed: "gemini-cloud", modelUsed: model };
  } finally {
    clearTimeout(timeout);
  }
}

function allFailuresHaveStatus(failures: ModelAttemptFailure[], status: number): boolean {
  return failures.length > 0 && failures.every((failure) => failure.status === status);
}

function finalFailureMessage(failures: ModelAttemptFailure[], lastError?: Error): string {
  if (allFailuresHaveStatus(failures, 429)) return GEMINI_QUOTA_MESSAGE;
  if (allFailuresHaveStatus(failures, 503)) return GEMINI_BUSY_MESSAGE;
  return lastError?.message || "تعذر استخراج بيانات JSON صالحة من نماذج القراءة المتاحة.";
}

async function extractWithGemini(params: {
  buffer: Buffer;
  mimeType: string;
}): Promise<{ data: ExtractedCompanyData; modeUsed: "gemini-cloud"; modelUsed: string }> {
  const apiKeys = configuredGeminiApiKeys();
  const isDocx = params.mimeType === DOCX_MIME_TYPE;
  const docxText = isDocx ? await extractDocxText(params.buffer) : undefined;
  const userParts = docxText
    ? [{ text: `استخرج بيانات الشركة من النص المستخرج من ملف Word بدقة وبصيغة JSON:\n\n${docxText}` }]
    : [
        {
          text: "افحص كل صفحات السجل التجاري أو عقد التأسيس المرفق (صورة أو PDF) من أعلى إلى أسفل، واستخرج كل البيانات المقروءة بدقة حتى لو كانت باهتة أو مائلة أو مختومة، بصيغة JSON. لا تخمّن الأرقام غير المقروءة.",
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

  const failures: ModelAttemptFailure[] = [];
  let lastModelError: Error | undefined;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), GEMINI_ATTEMPT_WINDOW_MS);

  try {
    for (const apiKey of apiKeys) {
      if (controller.signal.aborted) break;
      const availableModels = await getAvailableGeminiModels(apiKey, controller.signal, failures);
      if (!availableModels) continue;

      const modelsToTry = prioritizeStrongModels(availableModels);
      if (modelsToTry.length === 0) {
        logModelFailure(failures, {
          provider: "gemini",
          model: "models:list",
          status: 200,
          reason: "no eligible strong model supports generateContent",
        });
        lastModelError = new Error("لم يعثر Gemini API على نموذج قوي متاح يدعم generateContent.");
        continue;
      }

      for (const currentModel of modelsToTry) {
        if (controller.signal.aborted) break;
        const requestModel = () => fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(currentModel)}:generateContent`,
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

        let response: Response;
        try {
          response = await requestModel();
        } catch (error) {
          const reason = error instanceof Error ? error.message : "request failed";
          logModelFailure(failures, {
            provider: "gemini",
            model: currentModel,
            status: null,
            reason,
          });
          lastModelError = new Error(`تعذر الاتصال بنموذج Gemini ${currentModel}.`);
          if (controller.signal.aborted) break;
          continue;
        }

        if (response.status === 429) {
          const detail = await responseErrorDetail(response);
          logModelFailure(failures, {
            provider: "gemini",
            model: currentModel,
            status: response.status,
            reason: statusReason(response.status, detail),
          });
          lastModelError = new Error(`فشل نموذج Gemini (HTTP ${response.status}).`);
          continue;
        }

        if (response.status === 503) {
          const detail = await responseErrorDetail(response);
          logModelFailure(failures, {
            provider: "gemini",
            model: currentModel,
            status: response.status,
            reason: statusReason(response.status, detail),
          });
          await new Promise((resolve) => setTimeout(resolve, 800));
          if (controller.signal.aborted) break;
          try {
            response = await requestModel();
          } catch (error) {
            const reason = error instanceof Error ? error.message : "retry failed";
            logModelFailure(failures, {
              provider: "gemini",
              model: currentModel,
              status: null,
              reason: `503 retry: ${reason}`,
            });
            lastModelError = new Error(`تعذر إعادة الاتصال بنموذج Gemini ${currentModel}.`);
            continue;
          }
        }

        if (!response.ok) {
          const detail = await responseErrorDetail(response);
          logModelFailure(failures, {
            provider: "gemini",
            model: currentModel,
            status: response.status,
            reason: statusReason(response.status, detail),
          });
          lastModelError = new Error(`فشل الاتصال بنموذج Gemini (HTTP ${response.status}).`);
          continue;
        }

        let payload: {
          candidates?: Array<{
            finishReason?: string;
            content?: { parts?: Array<{ thought?: boolean; text?: string }> };
          }>;
        };
        try {
          payload = await response.json();
        } catch {
          logModelFailure(failures, {
            provider: "gemini",
            model: currentModel,
            status: response.status,
            reason: "invalid JSON response",
          });
          lastModelError = new Error("لم يُرجع نموذج الذكاء الاصطناعي استجابة JSON صالحة.");
          continue;
        }

        const candidate = payload.candidates?.[0];
        if (candidate?.finishReason === "MAX_TOKENS") {
          logModelFailure(failures, {
            provider: "gemini",
            model: currentModel,
            status: response.status,
            reason: "output truncated: MAX_TOKENS",
          });
          lastModelError = new Error("انتهى حد الإخراج قبل اكتمال بيانات JSON.");
          continue;
        }

        const rawText = candidate?.content?.parts
          ?.filter((part) => part.thought !== true && typeof part.text === "string")
          .map((part) => part.text)
          .join("") || "";
        const data = await parseAndValidateOutput(
          rawText,
          "gemini",
          currentModel,
          response.status,
          failures,
        );
        if (data) {
          return { data, modeUsed: "gemini-cloud", modelUsed: currentModel };
        }
        lastModelError = new Error("لم يُرجع نموذج الذكاء الاصطناعي بيانات JSON صالحة.");
      }
    }
  } finally {
    clearTimeout(timeout);
  }

  if (process.env.OPENROUTER_API_KEY?.trim()) {
    try {
      return await extractWithOpenRouter({
        ...params,
        docxText,
        failures,
      });
    } catch (error) {
      lastModelError = error instanceof Error ? error : new Error("تعذر استخدام مزود القراءة الاحتياطي.");
    }
  }

  if (apiKeys.length === 0 && !process.env.OPENROUTER_API_KEY?.trim()) {
    throw new Error("مفتاح GEMINI_API_KEY غير مضبوط في ملف .env.local. احصل عليه مجاناً من aistudio.google.com.");
  }
  throw new Error(finalFailureMessage(failures, lastModelError));
}

export async function extractCompanyWithLocalAI(params: {
  buffer: Buffer;
  mimeType: string;
}): Promise<{
  data: ExtractedCompanyData;
  modeUsed: "gemini-cloud" | "ollama-vision" | "ollama-text";
  modelUsed?: string;
}> {
  return extractWithGemini(params);
}
