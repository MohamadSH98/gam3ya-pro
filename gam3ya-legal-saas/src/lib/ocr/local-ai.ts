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

const GEMINI_FALLBACK_MODEL_IDS = ["gemini-2.5-flash", "gemini-2.5-pro"] as const;
const EXCLUDED_GEMINI_MODEL_TYPES =
  /(lite|nano|8b|embedding|tts|image|audio|aqa|robotics|veo|imagen|live|learnlm|gemma|1\.0|1\.5|2\.0)/i;
const GEMINI_LIST_TIMEOUT_MS = 10_000;
const GEMINI_MODEL_TIMEOUT_MS = 40_000;
const GEMINI_TOTAL_TIMEOUT_MS = 50_000;
const MAX_DISTINCT_GEMINI_MODELS = 3;
const OPENROUTER_TIMEOUT_MS = 12_000;

function modelTier(name: string): number | undefined {
  if (/(?:^|-)flash(?:-|$)/i.test(name)) return 0;
  if (/(?:^|-)pro(?:-|$)/i.test(name)) return 1;
  return undefined;
}

function isUnstableModel(name: string): boolean {
  return /(?:^|[-_])(?:exp|preview)(?:$|[-_])/i.test(name);
}

function compareModelVersions(a: string, b: string): number {
  const aVersions = a.match(/\d+(?:\.\d+)*/g)?.flatMap((version) => version.split(".").map(Number)) || [];
  const bVersions = b.match(/\d+(?:\.\d+)*/g)?.flatMap((version) => version.split(".").map(Number)) || [];
  const length = Math.max(aVersions.length, bVersions.length);
  for (let index = 0; index < length; index += 1) {
    const difference = (bVersions[index] || 0) - (aVersions[index] || 0);
    if (difference) return difference;
  }
  return a.localeCompare(b);
}

function prioritizeStrongModels(models: GeminiModel[]): string[] {
  const eligible = models.flatMap((model) => {
    const modelId = model.name?.replace(/^models\//, "").trim() || "";
    const tier = modelTier(modelId);
    if (
      !modelId ||
      tier === undefined ||
      EXCLUDED_GEMINI_MODEL_TYPES.test(modelId) ||
      !model.supportedGenerationMethods?.includes("generateContent")
    ) {
      return [];
    }
    return [{ modelId, tier }];
  });

  return [...new Map(
    eligible
      .sort((a, b) =>
        a.tier - b.tier ||
        Number(isUnstableModel(a.modelId)) - Number(isUnstableModel(b.modelId)) ||
        compareModelVersions(a.modelId, b.modelId)
      )
      .map(({ modelId }) => [modelId.toLowerCase(), modelId])
  ).values()];
}

type ModelAttemptFailure = {
  provider: "gemini" | "openrouter";
  modelId: string;
  status: number | null;
  reason: string;
  responseBodySnippet: string;
  timedOut?: boolean;
};

function logModelFailure(
  failures: ModelAttemptFailure[],
  failure: ModelAttemptFailure,
) {
  failures.push(failure);
  console.error("[ocr] Model request failed", {
    provider: failure.provider,
    modelId: failure.modelId,
    status: failure.status,
    responseBodySnippet: failure.responseBodySnippet,
    reason: failure.reason,
  });
}

function statusReason(status: number, detail?: string): string {
  const category =
    status === 400 ? "bad request or unsupported document"
      : status === 401 || status === 403 ? "invalid API key or permission denied"
        : status === 404 ? "model not found"
          : status === 429 ? "quota/rate limit"
            : status === 500 ? "Gemini server error"
              : status === 503 ? "temporarily overloaded"
                : `HTTP ${status}`;
  const shortDetail = detail?.replace(/\s+/g, " ").trim().slice(0, 220);
  return shortDetail ? `${category}: ${shortDetail}` : category;
}

function responseReason(body: string): string {
  if (!body) return "empty response body";
  try {
    const payload = JSON.parse(body) as { error?: { message?: string }; message?: string };
    return payload.error?.message || payload.message || body;
  } catch {
    return body;
  }
}

function responseBodySnippet(body: string): string {
  return body.replace(/\s+/g, " ").trim().slice(0, 500) || "(empty response body)";
}

async function readResponseBody(response: Response): Promise<string> {
  try {
    return await response.text();
  } catch (error) {
    return error instanceof Error ? `Unable to read response body: ${error.message}` : "Unable to read response body";
  }
}

function createTimeoutSignal(parentSignal: AbortSignal, timeoutMs: number) {
  const controller = new AbortController();
  let timedOut = false;
  const onParentAbort = () => controller.abort(parentSignal.reason);
  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort(new Error("Timeout"));
  }, timeoutMs);

  if (parentSignal.aborted) onParentAbort();
  else parentSignal.addEventListener("abort", onParentAbort, { once: true });

  return {
    signal: controller.signal,
    timedOut: () => timedOut || parentSignal.aborted,
    dispose: () => {
      clearTimeout(timeout);
      parentSignal.removeEventListener("abort", onParentAbort);
    },
  };
}

