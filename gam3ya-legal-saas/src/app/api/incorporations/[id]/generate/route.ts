import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { generateIncorporationDocumentsBundle } from "@/lib/docs/incorporation-generator";
import { validateIncorporation } from "@/lib/legal/incorporation-validator";
import { IncorporationPayloadSchema } from "@/lib/legal/incorporation-schema";
import { INCORPORATION_MIGRATION_MESSAGE, isIncorporationsMigrationMissing } from "@/lib/legal/incorporation-schema-status";
import { recordAuditLog } from "@/lib/security/audit";
import { decryptBuffer, encryptBuffer } from "@/lib/security/encryption";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { deleteEncryptedObject, downloadEncryptedObject, isR2Configured, uploadEncryptedObject } from "@/lib/security/r2";
import { getAuthenticatedContext } from "@/lib/supabase/server";
import { sanitizeFileName } from "@/lib/utils";
import type { FirmFixedData } from "@/types/legal";

export const runtime = "nodejs";

const IdSchema = z.string().uuid();

function migrationError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const value = error as { code?: string; message?: string; details?: string };
  return isIncorporationsMigrationMissing(value);
}

function errorResponse(error: unknown, fallback: string) {
  if (migrationError(error)) {
    return NextResponse.json({ error: INCORPORATION_MIGRATION_MESSAGE }, { status: 503 });
  }
  console.error("[incorporation-pack]", error);
  return NextResponse.json({ error: fallback }, { status: 500 });
}

