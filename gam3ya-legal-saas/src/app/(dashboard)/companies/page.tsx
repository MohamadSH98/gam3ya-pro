import Link from "next/link";
import { Building2, Plus } from "lucide-react";
import { getAuthenticatedContext } from "@/lib/supabase/server";
import { formatDateDMY, formatEGP } from "@/lib/utils";
import { DeleteCompanyButton } from "@/components/DeleteCompanyButton";
import {
  COMMERCIAL_REGISTER_WARNING,
  isCommercialRegisterOver90Days,
} from "@/lib/legal/commercial-register";
import { isPhase2MigrationMissing, PHASE2_MIGRATION_MESSAGE } from "@/lib/legal/phase2-schema";
import { COMPANY_TYPE_LABELS, type CompanyAnnotationRecord, type CompanyType } from "@/types/legal";

type SnapshotObject = Record<string, unknown>;

function partnerRoleLabel(value: unknown): string {
  const labels: Record<string, string> = {
    partner: "شريك",
    owner: "مالك",
    shareholder: "مساهم",
    board_chairman: "رئيس مجلس الإدارة",
    board_member: "عضو مجلس الإدارة",
    general_partner: "شريك متضامن",
    limited_partner: "شريك موصي",
    branch_manager: "مدير فرع",
  };
  return typeof value === "string" ? labels[value] || "" : "";
}

function asSnapshotObject(value: unknown): SnapshotObject {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as SnapshotObject)
    : {};
}