function failureMessage(failure: ModelAttemptFailure): string {
  const modelText = `النموذج: ${failure.modelId}`;
  let message: string;
  if (failure.timedOut) message = "انتهت مهلة قراءة الملف (Timeout)";
  else if (failure.provider === "openrouter") message = `فشل مزود القراءة الاحتياطي (${failure.status ?? "Timeout"})`;
  else if (failure.status === 401 || failure.status === 403) message = `مفتاح Gemini غير صالح (${failure.status})`;
  else if (failure.status === 429) message = "تم استهلاك حد القراءة المجاني (429)";
  else if (failure.status === 404) message = "النموذج غير متاح (404)";
  else if (failure.status === 503) message = "السيرفر مزدحم (503)";
  else if (failure.status === 500) message = "خطأ مؤقت في سيرفر Gemini (500)";
  else if (failure.status === 400) message = "بيانات الملف أو الطلب غير مقبولة (400)";
  else if (failure.status !== null) message = `فشل Gemini (${failure.status})`;
  else message = "تعذر الاتصال بنموذج Gemini";

  return `${message} — ${modelText} — السبب: ${failure.reason}`;
}

function isRetryableStatus(status: number): boolean {
  return status === 404 || status === 429 || status === 500 || status === 503;
}

type ModelListResult =
  | { models: GeminiModel[]; failure?: undefined; fatal?: false }
  | { models?: undefined; failure: ModelAttemptFailure; fatal: boolean };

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
  parentSignal: AbortSignal,
  failures: ModelAttemptFailure[],
): Promise<ModelListResult> {
  const request = createTimeoutSignal(parentSignal, GEMINI_LIST_TIMEOUT_MS);
  let response: Response;
  let body: string;
  try {
    response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`,
      { signal: request.signal }
    );
    body = await readResponseBody(response);
    if (request.timedOut()) throw new Error("ListModels response timed out");
  } catch (error) {
    const timedOut = request.timedOut();
    const failure: ModelAttemptFailure = {
      provider: "gemini",
      modelId: "models:list",
      status: null,
      reason: timedOut
        ? `ListModels timed out after ${GEMINI_LIST_TIMEOUT_MS} ms`
        : error instanceof Error ? error.message : "ListModels request failed",
      responseBodySnippet: "(no HTTP response)",
      timedOut,
    };
    logModelFailure(failures, failure);
    return { failure, fatal: parentSignal.aborted };
  } finally {
    request.dispose();
  }

  const snippet = responseBodySnippet(body);
  if (!response.ok) {
    const failure: ModelAttemptFailure = {
      provider: "gemini",
      modelId: "models:list",
      status: response.status,
      reason: statusReason(response.status, responseReason(body)),
      responseBodySnippet: snippet,
    };
    logModelFailure(failures, failure);
    return {
      failure,
      fatal: response.status === 400 || response.status === 401 || response.status === 403,
    };
  }

  try {
    const payload = JSON.parse(body) as { models?: GeminiModel[] };
    if (!Array.isArray(payload.models)) {
      throw new Error("models list missing");
    }
    return { models: payload.models };
  } catch {
    const failure: ModelAttemptFailure = {
      provider: "gemini",
      modelId: "models:list",
      status: response.status,
      reason: "ListModels returned invalid JSON or a missing models array",
      responseBodySnippet: snippet,
    };
    logModelFailure(failures, failure);
    return { failure, fatal: false };
  }
}

async function parseAndValidateOutput(
  rawText: string,
  provider: ModelAttemptFailure["provider"],
  modelId: string,
  status: number,
  failures: ModelAttemptFailure[],
  bodySnippet: string,
): Promise<ExtractedCompanyData> {
  try {
    return ExtractedCompanySchema.parse(parseStrictJsonFromLlm(rawText));
  } catch {
    const failure: ModelAttemptFailure = {
      provider,
      modelId,
      status,
      reason: "invalid JSON output or schema",
      responseBodySnippet: bodySnippet,
    };
    logModelFailure(failures, failure);
    throw new Error(failureMessage(failure));
  }
}

async function extractWithOpenRouter(params: {
  buffer: Buffer;
  mimeType: string;
  docxText?: string;
  failures: ModelAttemptFailure[];
  parentSignal: AbortSignal;
  remainingMs: number;
}): Promise<{ data: ExtractedCompanyData; modeUsed: "gemini-cloud"; modelUsed: string }> {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("OPENROUTER_API_KEY is not configured.");
  }

  const model = process.env.OPENROUTER_MODEL?.trim();
  if (!model) {
    throw new Error("OPENROUTER_MODEL must be set to enable the OpenRouter fallback.");
  }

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

  const request = createTimeoutSignal(
    params.parentSignal,
    Math.min(OPENROUTER_TIMEOUT_MS, params.remainingMs)
  );
  try {
    let response: Response;
    try {
      response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        signal: request.signal,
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
      const timedOut = request.timedOut();
      const failure: ModelAttemptFailure = {
        provider: "openrouter",
        modelId: model,
        status: null,
        reason: timedOut
          ? `request timed out after ${OPENROUTER_TIMEOUT_MS} ms`
          : error instanceof Error ? error.message : "request failed",
        responseBodySnippet: "(no HTTP response)",
        timedOut,
      };
      logModelFailure(params.failures, failure);
      throw new Error(failureMessage(failure));
    }

    const responseText = await readResponseBody(response);
    if (request.timedOut()) {
      const failure: ModelAttemptFailure = {
        provider: "openrouter",
        modelId: model,
        status: response.status,
        reason: `request timed out after ${OPENROUTER_TIMEOUT_MS} ms`,
        responseBodySnippet: responseBodySnippet(responseText),
        timedOut: true,
      };
      logModelFailure(params.failures, failure);
      throw new Error(failureMessage(failure));
    }
    const snippet = responseBodySnippet(responseText);
    if (!response.ok) {
      const failure: ModelAttemptFailure = {
        provider: "openrouter",
        modelId: model,
        status: response.status,
        reason: statusReason(response.status, responseReason(responseText)),
        responseBodySnippet: snippet,
      };
      logModelFailure(params.failures, failure);
      throw new Error(failureMessage(failure));
    }

    let payload: {
      choices?: Array<{ message?: { content?: string | Array<{ type?: string; text?: string }> } }>;
    };
    try {
      payload = JSON.parse(responseText);
    } catch {
      const failure: ModelAttemptFailure = {
        provider: "openrouter",
        modelId: model,
        status: response.status,
        reason: "invalid JSON response",
        responseBodySnippet: snippet,
      };
      logModelFailure(params.failures, failure);
      throw new Error(failureMessage(failure));
    }

    const messageContent = payload.choices?.[0]?.message?.content;
    const rawText = typeof messageContent === "string"
      ? messageContent
      : messageContent?.map((part) => part.text || "").join("") || "";
    const data = await parseAndValidateOutput(rawText, "openrouter", model, response.status, params.failures, snippet);

    return { data, modeUsed: "gemini-cloud", modelUsed: model };
  } finally {
    request.dispose();
  }
}

async function extractWithGemini(params: {
  buffer: Buffer;
  mimeType: string;
}): Promise<{ data: ExtractedCompanyData; modeUsed: "gemini-cloud"; modelUsed: string }> {
  const apiKeys = configuredGeminiApiKeys();
  const failures: ModelAttemptFailure[] = [];
  let lastFailure: ModelAttemptFailure | undefined;
  const controller = new AbortController();
  const totalTimeout = setTimeout(
    () => controller.abort(new Error("Total OCR timeout")),
    GEMINI_TOTAL_TIMEOUT_MS
  );
  const deadline = Date.now() + GEMINI_TOTAL_TIMEOUT_MS;

  try {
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
    const distinctModelIds = new Set<string>();

    for (const apiKey of apiKeys) {
      if (controller.signal.aborted) break;
      const result = await getAvailableGeminiModels(apiKey, controller.signal, failures);
      let modelsToTry: string[];
      if (result.failure) {
        lastFailure = result.failure;
        if (result.fatal) throw new Error(failureMessage(result.failure));
        modelsToTry = [...GEMINI_FALLBACK_MODEL_IDS];
      } else {
        modelsToTry = prioritizeStrongModels(result.models);
      }

      if (modelsToTry.length === 0) {
        const failure: ModelAttemptFailure = {
          provider: "gemini",
          modelId: "models:list",
          status: 200,
          reason: "no eligible strong model supports generateContent",
          responseBodySnippet: "(ListModels returned no eligible OCR model)",
        };
        logModelFailure(failures, failure);
        lastFailure = failure;
        continue;
      }

      for (const modelId of modelsToTry) {
        if (controller.signal.aborted) break;
        if (!distinctModelIds.has(modelId.toLowerCase())) {
          if (distinctModelIds.size >= MAX_DISTINCT_GEMINI_MODELS) continue;
          distinctModelIds.add(modelId.toLowerCase());
        }

        const request = createTimeoutSignal(controller.signal, GEMINI_MODEL_TIMEOUT_MS);
        let response: Response;
        let responseText: string;
        try {
          response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${modelId}:generateContent`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "x-goog-api-key": apiKey,
              },
              signal: request.signal,
              body,
            }
          );
          responseText = await readResponseBody(response);
          if (request.timedOut()) throw new Error("Gemini response timed out");
        } catch (error) {
          const timedOut = request.timedOut();
          const failure: ModelAttemptFailure = {
            provider: "gemini",
            modelId,
            status: null,
            reason: timedOut
              ? `request timed out after ${GEMINI_MODEL_TIMEOUT_MS} ms`
              : error instanceof Error ? error.message : "request failed",
            responseBodySnippet: "(no HTTP response)",
            timedOut,
          };
          logModelFailure(failures, failure);
          lastFailure = failure;
          if (!timedOut) throw new Error(failureMessage(failure));
          if (controller.signal.aborted) break;
          continue;
        } finally {
          request.dispose();
        }

        const snippet = responseBodySnippet(responseText);
        if (!response.ok) {
          const failure: ModelAttemptFailure = {
            provider: "gemini",
            modelId,
            status: response.status,
            reason: statusReason(response.status, responseReason(responseText)),
            responseBodySnippet: snippet,
          };
          logModelFailure(failures, failure);
          lastFailure = failure;
          if (!isRetryableStatus(response.status)) throw new Error(failureMessage(failure));
          continue;
        }

        let payload: {
          candidates?: Array<{
            finishReason?: string;
            content?: { parts?: Array<{ thought?: boolean; text?: string }> };
          }>;
        };
        try {
          payload = JSON.parse(responseText);
        } catch {
          const failure: ModelAttemptFailure = {
            provider: "gemini",
            modelId,
            status: response.status,
            reason: "invalid JSON response",
            responseBodySnippet: snippet,
          };
          logModelFailure(failures, failure);
          throw new Error(failureMessage(failure));
        }

        const candidate = payload.candidates?.[0];
        if (candidate?.finishReason === "MAX_TOKENS") {
          const failure: ModelAttemptFailure = {
            provider: "gemini",
            modelId,
            status: response.status,
            reason: "output truncated: MAX_TOKENS",
            responseBodySnippet: snippet,
          };
          logModelFailure(failures, failure);
          throw new Error(failureMessage(failure));
        }

        const rawText = candidate?.content?.parts
          ?.filter((part) => part.thought !== true && typeof part.text === "string")
          .map((part) => part.text)
          .join("") || "";
        const data = await parseAndValidateOutput(
          rawText,
          "gemini",
          modelId,
          response.status,
          failures,
          snippet,
        );
        return { data, modeUsed: "gemini-cloud", modelUsed: modelId };
      }
    }

    if (
      !controller.signal.aborted &&
      process.env.OPENROUTER_API_KEY?.trim() &&
      process.env.OPENROUTER_MODEL?.trim() &&
      deadline > Date.now()
    ) {
      return await extractWithOpenRouter({
        ...params,
        failures,
        parentSignal: controller.signal,
        remainingMs: deadline - Date.now(),
      });
    }

    if (apiKeys.length === 0 && !process.env.OPENROUTER_API_KEY?.trim()) {
      throw new Error("مفتاح GEMINI_API_KEY غير مضبوط في ملف .env.local. احصل عليه مجاناً من aistudio.google.com.");
    }

    if (apiKeys.length === 0 && process.env.OPENROUTER_API_KEY?.trim() && !process.env.OPENROUTER_MODEL?.trim()) {
      throw new Error("يجب ضبط OPENROUTER_MODEL لتفعيل مزود القراءة الاحتياطي.");
    }

    if (controller.signal.aborted) {
      const timedOutFailure: ModelAttemptFailure = {
        provider: "gemini",
        modelId: lastFailure?.modelId || "models:list",
        status: lastFailure?.status ?? null,
        reason: `total OCR request timed out after ${GEMINI_TOTAL_TIMEOUT_MS} ms`,
        responseBodySnippet: lastFailure?.responseBodySnippet || "(no response before total timeout)",
        timedOut: true,
      };
      logModelFailure(failures, timedOutFailure);
      lastFailure = timedOutFailure;
    }

    if (lastFailure) throw new Error(failureMessage(lastFailure));
    throw new Error("لم يعثر Gemini API على نموذج قوي متاح يدعم generateContent — النموذج: models:list");
  } finally {
    clearTimeout(totalTimeout);
  }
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

