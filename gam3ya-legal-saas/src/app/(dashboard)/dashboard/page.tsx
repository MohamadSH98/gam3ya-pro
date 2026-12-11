import Link from "next/link";
import { redirect } from "next/navigation";
import { Building2, CheckCircle2, FilePlus2, FileText, Settings2, ShieldCheck } from "lucide-react";
import { createClient, getAuthenticatedContext } from "@/lib/supabase/server";
import { OnboardingChecklist } from "@/components/ui/OnboardingChecklist";
import { formatAuditActionAr, formatAuditEntityAr } from "@/lib/security/audit-labels";
import { COMPANY_TYPE_LABELS, type CompanyType } from "@/types/legal";

function cleanGreetingName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 2 && parts[0] === parts[1]) {
    return parts[0];
  }
  return fullName.trim() || "سيادتكم";
}

export default async function DashboardHomePage() {
  const auth = await getAuthenticatedContext();
  if (!auth) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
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
          .limit(6)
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
  const greetingName = cleanGreetingName(auth.profile.full_name);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
            أهلاً بك، {greetingName}
          </h1>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            لوحة التحكم — متوافقة مع قانون الشركات 159/1981 (المعدّل بـ 4/2018) وقانون الاستثمار 72/2017
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/companies/new"
            className="flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 transition-colors hover:bg-slate-50 sm:text-sm"
          >
            <Building2 className="h-4 w-4 text-blue-700" />
            <span>إضافة شركة (OCR)</span>
          </Link>
          <Link
            href="/assemblies/new"
            className="flex items-center gap-2 rounded-xl bg-gradient-to-l from-blue-700 to-indigo-700 px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-blue-700/15 transition-all hover:from-blue-600 hover:to-indigo-600 sm:text-sm"
          >
            <FilePlus2 className="h-4 w-4" />
            <span>كتابة جمعية جديدة</span>
          </Link>
        </div>
      </div>

      {/* Onboarding Checklist */}
      <OnboardingChecklist
        firmConfigured={firmConfigured}
        companyCount={companyCount}
        assemblyCount={assemblyCount}
      />

      {/* Stats Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          href="/companies"
          className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition-colors hover:border-blue-300"
        >
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
            <Building2 className="h-5 w-5" />
          </div>
          <p className="text-2xl font-extrabold tabular-nums text-slate-900 sm:text-3xl">
            {companyCount}
          </p>
          <p className="mt-1 text-xs font-semibold text-slate-500">شركة مسجلة في مكتبك</p>
        </Link>

        <Link
          href="/assemblies"
          className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition-colors hover:border-blue-300"
        >
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <FileText className="h-5 w-5" />
          </div>
          <p className="text-2xl font-extrabold tabular-nums text-slate-900 sm:text-3xl">
            {assemblyCount}
          </p>
          <p className="mt-1 text-xs font-semibold text-slate-500">جمعية تم توليدها</p>
        </Link>

        <Link
          href="/incorporations"
          className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition-colors hover:border-blue-300"
        >
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
            <FilePlus2 className="h-5 w-5" />
          </div>
          <p className="text-2xl font-extrabold tabular-nums text-slate-900 sm:text-3xl">
            {incorporationCount}
          </p>
          <p className="mt-1 text-xs font-semibold text-slate-500">ملف تأسيس مسجل</p>
        </Link>

        <Link
          href="/settings"
          className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition-colors hover:border-blue-300"
        >
          <div
            className={`mb-3 flex h-11 w-11 items-center justify-center rounded-xl ${
              firmConfigured ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
            }`}
          >
            {firmConfigured ? <CheckCircle2 className="h-5 w-5" /> : <Settings2 className="h-5 w-5" />}
          </div>
          <p className="text-base font-extrabold text-slate-900">
            {firmConfigured ? "ثوابت المكتب جاهزة ✓" : "أكمل ثوابت المكتب"}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {firmConfigured
              ? "يتم إدراج الفريق والمراقب تلقائياً"
              : "أمين السر، الفارزين، والمفوضين ←"}
          </p>
        </Link>
      </div>

      {/* Recent Companies */}
      <div className="rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 p-5">
          <h2 className="text-base font-extrabold text-slate-900 sm:text-lg">آخر الشركات</h2>
          <Link href="/companies" className="text-xs font-bold text-blue-700 hover:underline sm:text-sm">
            عرض الكل
          </Link>
        </div>

        {recentCompanies.length === 0 ? (
          <div className="p-10 text-center">
            <Building2 className="mx-auto mb-3 h-12 w-12 text-slate-300" />
            <p className="mb-4 text-sm text-slate-500">لا توجد شركات مسجلة في مكتبك بعد</p>
            <Link
              href="/companies/new"
              className="inline-block rounded-xl bg-blue-700 px-5 py-2.5 text-xs font-bold text-white transition-colors hover:bg-blue-800 sm:text-sm"
            >
              أضف أول شركة (بالقراءة الذكية OCR)
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {recentCompanies.map((company) => (
              <Link
                key={company.id}
                href="/companies"
                className="flex items-center justify-between gap-3 p-4 transition-colors hover:bg-slate-50 sm:px-5"
              >
                <div className="min-w-0">
                  <p className="truncate font-bold text-slate-900">{company.name_ar}</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    سجل تجاري: {company.register_number || "—"} —{" "}
                    {company.register_office || "هيئة الاستثمار"}
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
                  {COMPANY_TYPE_LABELS[company.company_type as CompanyType] || company.company_type}
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Admin Audit Log */}
      {auth.isAdmin && (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <ShieldCheck className="h-5 w-5 text-emerald-600" />
              <span>آخر عمليات الأمان والتوثيق</span>
            </h2>
            <Link href="/audit-logs" className="text-xs font-bold text-blue-700 hover:underline">
              عرض السجل بالكامل
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-2 text-start">العملية</th>
                  <th className="py-2 text-start">الكيان</th>
                  <th className="py-2 text-start">التوقيت</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(recentLogsRes.data || []).map((log) => (
                  <tr key={log.id}>
                    <td className="py-2.5 text-xs font-bold text-slate-800 sm:text-sm">
                      {formatAuditActionAr(log.action)}
                    </td>
                    <td className="py-2.5 text-xs text-slate-600">
                      {formatAuditEntityAr(log.entity_type)}
                    </td>
                    <td className="py-2.5 text-xs text-slate-500">
                      {new Date(log.created_at).toLocaleString("ar-EG")}
                    </td>
                  </tr>
                ))}
                {(!recentLogsRes.data || recentLogsRes.data.length === 0) && (
                  <tr>
                    <td colSpan={3} className="py-6 text-center text-slate-400">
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
