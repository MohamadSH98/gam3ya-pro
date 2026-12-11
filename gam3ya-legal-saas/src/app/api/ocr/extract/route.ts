import { NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { extractCompanyWithLocalAI } from "@/lib/ocr/local-ai";
import { recordAuditLog } from "@/lib/security/audit";

export const maxDuration = 60;

const DOCX_MIME_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10MB

export async function POST(request: Request) {
  try {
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

    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "يرجى إرفاق ملف سجل تجاري أو عقد تأسيس." }, { status: 400 });
    }

    const fileName = file.name.toLowerCase();
    const isOldWordDocument = fileName.endsWith(".doc") || file.type === "application/msword";
    if (isOldWordDocument) {
      return NextResponse.json(
        { error: "ملفات Word القديمة (.doc) غير مدعومة. يرجى حفظ الملف بصيغة .docx أو PDF ثم إعادة رفعه." },
        { status: 400 }
      );
    }

    const isDocx = fileName.endsWith(".docx") || file.type === DOCX_MIME_TYPE;
    const isPdf = file.type === "application/pdf" || fileName.endsWith(".pdf");
    const isImage = file.type.startsWith("image/");
    if (!isDocx && !isPdf && !isImage) {
      return NextResponse.json(
        { error: "نوع الملف غير مدعوم. المسموح: الصور وPDF وملفات Word بصيغة .docx." },
        { status: 400 }
      );
    }

    if (file.size === 0 || file.size > MAX_FILE_BYTES) {
      return NextResponse.json(
        { error: "حجم الملف يجب أن يكون أقل من 10 ميجابايت." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const extractedTextRaw = formData.get("extractedText");
    const preExtractedText = typeof extractedTextRaw === "string"
      ? extractedTextRaw.trim().slice(0, 100_000) || undefined
      : undefined;

    const { data, modeUsed, modelUsed } = await extractCompanyWithLocalAI({
      buffer,
      mimeType: isDocx ? DOCX_MIME_TYPE : isPdf ? "application/pdf" : file.type,
      preExtractedText,
    });

    await recordAuditLog({
      supabase: auth.supabase,
      firmId: auth.profile.firm_id,
      userId: auth.user.id,
      action: "OCR_EXTRACTED",
      entityType: "company",
      details: { file_name: file.name, mime_type: file.type, mode: modeUsed, model: modelUsed },
    });

    return NextResponse.json({ data, modeUsed, modelUsed }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    const message = err instanceof Error ? err.message : "تعذر قراءة المستند عبر الذكاء الاصطناعي المحلي.";
    console.error("[ocr] Extraction failed", { reason: message });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
