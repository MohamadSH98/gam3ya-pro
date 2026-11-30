import { Resend } from "resend";

export async function sendSecureDownloadLinkEmail(params: {
  to: string;
  firmName: string;
  companyName: string;
  downloadUrl: string;
  expiresInMinutes: number;
}): Promise<{ ok: boolean; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM || "onboarding@resend.dev";

  if (!apiKey) {
    return { ok: false, error: "لم يتم ضبط RESEND_API_KEY في متغيرات البيئة." };
  }

  const resend = new Resend(apiKey);
  const { error } = await resend.emails.send({
    from,
    to: params.to,
    subject: `رابط تحميل آمن لمستندات جمعية شركة ${params.companyName}`,
    html: `
      <div dir="rtl" style="font-family: Arial, sans-serif; line-height: 1.8; color: #0f172a; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px;">
        <h2 style="color: #0f172a; margin-top: 0;">مستندات الجمعية العامة غير العادية جاهزة للتحميل الآمن</h2>
        <p>تحية طيبة من <strong>${params.firmName}</strong>،</p>
        <p>حفاظاً على سرية مستندات شركة <strong>${params.companyName}</strong>، لا نرسل ملفات Word كمرفقات خام عبر البريد الإلكتروني. يمكنك تحميل الحزمة المشفرة عبر الرابط المؤقت أدناه:</p>
        <p style="margin: 24px 0;">
          <a href="${params.downloadUrl}" style="background-color: #d97706; color: #ffffff; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: bold;">تحميل المستندات الآن (.ZIP)</a>
        </p>
        <p style="font-size: 13px; color: #64748b;">
          • تنتهي صلاحية هذا الرابط تلقائياً خلال <strong>${params.expiresInMinutes} دقيقة</strong>.<br/>
          • الحد الأقصى لمرات التحميل هو 3 مرات ويتم تسجيل كل عملية تحميل في سجل الأمان.
        </p>
      </div>
    `,
  });

  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true };
}
