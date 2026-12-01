"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeftRight, CheckCircle2, X } from "lucide-react";
import { approveAndSyncAssemblyAction } from "@/app/(dashboard)/assemblies/actions";
import { formatEGP } from "@/lib/utils";

interface PartnerPreview {
  id?: string;
  full_name: string;
  shares: number;
  percentage?: number;
  is_manager?: boolean;
  is_current?: boolean;
  partner_role_type?: string;
}

interface CompanyPreview {
  name_ar: string;
  address: string;
  capital: number | string;
  total_shares: number;
  purpose_text: string;
  current_auditor?: string | null;
  partners: PartnerPreview[];
}

interface AmendmentPreview {
  modify_name?: boolean;
  new_name_ar?: string;
  modify_address?: boolean;
  new_address?: string;
  modify_purpose?: boolean;
  new_purpose_text?: string;
  modify_auditor?: boolean;
  new_auditor?: string;
  modify_shares?: boolean;
  modify_management?: boolean;
  capital_increase?: {
    new_capital?: number;
    new_share_count?: number;
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readPartners(value: unknown): PartnerPreview[] {
  if (!Array.isArray(value)) return [];
  return value.filter((row): row is PartnerPreview =>
    isRecord(row) &&
    typeof row.full_name === "string" &&
    typeof row.shares === "number"
  );
}

function readAmendments(value: unknown): AmendmentPreview {
  if (!isRecord(value)) return {};
  return value as AmendmentPreview;
}

function managerList(partners: PartnerPreview[]): string {
  const names = partners
    .filter((partner) => partner.is_current !== false &&
      (partner.is_manager || partner.partner_role_type === "board_member" ||
        partner.partner_role_type === "board_chairman" || partner.partner_role_type === "branch_manager"))
    .map((partner) => partner.full_name);
  return names.length ? names.join("، ") : "لا يوجد مديرون مسجلون";
}

function PartnerRows({ partners, title }: { partners: PartnerPreview[]; title: string }) {
  return (
    <div className="space-y-1">
      <p className="font-bold">{title}</p>
      {partners.filter((partner) => partner.is_current !== false).length ? (
        <ul className="space-y-1">
          {partners.filter((partner) => partner.is_current !== false).map((partner, index) => (
            <li key={`${partner.id || partner.full_name}-${index}`} className="flex justify-between gap-2">
              <span>{partner.full_name}</span>
              <span className="shrink-0">{formatEGP(partner.shares)} ({partner.percentage?.toFixed(2) ?? "—"}%)</span>
            </li>
          ))}
        </ul>
      ) : <p className="text-slate-500">لا توجد بيانات أطراف محفوظة.</p>}
    </div>
  );
}

export function AssemblyApprovalSyncButton({
  assemblyId,
  company,
  currentPartners,
  newPartnersSnapshot,
  amendments: rawAmendments,
}: {
  assemblyId: string;
  company: Omit<CompanyPreview, "partners">;
  currentPartners: unknown;
  newPartnersSnapshot: unknown;
  amendments: unknown;
}) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const amendments = readAmendments(rawAmendments);
  const beforePartners = readPartners(currentPartners);
  const afterPartners = readPartners(newPartnersSnapshot);
  const changedPartners = Boolean(
    amendments.modify_shares || amendments.modify_management || amendments.capital_increase
  );
  const displayedAfterPartners = changedPartners ? afterPartners : beforePartners;
  const afterName = amendments.modify_name ? amendments.new_name_ar || company.name_ar : company.name_ar;
  const afterAddress = amendments.modify_address ? amendments.new_address || company.address : company.address;
  const afterPurpose = amendments.modify_purpose ? amendments.new_purpose_text || company.purpose_text : company.purpose_text;
  const afterAuditor = amendments.modify_auditor ? amendments.new_auditor || company.current_auditor || "—" : company.current_auditor || "—";
  const afterCapital = amendments.capital_increase?.new_capital ?? Number(company.capital);
  const afterShares = amendments.capital_increase?.new_share_count ?? company.total_shares;

  async function confirmSync() {
    setError(null);
    setIsSaving(true);
    try {
      const result = await approveAndSyncAssemblyAction(assemblyId);
      if (result.error) {
        setError(result.error);
        setIsSaving(false);
        return;
      }
      setIsOpen(false);
      router.refresh();
    } catch (syncError) {
      setError(syncError instanceof Error ? syncError.message : "تعذر ترحيل التعديلات. يرجى المحاولة مرة أخرى.");
    } finally {
      setIsSaving(false);
    }
  }

  const beforeRows: Array<[string, string]> = [
    ["اسم الشركة", company.name_ar],
    ["المركز الرئيسي", company.address],
    ["رأس المال", `${formatEGP(Number(company.capital))} ج.م`],
    ["عدد الحصص/الأسهم", formatEGP(company.total_shares)],
    ["الغرض", company.purpose_text || "—"],
    ["مراقب الحسابات", company.current_auditor || "—"],
    ["المديرون", managerList(beforePartners)],
  ];
  const afterRows: Array<[string, string]> = [
    ["اسم الشركة", afterName],
    ["المركز الرئيسي", afterAddress],
    ["رأس المال", `${formatEGP(afterCapital)} ج.م`],
    ["عدد الحصص/الأسهم", formatEGP(afterShares)],
    ["الغرض", afterPurpose || "—"],
    ["مراقب الحسابات", afterAuditor],
    ["المديرون", managerList(displayedAfterPartners)],
  ];

  return (
    <>
      <button
        type="button"
        onClick={() => { setError(null); setIsOpen(true); }}
        className="rounded-lg bg-amber-500 px-3 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-600"
      >
        تم الاعتماد بالهيئة — حدّث الشركة
      </button>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4" dir="rtl">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby={`sync-title-${assemblyId}`}
            className="max-h-[90vh] w-full max-w-5xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl"
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2 id={`sync-title-${assemblyId}`} className="text-lg font-extrabold text-slate-900">
                  تأكيد ترحيل تعديلات الجمعية إلى سجل الشركة
                </h2>
                <p className="mt-1 text-xs text-slate-500">راجع المقارنة قبل حفظ التعديلات وإنشاء التأشيرة التاريخية.</p>
              </div>
              <button type="button" onClick={() => setIsOpen(false)} aria-label="إغلاق" className="rounded-lg p-1 text-slate-500 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mb-3 flex items-center justify-center gap-2 text-sm font-extrabold text-slate-700">
              <span>قبل التعديل</span>
              <ArrowLeftRight className="h-4 w-4 text-amber-600" />
              <span>بعد التعديل</span>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              {[beforeRows, afterRows].map((rows, columnIndex) => (
                <div key={columnIndex} className="rounded-xl border border-slate-200 p-3">
                  <h3 className="mb-2 text-sm font-extrabold">{columnIndex === 0 ? "قبل التعديل" : "بعد التعديل"}</h3>
                  <dl className="space-y-2 text-xs">
                    {rows.map(([label, value]) => (
                      <div key={label} className="grid grid-cols-[110px_1fr] gap-2 border-b border-slate-100 pb-1.5 last:border-0">
                        <dt className="font-bold text-slate-600">{label}</dt>
                        <dd className="break-words text-slate-900">{value}</dd>
                      </div>
                    ))}
                  </dl>
                  {changedPartners && (
                    <div className="mt-3 border-t border-slate-200 pt-2 text-xs">
                      <PartnerRows
                        title={columnIndex === 0 ? "الشركاء / المساهمون قبل التعديل" : "الشركاء / المساهمون بعد التعديل"}
                        partners={columnIndex === 0 ? beforePartners : displayedAfterPartners}
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>

            {error && <p role="alert" className="mt-4 rounded-lg bg-rose-50 p-3 text-sm font-bold text-rose-700">{error}</p>}

            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button type="button" onClick={() => setIsOpen(false)} disabled={isSaving} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-bold text-slate-700 disabled:opacity-50">
                إلغاء
              </button>
              <button type="button" onClick={confirmSync} disabled={isSaving} className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-extrabold text-white disabled:opacity-50">
                <CheckCircle2 className="h-4 w-4" />
                {isSaving ? "جارٍ ترحيل التعديلات..." : "تأكيد الاعتماد وتحديث الشركة"}
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
