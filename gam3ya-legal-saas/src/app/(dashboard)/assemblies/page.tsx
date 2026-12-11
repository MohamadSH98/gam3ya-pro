import Link from "next/link";
import { Download, FileText, Plus } from "lucide-react";
import { getAuthenticatedContext } from "@/lib/supabase/server";
import { formatDateDMY } from "@/lib/utils";
import { ShareDocButton } from "@/components/ShareDocButton";
import { AssemblyApprovalSyncButton } from "@/components/AssemblyApprovalSyncButton";
import { isPhase2MigrationMissing, PHASE2_MIGRATION_MESSAGE } from "@/lib/legal/phase2-schema";

interface AssemblyListCompany {
  id: string;
  name_ar: string;
  company_type: string;
  address: string;
  capital: number;
  total_shares: number;
  purpose_text: string;
  current_auditor?: string | null;
  partners: unknown[];
}

interface AssemblyListRow {
  id: string;
  company_id: string;
  assembly_date: string;
  status: string;
  synced_to_company_at?: string | null;
  amendments: unknown;
  old_partners_snapshot: unknown;
  new_partners_snapshot: unknown;
  company: AssemblyListCompany | AssemblyListCompany[] | null;
  documents: Array<{ id: string; file_name: string }> | null;
}

export default async function AssembliesPage() {
  const auth = await getAuthenticatedContext();
  if (!auth) return null;

  const enhancedAssemblies = await auth.supabase
    .from("assemblies")
    .select("id, company_id, assembly_date, status, amendments, old_partners_snapshot, new_partners_snapshot, synced_to_company_at, company:companies(id, name_ar, company_type, address, capital, total_shares, purpose_text, current_auditor, partners(id, full_name, shares, percentage, is_manager, partner_role_type, is_current)), documents(id, file_name)")
    .order("created_at", { ascending: false });

  const annotationsProbe = await auth.supabase
    .from("company_annotations")
    .select("id")
    .limit(1);
  const migrationMissing = isPhase2MigrationMissing(enhancedAssemblies.error) ||
    isPhase2MigrationMissing(annotationsProbe.error);
  const migrationReady = !migrationMissing && !enhancedAssemblies.error && !annotationsProbe.error;
  const fallbackAssemblies = enhancedAssemblies.error
    ? await auth.supabase
        .from("assemblies")
        .select("id, company_id, assembly_date, status, amendments, old_partners_snapshot, new_partners_snapshot, company:companies(id, name_ar, company_type, address, capital, total_shares, purpose_text, current_auditor, partners(id, full_name, shares, percentage, is_manager, partner_role_type, is_current)), documents(id, file_name)")
        .order("created_at", { ascending: false })
    : null;
  const assemblies = (enhancedAssemblies.data || fallbackAssemblies?.data || []) as unknown as AssemblyListRow[];

  return (
    <div className="space-y-5">
      {migrationMissing && (
        <div role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm font-bold text-amber-900">
          {PHASE2_MIGRATION_MESSAGE}
        </div>
      )}
      {!migrationReady && !migrationMissing && (
        <div role="status" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm font-bold text-rose-800">
          تعذر التحقق من جاهزية مزامنة الاعتماد. يرجى إعادة تحميل الصفحة أو مراجعة مسؤول النظام.
        </div>
      )}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">الجمعيات والمستندات المشفرة</h1>
          <p className="text-xs text-slate-500">كافة الحزم والملفات محفوظة ومشفرة بالكامل لحماية سرية مكتبك</p>
        </div>
        <Link href="/assemblies/new" className="px-4 py-2 rounded-xl bg-gradient-to-l from-blue-700 to-indigo-700 hover:from-blue-600 hover:to-indigo-600 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm">
          <Plus className="w-4 h-4" />
          <span>إنشاء ملف / جمعية جديدة</span>
        </Link>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-sm">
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
                    <div className="mt-2">
                      {migrationReady && a.synced_to_company_at ? (
                        <span className="inline-flex rounded-full bg-emerald-100 px-2.5 py-1 text-[11px] font-extrabold text-emerald-800">
                          تم التحديث في السجل ✓
                        </span>
                      ) : migrationReady && comp ? (
                        <AssemblyApprovalSyncButton
                          assemblyId={a.id}
                          company={{
                            name_ar: comp.name_ar || "",
                            address: comp.address || "",
                            capital: comp.capital || 0,
                            total_shares: comp.total_shares || 0,
                            purpose_text: comp.purpose_text || "",
                            current_auditor: comp.current_auditor || null,
                          }}
                          currentPartners={comp.partners || []}
                          newPartnersSnapshot={a.new_partners_snapshot}
                          amendments={a.amendments}
                        />
                      ) : null}
                    </div>
                  </td>
                </tr>
              );
            })}
            {(!assemblies || assemblies.length === 0) && (
              <tr>
                <td colSpan={4} className="p-8 sm:p-12">
                  <div className="mx-auto flex max-w-md flex-col items-center text-center">
                    <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-700"><FileText className="h-7 w-7" /></span>
                    <h2 className="mt-4 text-base font-extrabold text-slate-900">جهّز أول ملف جمعية لمكتبك</h2>
                    <p className="mt-1 text-sm leading-6 text-slate-500">اختر شركة مسجلة واتبع الخطوات لمراجعة النصاب والتعديلات قبل إنشاء حزمة المستندات.</p>
                    <Link href="/assemblies/new" className="mt-4 inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-extrabold text-slate-950 transition hover:bg-amber-600">
                      <Plus className="h-4 w-4" /> إنشاء جمعية جديدة
                    </Link>
                  </div>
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
