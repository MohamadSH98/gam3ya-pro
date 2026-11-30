import Link from "next/link";
import { Download, Plus } from "lucide-react";
import { getAuthenticatedContext } from "@/lib/supabase/server";
import { formatDateDMY } from "@/lib/utils";
import { ShareDocButton } from "@/components/ShareDocButton";

export default async function AssembliesPage() {
  const auth = await getAuthenticatedContext();
  if (!auth) return null;

  const { data: assemblies } = await auth.supabase
    .from("assemblies")
    .select("id, assembly_date, status, company:companies(name_ar, company_type), documents(id, file_name)")
    .order("created_at", { ascending: false });

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">الجمعيات والمستندات المشفرة</h1>
          <p className="text-xs text-slate-500">كافة الحزم مخزنة مشفرة بـ AES-256-GCM ويُفك تشفيرها لحظياً عند التحميل المصرح فقط</p>
        </div>
        <Link href="/assemblies/new" className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-extrabold flex items-center gap-1.5">
          <Plus className="w-4 h-4" />
          <span>إنشاء ملف / جمعية جديدة</span>
        </Link>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
            <tr>
              <th className="p-3 text-start">الشركة / الكيان</th>
              <th className="p-3 text-start">التاريخ</th>
              <th className="p-3 text-start">الحالة</th>
              <th className="p-3 text-start">الإجراءات الآمنة</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(assemblies || []).map((a) => {
              const comp = Array.isArray(a.company) ? a.company[0] : a.company;
              const doc = Array.isArray(a.documents) ? a.documents[0] : null;
              return (
                <tr key={a.id}>
                  <td className="p-3 font-bold text-slate-900">{comp?.name_ar || "-"}</td>
                  <td className="p-3 text-xs">{formatDateDMY(a.assembly_date)}</td>
                  <td className="p-3 text-xs font-bold text-emerald-700">{a.status}</td>
                  <td className="p-3">
                    {doc ? (
                      <div className="flex items-center gap-4">
                        <a href={`/api/documents/download/${doc.id}`} className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:underline">
                          <Download className="w-3.5 h-3.5" />
                          <span>تحميل ZIP</span>
                        </a>
                        <ShareDocButton documentId={doc.id} />
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400">-</span>
                    )}
                  </td>
                </tr>
              );
            })}
            {(!assemblies || assemblies.length === 0) && (
              <tr>
                <td colSpan={4} className="p-8 text-center text-slate-400">لا توجد جمعيات مسجلة بعد.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
