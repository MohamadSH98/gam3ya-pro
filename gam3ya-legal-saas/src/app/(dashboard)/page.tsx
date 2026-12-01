import Link from "next/link";
import { redirect } from "next/navigation";
import { Building2, FilePlus2, FileText, ShieldCheck } from "lucide-react";
import { createClient, getAuthenticatedContext } from "@/lib/supabase/server";
import { checkFirmAssemblyQuota } from "@/lib/billing/quota";
import { OnboardingChecklist } from "@/components/ui/OnboardingChecklist";

export default async function DashboardHomePage() {
  const auth = await getAuthenticatedContext();
  if (!auth) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    redirect(user ? "/setup" : "/login");
  }

  const [companiesCountRes, assembliesCountRes, recentLogsRes, quota, firmRes] = await Promise.all([
    auth.supabase.from("companies").select("id", { count: "exact", head: true }),
    auth.supabase.from("assemblies").select("id", { count: "exact", head: true }),
    auth.isAdmin
      ? auth.supabase
          .from("audit_logs")
          .select("id, action, entity_type, created_at, ip_address")
          .order("created_at", { ascending: false })
          .limit(8)
      : Promise.resolve({ data: null }),
    checkFirmAssemblyQuota(auth.supabase, auth.profile.firm_id),
    auth.supabase.from("firms").select("fixed_data").eq("id", auth.profile.firm_id).single(),
  ]);
  const fixedData = firmRes.data?.fixed_data;
  const firmConfigured = typeof fixedData === "object" && fixedData !== null &&
    ["secretary", "delegates", "lawyer_names"].some((key) => {
      const value = (fixedData as Record<string, unknown>)[key];
      return typeof value === "string" && value.trim().length > 0;
    });
  const companyCount = companiesCountRes.count ?? 0;
  const assemblyCount = assembliesCountRes.count ?? 0;
  const isLaunchPlan = quota.planId === "launch_free_3m";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">لوحة التحكم القانونية</h1>
          <p className="text-sm text-slate-500">متوافقة مع قانون الشركات رقم 159 لسنة 1981 (المعدّل بالقانون 4 لسنة 2018) وقانون الاستثمار رقم 72 لسنة 2017</p>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/companies/new"
            className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-sm font-bold flex items-center gap-2"
          >
            <Building2 className="w-4 h-4 text-amber-600" />
            <span>إضافة شركة (قراءة ذكية للمستندات)</span>
          </Link>
          <Link
            href="/assemblies/new"
            className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-sm font-extrabold flex items-center gap-2"
          >
            <FilePlus2 className="w-4 h-4" />
            <span>إنشاء جمعية غير عادية</span>
          </Link>
        </div>
      </div>

      <OnboardingChecklist
        firmConfigured={firmConfigured}
        companyCount={companyCount}
        assemblyCount={assemblyCount}
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <p className="text-xs font-bold text-slate-500">الشركات المسجلة بالمكتب</p>
          <p className="text-3xl font-extrabold text-slate-900 mt-2 tabular-nums">{companyCount}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <p className="text-xs font-bold text-slate-500">الجمعيات المولدة</p>
          <p className="text-3xl font-extrabold text-slate-900 mt-2 tabular-nums">{assemblyCount}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <p className="text-xs font-bold text-slate-500">
            {isLaunchPlan ? "باقة الإطلاق المجانية (3 أشهر)" : `الباقة الحالية (${quota.planName})`}
          </p>
          <p className="text-xl font-extrabold text-amber-600 mt-2">
            {isLaunchPlan
              ? quota.allowed ? "مفتوحة بلا حدود" : "انتهت فترة الإطلاق المجانية"
              : quota.maxAllowed === null
                ? `${quota.usedThisMonth} / غير محدود`
                : `${quota.usedThisMonth} / ${quota.maxAllowed} جمعيات هذا الشهر`}
          </p>
          {isLaunchPlan && (
            <p className="mt-1 text-xs font-semibold text-slate-500">
              متبقي {quota.remainingDays.toLocaleString("ar-EG")} يومًا من فترة الإطلاق المجانية
            </p>
          )}
        </div>
      </div>

      {auth.isAdmin && <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-600" />
            آخر عمليات الأمان والتوثيق (Audit Log)
          </h2>
          <Link href="/audit-logs" className="text-xs font-bold text-amber-600 hover:underline">
            عرض السجل بالكامل
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 text-xs">
                <th className="py-2 text-start">العملية</th>
                <th className="py-2 text-start">الكيان</th>
                <th className="py-2 text-start">عنوان IP</th>
                <th className="py-2 text-start">التوقيت</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(recentLogsRes.data || []).map((log) => (
                <tr key={log.id}>
                  <td className="py-2.5 font-bold text-slate-800">{log.action}</td>
                  <td className="py-2.5 text-slate-600">{log.entity_type || "-"}</td>
                  <td className="py-2.5 text-slate-500 font-mono text-xs" dir="ltr">{log.ip_address || "-"}</td>
                  <td className="py-2.5 text-slate-500 text-xs">{new Date(log.created_at).toLocaleString("ar-EG")}</td>
                </tr>
              ))}
              {(!recentLogsRes.data || recentLogsRes.data.length === 0) && (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-slate-400">
                    لا توجد عمليات مسجلة بعد.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>}
    </div>
  );
}
