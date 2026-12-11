import { redirect } from "next/navigation";
import { getAuthenticatedContext } from "@/lib/supabase/server";
import { formatAuditActionAr, formatAuditEntityAr } from "@/lib/security/audit-labels";

export default async function AuditLogsPage() {
  const auth = await getAuthenticatedContext();
  if (!auth) redirect("/login");
  if (!auth.isAdmin) redirect("/dashboard");

  const { data: logs } = await auth.supabase
    .from("audit_logs")
    .select("id, action, entity_type, ip_address, created_at, details")
    .order("created_at", { ascending: false })
    .limit(100);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900">
          سجل الأمان والتوثيق غير القابل للتعديل
        </h1>
        <p className="text-xs text-slate-500">
          يُحفظ كل إجراء وتوليد وتحميل مستند بشكل دائم ولا يمكن حذفه لحماية سرية المعاملات
        </p>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
              <tr>
                <th className="p-3.5 text-start">العملية</th>
                <th className="p-3.5 text-start">الكيان</th>
                <th className="p-3.5 text-start">عنوان الشبكة</th>
                <th className="p-3.5 text-start">التوقيت</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(logs || []).map((l) => (
                <tr key={l.id} className="hover:bg-slate-50/70">
                  <td className="p-3.5 text-xs font-bold text-slate-800 sm:text-sm">
                    {formatAuditActionAr(l.action)}
                  </td>
                  <td className="p-3.5 text-xs text-slate-600">
                    {formatAuditEntityAr(l.entity_type)}
                  </td>
                  <td className="p-3.5 font-mono text-xs text-slate-500" dir="ltr">
                    {l.ip_address || "—"}
                  </td>
                  <td className="p-3.5 text-xs tabular-nums text-slate-500 whitespace-nowrap">
                    {new Date(l.created_at).toLocaleString("ar-EG")}
                  </td>
                </tr>
              ))}
              {(!logs || logs.length === 0) && (
                <tr>
                  <td colSpan={4} className="p-8 text-center text-xs text-slate-400">
                    لا توجد سجلات أمان مسجلة بعد.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