export async function generateStructuredJsonWithGemini(params: {
  systemPrompt: string;
  userPrompt: string;
  buffer?: Buffer;
  mimeType?: string;
  maxOutputTokens?: number;
}): Promise<{ data: unknown; modelUsed: string }> {
  const apiKeys = configuredGeminiApiKeys();
  if (apiKeys.length === 0) {
    throw new Error("مفتاح GEMINI_API_KEY غير مضبوط في إعدادات الخادم.");
  }

  const failures: ModelAttemptFailure[] = [];
  const controller = new AbortController();
  const totalTimeout = setTimeout(
    () => controller.abort(new Error("Total structured request timeout")),
    GEMINI_TOTAL_TIMEOUT_MS
  );
  const distinctModelIds = new Set<string>();
  let lastFailure: ModelAttemptFailure | undefined;

  try {
    const parts: Array<{ text: string } | { inline_data: { mime_type: string; data: string } }> = [
      { text: params.userPrompt },
    ];
    if (params.buffer && params.mimeType) {
      parts.push({
        inline_data: {
          mime_type: params.mimeType,
          data: params.buffer.toString("base64"),
        },
      });
    }

    const body = JSON.stringify({
      system_instruction: { parts: [{ text: params.systemPrompt }] },
      contents: [{ role: "user", parts }],
      generationConfig: {
        temperature: 0.1,
        maxOutputTokens: params.maxOutputTokens || 2048,
        responseMimeType: "application/json",
      },
    });

    for (const apiKey of apiKeys) {
      if (controller.signal.aborted) break;
      const result = await getAvailableGeminiModels(apiKey, controller.signal, failures);
      const modelsToTry = result.failure
        ? [...GEMINI_FALLBACK_MODEL_IDS]
        : prioritizeStrongModels(result.models);
      if (result.failure) {
        lastFailure = result.failure;
        if (result.fatal) throw new Error(failureMessage(result.failure));
      }

      if (modelsToTry.length === 0) {
        lastFailure = {
          provider: "gemini",
          modelId: "models:list",
          status: 200,
          reason: "no eligible strong model supports generateContent",
          responseBodySnippet: "(ListModels returned no eligible model)",
        };
        logModelFailure(failures, lastFailure);
        continue;
      }

      for (const modelId of modelsToTry) {
        if (controller.signal.aborted) break;
        if (!distinctModelIds.has(modelId.toLowerCase())) {
          if (distinctModelIds.size >= MAX_DISTINCT_GEMINI_MODELS) continue;
          distinctModelIds.add(modelId.toLowerCase());
        }

        const request = createTimeoutSignal(controller.signal, GEMINI_MODEL_TIMEOUT_MS);
        let response: Response;
        let responseText: string;
        try {
          response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${modelId}:generateContent`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "x-goog-api-key": apiKey,
              },
              signal: request.signal,
              body,
            }
          );
          responseText = await readResponseBody(response);
          if (request.timedOut()) throw new Error("Gemini response timed out");
        } catch (error) {
          const timedOut = request.timedOut();
          lastFailure = {
            provider: "gemini",
            modelId,
            status: null,
            reason: timedOut
              ? `request timed out after ${GEMINI_MODEL_TIMEOUT_MS} ms`
              : error instanceof Error ? error.message : "request failed",
            responseBodySnippet: "(no HTTP response)",
            timedOut,
          };
          logModelFailure(failures, lastFailure);
          if (!timedOut) throw new Error(failureMessage(lastFailure));
          continue;
        } finally {
          request.dispose();
        }

        const snippet = responseBodySnippet(responseText);
        if (!response.ok) {
          lastFailure = {
            provider: "gemini",
            modelId,
            status: response.status,
            reason: statusReason(response.status, responseReason(responseText)),
            responseBodySnippet: snippet,
          };
          logModelFailure(failures, lastFailure);
          if (!isRetryableStatus(response.status)) throw new Error(failureMessage(lastFailure));
          continue;
        }

        let payload: {
          candidates?: Array<{
            finishReason?: string;
            content?: { parts?: Array<{ thought?: boolean; text?: string }> };
          }>;
        };
        try {
          payload = JSON.parse(responseText);
        } catch {
          lastFailure = {
            provider: "gemini",
            modelId,
            status: response.status,
            reason: "invalid JSON response",
            responseBodySnippet: snippet,
          };
          logModelFailure(failures, lastFailure);
          throw new Error(failureMessage(lastFailure));
        }

        const candidate = payload.candidates?.[0];
        if (candidate?.finishReason === "MAX_TOKENS") {
          lastFailure = {
            provider: "gemini",
            modelId,
            status: response.status,
            reason: "output truncated: MAX_TOKENS",
            responseBodySnippet: snippet,
          };
          logModelFailure(failures, lastFailure);
          throw new Error(failureMessage(lastFailure));
        }

        const rawText = candidate?.content?.parts
          ?.filter((part) => part.thought !== true && typeof part.text === "string")
          .map((part) => part.text)
          .join("") || "";
        try {
          return { data: parseStrictJsonFromLlm(rawText), modelUsed: modelId };
        } catch (error) {
          lastFailure = {
            provider: "gemini",
            modelId,
            status: response.status,
            reason: error instanceof Error ? error.message : "invalid JSON output",
            responseBodySnippet: snippet,
          };
          logModelFailure(failures, lastFailure);
          throw new Error(failureMessage(lastFailure));
        }
      }
    }

    if (lastFailure) throw new Error(failureMessage(lastFailure));
    throw new Error("لم يعثر Gemini API على نموذج متاح يدعم generateContent.");
  } finally {
    clearTimeout(totalTimeout);
  }
}
