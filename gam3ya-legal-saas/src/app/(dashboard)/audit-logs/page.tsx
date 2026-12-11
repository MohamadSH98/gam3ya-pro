import { redirect } from "next/navigation";
import { getAuthenticatedContext } from "@/lib/supabase/server";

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
        <h1 className="text-xl font-extrabold text-slate-900">سجل الأمان غير القابل للتعديل (Audit Logs)</h1>
        <p className="text-xs text-slate-500">يُحفظ كل إجراء وتوليد وتحميل مستند بشكل دائم وممنوع الحذف حتى على صاحب المكتب</p>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
            <tr>
              <th className="p-3 text-start">العملية</th>
              <th className="p-3 text-start">الكيان</th>
              <th className="p-3 text-start">IP</th>
              <th className="p-3 text-start">التوقيت</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(logs || []).map((l) => (
              <tr key={l.id}>
                <td className="p-3 font-bold text-slate-800">{l.action}</td>
                <td className="p-3 text-xs text-slate-600">{l.entity_type || "-"}</td>
                <td className="p-3 text-xs font-mono text-slate-500" dir="ltr">{l.ip_address || "-"}</td>
                <td className="p-3 text-xs text-slate-500">{new Date(l.created_at).toLocaleString("ar-EG")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
