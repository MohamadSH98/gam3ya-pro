import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { decryptBuffer, hashToken } from "@/lib/security/encryption";
import { downloadEncryptedObject } from "@/lib/security/r2";
import { sanitizeFileName } from "@/lib/utils";

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    if (!token || token.length < 20 || token.length > 128) {
      return NextResponse.json({ error: "رابط التحميل غير صالح." }, { status: 400 });
    }

    const hdrs = await headers();
    const ip = hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    const rate = await checkRateLimit("download", `share:${ip}`);
    if (!rate.success) {
      return NextResponse.json({ error: "تجاوزت الحد المسموح للتحميل." }, { status: 429 });
    }

    const supabase = createServiceRoleClient();
    const tokenHash = hashToken(token);

    const { data, error } = await supabase.rpc("consume_download_token", {
      p_token_hash: tokenHash,
    });

    const row = Array.isArray(data) ? data[0] : data;
    if (error || !row) {
      return NextResponse.json(
        { error: "انتهت صلاحية رابط التحميل أو تم استنفاد عدد مرات التحميل المسموح بها." },
        { status: 410 }
      );
    }

    const encryptedBuffer = await downloadEncryptedObject(row.r2_object_key);
    const decryptedBuffer = decryptBuffer(encryptedBuffer, row.encryption_iv, row.encryption_auth_tag);
    const safeName = sanitizeFileName(row.file_name);

    return new NextResponse(new Uint8Array(decryptedBuffer), {
      status: 200,
      headers: {
        "Content-Type": safeName.endsWith(".zip")
          ? "application/zip"
          : "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(safeName)}`,
        "Cache-Control": "no-store, no-cache, must-revalidate, private",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json({ error: "حدث خطأ أثناء تحميل المستند." }, { status: 500 });
  }
}