function AnnotationSnapshot({ title, snapshot }: { title: string; snapshot: unknown }) {
  const root = asSnapshotObject(snapshot);
  const company = asSnapshotObject(root.company);
  const partners = Array.isArray(root.partners) ? root.partners.map(asSnapshotObject) : [];
  const details: Array<[string, string]> = [
    ["اسم الشركة", String(company.name_ar || "—")],
    ["المركز الرئيسي", String(company.address || "—")],
    ["رأس المال", `${formatEGP(Number(company.capital) || 0)} ج.م`],
    ["عدد الحصص/الأسهم", formatEGP(Number(company.total_shares) || 0)],
    ["الغرض", String(company.purpose_text || "—")],
    ["مراقب الحسابات", String(company.current_auditor || "—")],
  ];

  return (
    <details className="rounded-lg border border-slate-200 bg-white p-2">
      <summary className="cursor-pointer text-xs font-extrabold text-slate-700">{title}</summary>
      <dl className="mt-2 space-y-1 text-[11px]">
        {details.map(([label, value]) => (
          <div key={label} className="grid grid-cols-[110px_1fr] gap-2">
            <dt className="font-bold text-slate-500">{label}</dt>
            <dd className="break-words">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-[11px] font-bold text-slate-600">الشركاء / المساهمون:</p>
      {partners.length ? (
        <ul className="mt-1 space-y-1 text-[11px]">
          {partners.map((partner, index) => (
            <li
              key={`${String(partner.id || partner.full_name)}-${index}`}
              className="flex flex-wrap justify-between gap-x-3"
            >
              <span>
                {String(partner.full_name || "—")}
                {partner.is_manager === true ? " — مدير" : ""}
                {partnerRoleLabel(partner.partner_role_type)
                  ? ` — ${partnerRoleLabel(partner.partner_role_type)}`
                  : ""}
                {partner.is_current === false ? " (غير حالي)" : ""}
              </span>
              <span>
                {formatEGP(Number(partner.shares) || 0)} —{" "}
                {Number(partner.percentage || 0).toFixed(2)}%
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-[11px] text-slate-500">لا توجد بيانات أطراف محفوظة في اللقطة.</p>
      )}
    </details>
  );
}

export default async function CompaniesPage() {
  const auth = await getAuthenticatedContext();
  if (!auth) return null;

  const { data: companies } = await auth.supabase
    .from("companies")
    .select(
      "id, name_ar, company_type, law_type, register_number, register_office, register_date, capital, total_shares",
    )
    .order("created_at", { ascending: false });
  const annotationResult = await auth.supabase
    .from("company_annotations")
    .select(
      "id, firm_id, company_id, assembly_id, annotation_date, summary_ar, amendment_types, before_snapshot, after_snapshot, approved_by, created_at",
    )
    .order("annotation_date", { ascending: false });
  const annotations = (annotationResult.data || []) as CompanyAnnotationRecord[];
  const migrationMissing = isPhase2MigrationMissing(annotationResult.error);

  return (
    <div className="space-y-5">
      {migrationMissing && (
        <div
          role="status"
          className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm font-bold text-amber-900"
        >
          {PHASE2_MIGRATION_MESSAGE}
        </div>
      )}
      {annotationResult.error && !migrationMissing && (
        <div
          role="status"
          className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm font-bold text-rose-800"
        >
          تعذر تحميل سجل التأشيرات التاريخي. يرجى إعادة المحاولة أو مراجعة مسؤول النظام.
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">شركاتي المسجلة</h1>
          <p className="text-xs text-slate-500">
            بيانات شركات ومستندات مكتبك محفوظة ومعزولة بسرية تامة وقابلة للحذف في أي وقت
          </p>
        </div>
        {companies && companies.length > 0 && (
          <Link
            href="/companies/new"
            className="flex shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-l from-blue-700 to-indigo-700 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:from-blue-600 hover:to-indigo-600"
          >
            <Plus className="h-4 w-4" />
            <span>إضافة شركة جديدة</span>
          </Link>
        )}
      </div>

      {!companies || companies.length === 0 ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-8 shadow-sm sm:p-12">
          <div className="mx-auto flex max-w-md flex-col items-center text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-700">
              <Building2 className="h-7 w-7" />
            </span>
            <h2 className="mt-4 text-base font-extrabold text-slate-900">
              ابدأ بإضافة أول شركة لمكتبك
            </h2>
            <p className="mt-1 text-sm leading-6 text-slate-500">
              أضف بيانات الشركة يدوياً أو ارفع السجل التجاري والعقد للقراءة الذكية (OCR) وحفظ ملفها
              بشكل دائم.
            </p>
            <Link
              href="/companies/new"
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-blue-700 to-indigo-700 px-5 py-2.5 text-xs font-extrabold text-white shadow-sm hover:from-blue-600 hover:to-indigo-600"
            >
              <Plus className="h-4 w-4" />
              <span>إضافة شركة جديدة</span>
            </Link>
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                <tr>
                  <th className="p-3.5 text-start whitespace-nowrap">اسم الشركة</th>
                  <th className="p-3.5 text-start whitespace-nowrap">الشكل القانوني</th>
                  <th className="p-3.5 text-start whitespace-nowrap">السجل التجاري</th>
                  <th className="p-3.5 text-start whitespace-nowrap">رأس المال</th>
                  <th className="p-3.5 text-start whitespace-nowrap">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {companies.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="p-3.5 font-bold text-slate-900">
                      <div className="space-y-2">
                        <p className="whitespace-nowrap">{c.name_ar}</p>
                        {isCommercialRegisterOver90Days(c.register_date) && (
                          <p className="max-w-md rounded-lg border border-amber-300 bg-amber-50 p-2 text-[11px] font-bold leading-5 text-amber-900">
                            {COMMERCIAL_REGISTER_WARNING}
                          </p>
                        )}
                        {!migrationMissing && (
                          <details className="max-w-xl rounded-lg border border-slate-200 bg-slate-50 p-2">
                            <summary className="cursor-pointer text-[11px] font-extrabold text-slate-700">
                              سجل التأشيرات التاريخي (
                              {annotations.filter((annotation) => annotation.company_id === c.id).length}
                              )
                            </summary>
                            <div className="mt-2 space-y-2">
                              {annotations
                                .filter((annotation) => annotation.company_id === c.id)
                                .map((annotation) => (
                                  <article
                                    key={annotation.id}
                                    className="rounded-xl border border-slate-200 bg-white p-3"
                                  >
                                    <p className="text-[11px] font-extrabold text-slate-800">
                                      {formatDateDMY(annotation.annotation_date)} —{" "}
                                      {annotation.summary_ar}
                                    </p>
                                    <div className="mt-2 grid gap-2 md:grid-cols-2">
                                      <AnnotationSnapshot
                                        title="قبل التعديل"
                                        snapshot={annotation.before_snapshot}
                                      />
                                      <AnnotationSnapshot
                                        title="بعد التعديل"
                                        snapshot={annotation.after_snapshot}
                                      />
                                    </div>
                                  </article>
                                ))}
                              {!annotations.some((annotation) => annotation.company_id === c.id) && (
                                <p className="text-[11px] text-slate-500">
                                  لا توجد تأشيرات مسجلة لهذه الشركة بعد.
                                </p>
                              )}
                            </div>
                          </details>
                        )}
                      </div>
                    </td>
                    <td className="p-3.5 text-xs font-semibold whitespace-nowrap text-slate-700">
                      {COMPANY_TYPE_LABELS[c.company_type as CompanyType] || c.company_type}
                    </td>
                    <td className="p-3.5 text-xs whitespace-nowrap text-slate-600">
                      {c.register_number} ({c.register_office})
                    </td>
                    <td className="p-3.5 text-xs font-bold tabular-nums whitespace-nowrap text-slate-900">
                      {formatEGP(Number(c.capital))} ج.م
                    </td>
                    <td className="p-3.5">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                        <Link
                          href={`/assemblies/new?companyId=${c.id}`}
                          className="text-xs font-bold text-blue-700 hover:underline"
                        >
                          كتابة جمعية
                        </Link>
                        <DeleteCompanyButton companyId={c.id} companyName={c.name_ar} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
