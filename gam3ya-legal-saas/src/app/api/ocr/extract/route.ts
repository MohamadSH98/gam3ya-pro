import { NextResponse } from "next/server";
import { getAuthenticatedContext } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { extractCompanyWithLocalAI } from "@/lib/ocr/local-ai";
import { recordAuditLog } from "@/lib/security/audit";

const ALLOWED_MIMES = new Set(["application/pdf", "image/jpeg", "image/png", "image/webp"]);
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

    if (!ALLOWED_MIMES.has(file.type)) {
      return NextResponse.json(
        { error: "نوع الملف غير مدعوم. المسموح فقط: PDF, JPG, PNG, WebP." },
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

    const { data, modeUsed } = await extractCompanyWithLocalAI({
      buffer,
      mimeType: file.type,
    });

    await recordAuditLog({
      supabase: auth.supabase,
      firmId: auth.profile.firm_id,
      userId: auth.user.id,
      action: "OCR_EXTRACTED",
      entityType: "company",
      details: { file_name: file.name, mime_type: file.type, mode: modeUsed },
    });

    return NextResponse.json({ data, modeUsed }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    const message = err instanceof Error ? err.message : "تعذر قراءة المستند عبر الذكاء الاصطناعي المحلي.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
