import { getAuthenticatedContext } from "@/lib/supabase/server";
import { updateFirmConstantsAction } from "./actions";
import { TotpSetupCard } from "@/components/TotpSetupCard";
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
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900">ثوابت المكتب وإعدادات الأمان</h1>
        <p className="text-xs text-slate-500">تُدرج هذه الثوابت تلقائياً في المحاضر والتفويضات ونماذج الاستعلام الأمني (التعديل لصاحب المكتب فقط)</p>
      </div>

      <form action={updateFirmConstantsAction} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1">أمين السر الافتراضي</label>
          <input name="secretary" defaultValue={fixed.secretary || ""} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">فارز الأصوات الأول</label>
            <input name="teller1" defaultValue={fixed.teller1 || ""} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">فارز الأصوات الثاني</label>
            <input name="teller2" defaultValue={fixed.teller2 || ""} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1">المفوضون أمام هيئة الاستثمار</label>
          <input name="delegates" defaultValue={fixed.delegates || ""} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1">أسماء المحامين المفوضين</label>
          <textarea name="lawyer_names" defaultValue={fixed.lawyer_names || fixed.delegates || ""} rows={2} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">أرقام كارنيهات المحامين</label>
            <textarea name="lawyer_bar_card_numbers" defaultValue={fixed.lawyer_bar_card_numbers || fixed.bar_card_number || ""} rows={2} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">عناوين المحامين</label>
            <textarea name="lawyer_addresses" defaultValue={fixed.lawyer_addresses || firm?.address || ""} rows={2} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1">مراقب الحسابات الافتراضي الجديد</label>
          <input name="default_new_auditor" defaultValue={fixed.default_new_auditor || ""} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1">وكيل الاستعلام الأمني المعتمد</label>
          <input name="security_agent" defaultValue={fixed.security_agent || ""} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
        </div>

        <button
          type="submit"
          disabled={auth.profile.role !== "owner"}
          className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold text-sm disabled:opacity-50"
        >
          حفظ ثوابت المكتب
        </button>
      </form>

      <TotpSetupCard />
    </div>
  );
}
