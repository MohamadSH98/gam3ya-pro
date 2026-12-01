import { IncorporationWizard } from "@/components/IncorporationWizard";
import { IncorporationPayloadSchema } from "@/lib/legal/incorporation-schema";
import { INCORPORATION_MIGRATION_MESSAGE, isIncorporationsMigrationMissing } from "@/lib/legal/incorporation-schema-status";
import { getAuthenticatedContext } from "@/lib/supabase/server";

export default async function NewIncorporationPage({
  searchParams,
}: {
  searchParams?: Promise<{ id?: string }>;
}) {
  const auth = await getAuthenticatedContext();
  if (!auth) return null;
  const { id } = await searchParams || {};
  let initialData;
  let message = "";
  if (id) {
    const { data: record, error } = await auth.supabase.from("incorporations")
      .select("id, payload").eq("id", id).eq("firm_id", auth.profile.firm_id).maybeSingle();
    if (error) {
      message = isIncorporationsMigrationMissing(error)
        ? INCORPORATION_MIGRATION_MESSAGE
        : "تعذر تحميل مسودة التأسيس. يرجى إعادة المحاولة.";
    } else if (!record) {
      message = "المسودة غير موجودة أو غير تابعة لمكتبك.";
    } else {
      const parsed = IncorporationPayloadSchema.safeParse(record.payload);
      if (!parsed.success) message = "تعذر قراءة بيانات المسودة المحفوظة؛ ابدأ مسودة جديدة أو راجع مسؤول النظام.";
      else initialData = parsed.data;
    }
  }

  return (
    <div className="space-y-5">
      {message && <div role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm font-bold leading-6 text-amber-900">{message}</div>}
      <header>
        <p className="text-xs font-extrabold text-amber-700">محرك تأسيس الشركات والمنشآت · متوافق مع ضوابط هيئة الاستثمار</p>
        <h1 className="mt-1 text-xl font-extrabold text-slate-900">معالج تأسيس الشركات والمنشآت</h1>
        <p className="mt-1 text-xs leading-5 text-slate-500">فحص إجرائي أولي وفق القوانين المصرية ذات الصلة. لا يعد هذا بديلاً عن مراجعة التشريعات واللوائح والقرارات السارية والنماذج الرسمية.</p>
      </header>
      <IncorporationWizard initialId={initialData ? id : undefined} initialData={initialData} />
    </div>
  );
}
