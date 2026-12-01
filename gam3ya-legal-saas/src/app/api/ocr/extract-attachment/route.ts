import { NextResponse } from "next/server";
import { z } from "zod";
import { parseEgyptianNationalId } from "@/lib/legal/arabic-grammar";
import { generateStructuredJsonWithGemini } from "@/lib/ocr/local-ai";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { getAuthenticatedContext } from "@/lib/supabase/server";

export const maxDuration = 60;

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const IdAttachmentSchema = z.object({
  fullName: z.string().max(250).default(""),
  nationalIdOrPassport: z.string().max(100).default(""),
  nationality: z.string().max(100).default(""),
  address: z.string().max(500).default(""),
  birthDate: z.string().max(30).default(""),
  gender: z.enum(["male", "female"]).default("male"),
  isMinor: z.boolean().default(false),
}).strict();
const LeaseAttachmentSchema = z.object({
  propertyAddress: z.string().max(1000).default(""),
  contractDate: z.string().max(30).default(""),
  ownerOrLandlordName: z.string().max(250).default(""),
}).strict();

function normalizeDigits(value: string) {
  return value
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)));
}

export async function POST(request: Request) {
  const auth = await getAuthenticatedContext();
  if (!auth) {
    return NextResponse.json({ error: "غير مصرح. يرجى تسجيل الدخول أولاً." }, { status: 401 });
  }

  const rate = await checkRateLimit("ocr", `${auth.profile.firm_id}:${auth.user.id}`);
  if (!rate.success) {
    return NextResponse.json(
      { error: "تجاوزت الحد المسموح لقراءة المستندات. يرجى المحاولة بعد دقائق." },
      { status: 429 }
    );
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const docType = formData.get("docType");
    if (!(file instanceof File) || (docType !== "id_card" && docType !== "lease")) {
      return NextResponse.json({ error: "يرجى اختيار نوع المستند وإرفاق صورة أو PDF." }, { status: 400 });
    }

    const fileName = file.name.toLowerCase();
    const mimeType = file.type || (fileName.endsWith(".pdf") ? "application/pdf" : "");
    const isPdf = mimeType === "application/pdf" || fileName.endsWith(".pdf");
    const isImage = mimeType.startsWith("image/");
    if (!isPdf && !isImage) {
      return NextResponse.json({ error: "الملفات المدعومة هي الصور وPDF فقط." }, { status: 400 });
    }
    if (file.size === 0 || file.size > MAX_FILE_BYTES) {
      return NextResponse.json({ error: "حجم الملف يجب أن يكون أقل من 10 ميجابايت." }, { status: 400 });
    }

    const result = await generateStructuredJsonWithGemini({
      systemPrompt: docType === "id_card"
        ? `استخرج البيانات الظاهرة فقط من بطاقة رقم قومي مصرية أو جواز سفر. أعد JSON فقط بهذه المفاتيح بالضبط: fullName, nationalIdOrPassport, nationality, address, birthDate, gender, isMinor. لا تخمّن البيانات غير الواضحة؛ استخدم سلسلة فارغة. الأرقام العربية الهندية تحول إلى 0-9. gender يساوي male أو female، وisMinor قيمة منطقية إذا أمكن استنتاجه من تاريخ الميلاد. لا تضف أي شرح أو مفاتيح أخرى.`
        : `استخرج بيانات عقد الإيجار أو التمليك الظاهرة فقط. أعد JSON فقط بهذه المفاتيح بالضبط: propertyAddress, contractDate, ownerOrLandlordName. استخرج العنوان المصري كاملاً إن كان ظاهراً (رقم المبنى، الشارع، الحي/القسم، والمحافظة) دون استكمال أو اختراع أي جزء. التاريخ بصيغة YYYY-MM-DD إن أمكن وإلا اتركه فارغاً. لا تضف أي شرح أو مفاتيح أخرى.`,
      userPrompt: docType === "id_card"
        ? "اقرأ المستند المرفق وأعد حقول الهوية المحددة فقط."
        : "اقرأ عقد الإيجار أو التمليك المرفق وأعد حقول العقار المحددة فقط.",
      buffer: Buffer.from(await file.arrayBuffer()),
      mimeType: isPdf ? "application/pdf" : mimeType,
      maxOutputTokens: 1200,
    });

    if (docType === "id_card") {
      const parsed = IdAttachmentSchema.safeParse(result.data);
      if (!parsed.success) {
        return NextResponse.json({ error: "تعذر قراءة حقول الهوية بوضوح. أعد تصوير المستند." }, { status: 502 });
      }
      const data = parsed.data;
      const normalizedId = normalizeDigits(data.nationalIdOrPassport).replace(/\D/g, "");
      const nationalIdDetails = normalizedId.length === 14
        ? parseEgyptianNationalId(normalizedId)
        : null;
      return NextResponse.json({
        data: {
          ...data,
          nationalIdOrPassport: normalizeDigits(data.nationalIdOrPassport),
          ...(nationalIdDetails
            ? {
                nationality: "مصري",
                gender: nationalIdDetails.gender,
                isMinor: nationalIdDetails.isMinor,
              }
            : {}),
        },
        modelUsed: result.modelUsed,
      }, { headers: { "Cache-Control": "no-store" } });
    }

    const parsed = LeaseAttachmentSchema.safeParse(result.data);
    if (!parsed.success) {
      return NextResponse.json({ error: "تعذر قراءة بيانات عقد العقار بوضوح. أعد تصوير المستند." }, { status: 502 });
    }
    return NextResponse.json(
      { data: parsed.data, modelUsed: result.modelUsed },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "تعذرت قراءة المستند المرفق.";
    console.error("[ocr/extract-attachment] Extraction failed", { reason: message });
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
