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

type GeminiModel = {
  name?: string;
  supportedGenerationMethods?: string[];
};

const EXCLUDED_GEMINI_MODEL_TYPES = /(lite|nano|8b|1\.5|2\.0|embedding|tts|image|audio|aqa|robotics)/i;
const GEMINI_BUSY_MESSAGE =
  "سيرفر القراءة الذكية مزدحم مؤقتاً، اضغط إعادة المحاولة بعد ثوانٍ قليلة أو أدخل البيانات يدوياً.";

function modelTier(name: string): number | undefined {
  if (/pro|carbon/i.test(name)) return 0;
  if (/hydrogen|argon/i.test(name)) return 1;
  if (/flash/i.test(name)) return 2;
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
}): Promise<{ data: ExtractedCompanyData; modeUsed: "gemini-cloud"; modelUsed: string }> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey.includes("your-gemini")) {
    throw new Error("مفتاح GEMINI_API_KEY غير مضبوط في ملف .env.local. احصل عليه مجاناً من aistudio.google.com.");
  }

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

    const availableModels = await getAvailableGeminiModels(apiKey, controller.signal);
    const modelsToTry = prioritizeStrongModels(availableModels).slice(0, 4);
    if (modelsToTry.length === 0) {
      throw new Error("لم يعثر Gemini API على نموذج قوي متاح يدعم generateContent.");
    }

    const failureStatuses: number[] = [];
    let lastModelError: Error | undefined;

    for (const currentModel of modelsToTry) {
      let res = await requestModel(currentModel);
      if (res.status === 429 || res.status === 503) {
        await new Promise((resolve) => setTimeout(resolve, 1500));
        res = await requestModel(currentModel);
      }

      if (!res.ok) {
        failureStatuses.push(res.status);
        lastModelError = new Error(`فشل الاتصال بنموذج Gemini (HTTP ${res.status}).`);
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
            return { data: validated, modeUsed: "gemini-cloud", modelUsed: currentModel };
          } catch (error) {
            lastModelError =
              error instanceof Error ? error : new Error("لم يُرجع نموذج الذكاء الاصطناعي بيانات JSON صالحة.");
          }
        }
      }

    }

    if (
      failureStatuses.length === modelsToTry.length &&
      failureStatuses.every((status) => status === 429 || status === 503)
    ) {
      throw new Error(GEMINI_BUSY_MESSAGE);
    }
    if (lastModelError) throw lastModelError;
    throw new Error("تعذر استخراج بيانات JSON صالحة من نماذج Gemini القوية.");
  } finally {
    clearTimeout(timeout);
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
