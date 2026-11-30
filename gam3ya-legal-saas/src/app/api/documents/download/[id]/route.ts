import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedContext } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { downloadEncryptedObject } from "@/lib/security/r2";
import { decryptBuffer } from "@/lib/security/encryption";
import { recordAuditLog } from "@/lib/security/audit";
import { sanitizeFileName } from "@/lib/utils";

const IdSchema = z.string().uuid();

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const parsedId = IdSchema.safeParse(id);
    if (!parsedId.success) {
      return NextResponse.json({ error: "معرف المستند غير صالح." }, { status: 400 });
    }

    const auth = await getAuthenticatedContext();
    if (!auth) {
      return NextResponse.json({ error: "غير مصرح." }, { status: 401 });
    }

    const rate = await checkRateLimit("download", `${auth.profile.firm_id}:${auth.user.id}`);
    if (!rate.success) {
      return NextResponse.json({ error: "تجاوزت الحد المسموح للتحميل." }, { status: 429 });
    }

    // RLS يضمن تلقائياً أن المستند يتبع نفس المكتب (firm_id)
    const { data: doc, error } = await auth.supabase
      .from("documents")
      .select("id, firm_id, file_name, r2_object_key, encryption_iv, encryption_auth_tag")
      .eq("id", parsedId.data)
      .single();

    if (error || !doc) {
      return NextResponse.json({ error: "المستند غير موجود أو لا تملك صلاحية الوصول إليه." }, { status: 404 });
    }

    const encryptedBuffer = await downloadEncryptedObject(doc.r2_object_key);
    const decryptedBuffer = decryptBuffer(encryptedBuffer, doc.encryption_iv, doc.encryption_auth_tag);

    await recordAuditLog({
      supabase: auth.supabase,
      firmId: auth.profile.firm_id,
      userId: auth.user.id,
      action: "DOWNLOAD_DOC",
      entityType: "document",
      entityId: doc.id,
      details: { file_name: doc.file_name },
    });

    const safeName = sanitizeFileName(doc.file_name);
    const contentType = safeName.endsWith(".zip")
      ? "application/zip"
      : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

    return new NextResponse(new Uint8Array(decryptedBuffer), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(safeName)}`,
        "Cache-Control": "no-store, no-cache, must-revalidate, private",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json({ error: "فشل فك تشفير أو تحميل المستند." }, { status: 500 });
  }
}