function zipResponse(buffer: Buffer, fileName: string, stored: boolean): NextResponse {
  const safeName = sanitizeFileName(fileName);
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(safeName)}`,
      "Cache-Control": "no-store, no-cache, must-revalidate, private",
      "X-Content-Type-Options": "nosniff",
      "X-Incorporation-Pack-Stored": stored ? "true" : "false",
    },
  });
}

async function loadIncorporation(
  id: string,
  auth: NonNullable<Awaited<ReturnType<typeof getAuthenticatedContext>>>,
) {
  const { data, error } = await auth.supabase.from("incorporations")
    .select("id, firm_id, entity_type, law_type, payload, status, zip_storage_path, zip_encryption_iv, zip_encryption_auth_tag")
    .eq("id", id).eq("firm_id", auth.profile.firm_id).maybeSingle();
  if (error) return { response: errorResponse(error, "تعذر تحميل ملف التأسيس.") };
  if (!data) return { response: NextResponse.json({ error: "ملف التأسيس غير موجود أو غير تابع لمكتبك." }, { status: 404 }) };
  return { data, auth };
}

async function authenticateAndLoad(context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const parsedId = IdSchema.safeParse(id);
  if (!parsedId.success) {
    return { response: NextResponse.json({ error: "معرف ملف التأسيس غير صالح." }, { status: 400 }) };
  }
  const auth = await getAuthenticatedContext();
  if (!auth) return { response: NextResponse.json({ error: "غير مصرح." }, { status: 401 }) };
  const rate = await checkRateLimit("download", `${auth.profile.firm_id}:${auth.user.id}`);
  if (!rate.success) {
    return { response: NextResponse.json({ error: "تجاوزت الحد المسموح لتوليد أو تحميل الحزم." }, { status: 429 }) };
  }
  const loaded = await loadIncorporation(parsedId.data, auth);
  if ("response" in loaded) return loaded;
  return { ...loaded, id: parsedId.data };
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const loaded = await authenticateAndLoad(context);
    if ("response" in loaded) return loaded.response;
    const { data, auth } = loaded;
    if (!data.zip_storage_path || !data.zip_encryption_iv || !data.zip_encryption_auth_tag) {
      return NextResponse.json({ error: "لا توجد حزمة محفوظة؛ استخدم زر توليد الحزمة أولاً." }, { status: 404 });
    }
    if (!isR2Configured()) {
      return NextResponse.json({ error: "التخزين الآمن للحزمة غير متاح حالياً؛ أعد توليدها لتنزيل نسخة مباشرة." }, { status: 503 });
    }
    const encrypted = await downloadEncryptedObject(data.zip_storage_path);
    const zip = decryptBuffer(encrypted, data.zip_encryption_iv, data.zip_encryption_auth_tag);
    const payload = IncorporationPayloadSchema.safeParse(data.payload);
    const label = payload.success
      ? payload.data.tradeNameAr || payload.data.proposedNameAr
      : data.id;
    await recordAuditLog({
      supabase: auth.supabase,
      firmId: auth.profile.firm_id,
      userId: auth.user.id,
      action: "DOWNLOAD_DOC",
      entityType: "incorporation",
      entityId: data.id,
      details: { file_name: `حزمة_تأسيس_${label}.zip` },
    });
    return zipResponse(zip, `حزمة_تأسيس_${label}.zip`, true);
  } catch (error) {
    return errorResponse(error, "تعذر تحميل حزمة التأسيس المحفوظة.");
  }
}

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const loaded = await authenticateAndLoad(context);
    if ("response" in loaded) return loaded.response;
    const { data, auth } = loaded;
    const payload = IncorporationPayloadSchema.safeParse(data.payload);
    if (!payload.success) {
      return NextResponse.json({ error: "بيانات التأسيس المحفوظة غير مكتملة أو غير صالحة؛ افتح المسودة وصححها قبل التوليد." }, { status: 400 });
    }
    if (payload.data.entityType !== data.entity_type || payload.data.lawType !== data.law_type) {
      return NextResponse.json({ error: "نوع الكيان أو القانون لا يطابق البيانات المسجلة؛ احفظ المسودة مجدداً." }, { status: 400 });
    }
    const validation = validateIncorporation(payload.data);
    if (validation.blockingErrors.length) {
      return NextResponse.json({
        error: "لا يمكن توليد الحزمة قبل معالجة الموانع القانونية.",
        blockingErrors: validation.blockingErrors,
        legalWarnings: validation.legalWarnings,
      }, { status: 400 });
    }

    const { data: firm, error: firmError } = await auth.supabase.from("firms")
      .select("name, address, fixed_data").eq("id", auth.profile.firm_id).single();
    if (firmError || !firm) return errorResponse(firmError, "تعذر تحميل ثوابت المكتب اللازمة لإعداد التفويض.");

    const generated = await generateIncorporationDocumentsBundle(payload.data, {
      name: firm.name,
      address: firm.address || "",
      fixedData: (firm.fixed_data || {}) as Partial<FirmFixedData>,
    });
    let storagePath: string | null = null;
    let encryptionIv: string | null = null;
    let encryptionAuthTag: string | null = null;
    const shouldStore = isR2Configured();
    if (shouldStore) {
      const encrypted = encryptBuffer(generated.zipBuffer);
      storagePath = `incorporations/${auth.profile.firm_id}/${data.id}/${Date.now()}-${randomUUID()}.enc`;
      await uploadEncryptedObject(storagePath, encrypted.ciphertext);
      encryptionIv = encrypted.ivBase64;
      encryptionAuthTag = encrypted.authTagBase64;
    }

    const { data: updated, error: updateError } = await auth.supabase.from("incorporations")
      .update({
        status: data.status === "converted_to_company" ? "converted_to_company" : "generated",
        zip_storage_path: storagePath,
        zip_encryption_iv: encryptionIv,
        zip_encryption_auth_tag: encryptionAuthTag,
      })
      .eq("id", data.id).eq("firm_id", auth.profile.firm_id)
      .select("id").maybeSingle();
    if (updateError || !updated) {
      if (storagePath) {
        try {
          await deleteEncryptedObject(storagePath);
        } catch (cleanupError) {
          console.error("[incorporation-pack] Failed to remove unlinked R2 upload.", cleanupError);
        }
      }
      return errorResponse(updateError, "تعذر حفظ حالة الحزمة؛ لم يتم تأكيد نجاح التوليد.");
    }

    if (data.zip_storage_path && data.zip_storage_path !== storagePath && isR2Configured()) {
      try {
        await deleteEncryptedObject(data.zip_storage_path);
      } catch (cleanupError) {
        console.error("[incorporation-pack] Failed to remove replaced R2 pack.", cleanupError);
      }
    }
    await recordAuditLog({
      supabase: auth.supabase,
      firmId: auth.profile.firm_id,
      userId: auth.user.id,
      action: "GENERATE_DOCS",
      entityType: "incorporation",
      entityId: data.id,
      details: {
        file_name: generated.zipFileName,
        stored_in_r2: shouldStore,
        document_count: generated.files.length,
      },
    });
    return zipResponse(generated.zipBuffer, generated.zipFileName, shouldStore);
  } catch (error) {
    return errorResponse(error, "تعذر توليد حزمة التأسيس. يرجى مراجعة البيانات والإعدادات ثم المحاولة مجدداً.");
  }
}
