import Link from "next/link";
import { Plus } from "lucide-react";
import { getAuthenticatedContext } from "@/lib/supabase/server";
import { formatEGP } from "@/lib/utils";
import { DeleteCompanyButton } from "@/components/DeleteCompanyButton";

export default async function CompaniesPage() {
  const auth = await getAuthenticatedContext();
  if (!auth) return null;

  const { data: companies } = await auth.supabase
    .from("companies")
    .select("id, name_ar, company_type, law_type, register_number, register_office, capital, total_shares")
    .order("created_at", { ascending: false });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">الشركات المسجلة</h1>
          <p className="text-xs text-slate-500">كافة البيانات معزولة بالكامل على مستوى مكتبك عبر RLS</p>
        </div>
        <Link href="/companies/new" className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 shrink-0">
          <Plus className="w-4 h-4" />
          <span>إضافة شركة جديدة</span>
        </Link>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
              <tr>
                <th className="p-3 text-start whitespace-nowrap">اسم الشركة</th>
                <th className="p-3 text-start whitespace-nowrap">النوع</th>
                <th className="p-3 text-start whitespace-nowrap">السجل التجاري</th>
                <th className="p-3 text-start whitespace-nowrap">رأس المال</th>
                <th className="p-3 text-start whitespace-nowrap">إجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(companies || []).map((c) => (
                <tr key={c.id}>
                  <td className="p-3 font-bold text-slate-900 whitespace-nowrap">{c.name_ar}</td>
                  <td className="p-3 text-xs whitespace-nowrap">{c.company_type === "llc" ? "ش.ذ.م.م" : "شخص واحد"}</td>
                  <td className="p-3 text-xs whitespace-nowrap">{c.register_number} ({c.register_office})</td>
                  <td className="p-3 text-xs font-bold whitespace-nowrap">{formatEGP(Number(c.capital))} ج.م</td>
                  <td className="p-3">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                      <Link href={`/assemblies/new?companyId=${c.id}`} className="text-xs font-bold text-amber-600 hover:underline">
                        إنشاء جمعية غير عادية
                      </Link>
                      <DeleteCompanyButton companyId={c.id} companyName={c.name_ar} />
                    </div>
                  </td>
                </tr>
              ))}
              {(!companies || companies.length === 0) && (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-slate-400">لم تقم بإضافة أي شركات بعد.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}