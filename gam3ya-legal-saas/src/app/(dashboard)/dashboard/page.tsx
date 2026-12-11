import Link from "next/link";
import { redirect } from "next/navigation";
import { Building2, FilePlus2, FileText, Plus, ShieldCheck } from "lucide-react";
import { createClient, getAuthenticatedContext } from "@/lib/supabase/server";
import { OnboardingChecklist } from "@/components/ui/OnboardingChecklist";

const ENTITY_TYPE_LABELS: Record<string, string> = {
  llc: "ش.ذ.م.م",
  opc: "شخص واحد",
  jsc: "مساهمة مصرية",
  general_partnership: "تضامن",
  limited_partnership: "توصية بسيطة",
  sole_proprietorship: "منشأة فردية",
  foreign_branch: "فرع أجنبي",
};

export default async function DashboardHomePage() {
  const auth = await getAuthenticatedContext();
  if (!auth) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    redirect(user ? "/setup" : "/login");
  }

  const [
    companiesCountRes,
    assembliesCountRes,
    incorporationsCountRes,
    recentCompaniesRes,
    recentLogsRes,
    firmRes,
  ] = await Promise.all([
    auth.supabase.from("companies").select("id", { count: "exact", head: true }),
    auth.supabase.from("assemblies").select("id", { count: "exact", head: true }),
    auth.supabase.from("incorporations").select("id", { count: "exact", head: true }),
    auth.supabase
      .from("companies")
      .select("id, name_ar, company_type, register_number, register_office")
      .order("created_at", { ascending: false })
      .limit(5),
    auth.isAdmin
      ? auth.supabase
          .from("audit_logs")
          .select("id, action, entity_type, created_at, ip_address")
          .order("created_at", { ascending: false })
          .limit(8)
      : Promise.resolve({ data: null }),
    auth.supabase.from("firms").select("fixed_data").eq("id", auth.profile.firm_id).single(),
  ]);

  const fixedData = firmRes.data?.fixed_data;
  const firmConfigured =
    typeof fixedData === "object" &&
    fixedData !== null &&
    ["secretary", "delegates", "lawyer_names"].some((key) => {
      const value = (fixedData as Record<string, unknown>)[key];
      return typeof value === "string" && value.trim().length > 0;
    });

  const companyCount = companiesCountRes.count ?? 0;
  const assemblyCount = assembliesCountRes.count ?? 0;
  const incorporationCount = incorporationsCountRes.count ?? 0;
  const recentCompanies = recentCompaniesRes.data || [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-800">
            أهلاً بك، {auth.profile.full_name} 👋
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            لوحة التحكم الرئيسية — متوافقة مع قانون الشركات 159 لسنة 1981 (المعدّل بالقانون 4 لسنة 2018) وقانون الاستثمار 72 لسنة 2017
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/companies/new"
            className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-bold flex items-center gap-2 transition-colors"
          >
            <Building2 className="w-4 h-4 text-blue-700" />
            <span>إضافة شركة (قراءة ذكية)</span>
          </Link>
          <Link
            href="/assemblies/new"
            className="px-4 py-2.5 rounded-xl bg-gradient-to-l from-blue-700 to-indigo-700 hover:from-blue-600 hover:to-indigo-600 text-white text-sm font-bold flex items-center gap-2 shadow-md shadow-blue-700/15 transition-all"
          >
            <FilePlus2 className="w-4 h-4" />
            <span>إنشاء جمعية جديدة</span>
          </Link>
        </div>
      </div>

      {/* Alert: Settings not complete */}
      {!firmConfigured && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-bold text-amber-800">أكمل ثوابت المكتب والتفويضات</p>
            <p className="text-xs sm:text-sm text-amber-700 mt-0.5">
              أضف بيانات أمين السر والفارزين والمفوضين ومراقب الحسابات لإدراجها تلقائياً في المحاضر.
            </p>
          </div>
          <Link
            href="/settings"
            className="px-4 py-2 bg-amber-600 text-white rounded-lg text-xs sm:text-sm font-bold hover:bg-amber-700 transition-colors"
          >
            إكمال الإعدادات
          </Link>
        </div>
      )}

      <OnboardingChecklist
        firmConfigured={firmConfigured}
        companyCount={companyCount}
        assemblyCount={assemblyCount}
      />

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center">
              <Building2 className="w-6 h-6 text-blue-700" />
            </div>
          </div>
          <p className="text-3xl font-extrabold text-slate-800 tabular-nums">{companyCount}</p>
          <p className="text-sm text-slate-500 mt-1">شركة مسجلة</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 bg-emerald-100 rounded-xl flex items-center justify-center">
              <FileText className="w-6 h-6 text-emerald-700" />
            </div>
          </div>
          <p className="text-3xl font-extrabold text-slate-800 tabular-nums">{assemblyCount}</p>
          <p className="text-sm text-slate-500 mt-1">جمعية تم توليدها</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 bg-indigo-100 rounded-xl flex items-center justify-center">
              <FilePlus2 className="w-6 h-6 text-indigo-700" />
            </div>
          </div>
          <p className="text-3xl font-extrabold text-slate-800 tabular-nums">{incorporationCount}</p>
          <p className="text-sm text-slate-500 mt-1">ملف تأسيس مسجل</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="w-12 h-12 bg-purple-100 rounded-xl flex items-center justify-center">
              <Plus className="w-6 h-6 text-purple-700" />
            </div>
          </div>
          <Link
            href="/assemblies/new"
            className="text-lg font-extrabold text-blue-700 hover:text-blue-800 block"
          >
            إنشاء جمعية جديدة ←
          </Link>
          <p className="text-sm text-slate-500 mt-1">توليد حزمة Word كاملة</p>
        </div>
      </div>

      {/* Recent Companies */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm">
        <div className="p-5 sm:p-6 border-b border-slate-200 flex justify-between items-center">
          <h2 className="text-lg font-bold text-slate-800">آخر الشركات</h2>
          <Link href="/companies" className="text-sm font-semibold text-blue-700 hover:underline">
            عرض الكل
          </Link>
        </div>

        {recentCompanies.length === 0 ? (
          <div className="p-12 text-center">
            <Building2 className="w-14 h-14 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-500 mb-4">لا توجد شركات مسجلة بعد</p>
            <Link
              href="/companies/new"
              className="inline-block px-6 py-2.5 bg-blue-700 text-white rounded-xl font-semibold hover:bg-blue-800 transition-colors text-sm"
            >
              أضف أول شركة
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {recentCompanies.map((company) => (
              <Link
                key={company.id}
                href="/companies"
                className="flex items-center justify-between p-4 sm:px-6 hover:bg-slate-50 transition-colors"
              >
                <div>
                  <p className="font-bold text-slate-800">{company.name_ar}</p>
                  <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                    سجل تجاري: {company.register_number || "—"} - {company.register_office || "هيئة الاستثمار"}
                  </p>
                </div>
                <span className="inline-block px-3 py-1 text-xs font-bold rounded-full bg-blue-50 text-blue-700 shrink-0">
                  {ENTITY_TYPE_LABELS[company.company_type] || company.company_type}
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Admin Audit Log */}
      {auth.isAdmin && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
              آخر عمليات الأمان والتوثيق (Audit Log)
            </h2>
            <Link href="/audit-logs" className="text-xs font-bold text-blue-700 hover:underline">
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
        </div>
      )}
    </div>
  );
}
