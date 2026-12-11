import { getAuthenticatedContext } from "@/lib/supabase/server";
import { updateFirmConstantsAction } from "./actions";
import { TotpSetupCard } from "@/components/TotpSetupCard";
import { LegalHint } from "@/components/ui/LegalHint";
import type { FirmFixedData } from "@/types/legal";

export default async function SettingsPage() {
  const auth = await getAuthenticatedContext();
  if (!auth) return null;

  const { data: firm } = await auth.supabase
    .from("firms")
    .select("name, address, fixed_data")
    .eq("id", auth.profile.firm_id)
    .single();

  const fixed = (firm?.fixed_data || {}) as Partial<FirmFixedData>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900">ثوابت المكتب والأمان</h1>
        <p className="text-xs text-slate-500">
          تُدرج هذه الثوابت تلقائياً في المحاضر والتفويضات ونماذج الاستعلام الأمني (التعديل لصاحب
          المكتب فقط)
        </p>
      </div>

      <div
        role="note"
        className="flex items-start gap-3 rounded-2xl border border-blue-200 bg-blue-50 p-4 text-xs leading-6 text-blue-950 sm:text-sm"
      >
        <span className="mt-0.5 text-blue-700">✦</span>
        <p>
          يُستخدم اسم المكتب وأسماء المحامين تلقائياً داخل تفويض استلام المحضر وإقرار صحة البيانات
          في كل جمعية. راجع البيانات قبل حفظها لضمان ظهورها بصورة صحيحة في المستندات.
        </p>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <form
          action={updateFirmConstantsAction}
          className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm lg:col-span-8"
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-600">
                أمين السر الافتراضي
                <LegalHint>
                  يُدرج الاسم تلقائياً ضمن بيانات انعقاد الجمعية، ويمكن تعديله لكل جمعية.
                </LegalHint>
              </label>
              <input
                name="secretary"
                defaultValue={fixed.secretary || ""}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-600">
                مراقب الحسابات الافتراضي الجديد
                <LegalHint>
                  يُقترح تلقائياً عند اختيار تعديل مراقب الحسابات في الجمعية.
                </LegalHint>
              </label>
              <input
                name="default_new_auditor"
                defaultValue={fixed.default_new_auditor || ""}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-600">
                فارز الأصوات الأول
                <LegalHint>يظهر ضمن أسماء القائمين على فرز الأصوات في مستندات الجمعية.</LegalHint>
              </label>
              <input
                name="teller1"
                defaultValue={fixed.teller1 || ""}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-600">
                فارز الأصوات الثاني
                <LegalHint>يظهر ضمن أسماء القائمين على فرز الأصوات في مستندات الجمعية.</LegalHint>
              </label>
              <input
                name="teller2"
                defaultValue={fixed.teller2 || ""}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-600">
                المفوضون أمام هيئة الاستثمار
                <LegalHint>
                  تُستخدم الأسماء في التفويضات والمستندات التي تتطلب تحديد المفوض أمام الهيئة.
                </LegalHint>
              </label>
              <input
                name="delegates"
                defaultValue={fixed.delegates || ""}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-600">
                وكيل الاستعلام الأمني المعتمد
                <LegalHint>يُدرج الاسم في المستندات التي تتطلب بيانات وكيل الاستعلام الأمني.</LegalHint>
              </label>
              <input
                name="security_agent"
                defaultValue={fixed.security_agent || ""}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-600">
              أسماء المحامين المفوضين
              <LegalHint>
                تُطبع الأسماء تلقائياً داخل تفويض استلام المحضر وإقرار صحة البيانات في كل جمعية.
              </LegalHint>
            </label>
            <textarea
              name="lawyer_names"
              defaultValue={fixed.lawyer_names || fixed.delegates || ""}
              rows={2}
              className="w-full resize-none rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-600">
                أرقام كارنيهات المحامين
                <LegalHint>تُستخدم في بيانات المحامي داخل مستندات التفويض عند توفرها.</LegalHint>
              </label>
              <textarea
                name="lawyer_bar_card_numbers"
                defaultValue={fixed.lawyer_bar_card_numbers || fixed.bar_card_number || ""}
                rows={2}
                className="w-full resize-none rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-600">
                عناوين المحامين
                <LegalHint>تظهر بجوار بيانات المحامي في نماذج التفويض التي تتضمن العنوان.</LegalHint>
              </label>
              <textarea
                name="lawyer_addresses"
                defaultValue={fixed.lawyer_addresses || firm?.address || ""}
                rows={2}
                className="w-full resize-none rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={auth.profile.role !== "owner"}
              className="rounded-xl bg-gradient-to-l from-blue-700 to-indigo-700 px-6 py-2.5 text-sm font-bold text-white shadow-sm hover:from-blue-600 hover:to-indigo-600 disabled:opacity-50"
            >
              حفظ ثوابت المكتب
            </button>
          </div>
        </form>

        <div className="lg:col-span-4">
          <TotpSetupCard />
        </div>
      </div>
    </div>
  );
}
