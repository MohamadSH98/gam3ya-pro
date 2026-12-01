"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ExternalLink, Trash2 } from "lucide-react";
import {
  convertIncorporationToCompanyAction,
  deleteIncorporationAction,
} from "@/app/(dashboard)/incorporations/actions";
import { IncorporationPackButton } from "@/components/IncorporationPackButton";

export interface IncorporationListRecord {
  id: string;
  entity_type: string;
  law_type: string;
  proposed_name_ar: string;
  trade_name_ar: string;
  status: string;
  converted_company_id: string | null;
  payload: Record<string, unknown>;
  zip_storage_path: string | null;
  created_at: string;
}

const entityLabels: Record<string, string> = {
  sole_proprietorship: "منشأة فردية",
  one_person: "شركة الشخص الواحد",
  llc: "شركة ذات مسؤولية محدودة",
  jsc: "شركة مساهمة",
  general_partnership: "شركة تضامن",
  limited_partnership: "شركة توصية بسيطة",
};

const statusLabels: Record<string, string> = {
  draft: "مسودة",
  generated: "تم إنشاء الحزمة",
  converted_to_company: "نُقلت إلى الشركات",
};

export function IncorporationList({ records }: { records: IncorporationListRecord[] }) {
  const router = useRouter();
  const [selected, setSelected] = useState<IncorporationListRecord | null>(null);
  const [registerNumber, setRegisterNumber] = useState("");
  const [registerOffice, setRegisterOffice] = useState("");
  const [registerDate, setRegisterDate] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  async function remove(record: IncorporationListRecord) {
    if (!window.confirm(`هل تريد حذف ملف تأسيس «${record.proposed_name_ar}»؟`)) return;
    setBusy(record.id);
    setError("");
    const result = await deleteIncorporationAction({ id: record.id });
    setBusy("");
    if (result.error) {
      setError(result.error);
      return;
    }
    router.refresh();
  }

  async function convert() {
    if (!selected) return;
    setBusy(selected.id);
    setError("");
    const result = await convertIncorporationToCompanyAction({
      id: selected.id,
      registerNumber,
      registerOffice,
      registerDate,
    });
    setBusy("");
    if (result.error) {
      setError(result.error);
      return;
    }
    setSelected(null);
    router.push(`/companies`);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-bold text-rose-800">{error}</div>}
      {!records.length ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
          <h2 className="text-base font-extrabold text-slate-900">لا توجد ملفات تأسيس بعد</h2>
          <p className="mt-2 text-sm leading-6 text-slate-500">ابدأ مسودة جديدة من المراحل الأربع، ثم احفظها للرجوع إليها.</p>
        </div>
      ) : records.map((record) => (
        <article key={record.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">{record.trade_name_ar || record.proposed_name_ar}</h2>
              <p className="mt-1 text-xs text-slate-500">{entityLabels[record.entity_type] || record.entity_type} · {record.law_type} · {new Date(record.created_at).toLocaleDateString("ar-EG")}</p>
              <span className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-[11px] font-extrabold ${record.status === "converted_to_company" ? "bg-emerald-100 text-emerald-800" : record.status === "generated" ? "bg-blue-100 text-blue-800" : "bg-amber-100 text-amber-900"}`}>
                {statusLabels[record.status] || record.status}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              <IncorporationPackButton incorporationId={record.id} hasStoredPack={Boolean(record.zip_storage_path)} />
              {record.status !== "converted_to_company" && (
                <>
                  {record.status === "draft" && <Link href={`/incorporations/new?id=${record.id}`} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50">استكمال المسودة</Link>}
                  <button type="button" onClick={() => {
                    setSelected(record);
                    setRegisterNumber("");
                    setRegisterOffice("");
                    setRegisterDate("");
                    setError("");
                  }} className="rounded-lg bg-amber-500 px-3 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-400">
                    نقل إلى قائمة الشركات (بعد صدور السجل)
                  </button>
                </>
              )}
              {record.converted_company_id && <Link href="/companies" className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800">فتح الشركات<ExternalLink className="h-3.5 w-3.5" /></Link>}
              <button type="button" onClick={() => void remove(record)} disabled={Boolean(busy)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50 disabled:opacity-50">
                <Trash2 className="h-4 w-4" />حذف
              </button>
            </div>
          </div>
          <div className="mt-4 grid gap-2 border-t border-slate-100 pt-3 text-xs sm:grid-cols-3">
            <p><span className="text-slate-500">رأس المال: </span><b>{String(record.payload.issuedCapital ?? record.payload.capital ?? "—")} ج.م</b></p>
            <p><span className="text-slate-500">المؤسسون/الشركاء: </span><b>{Array.isArray(record.payload.founders) ? record.payload.founders.length : "—"}</b></p>
            <p><span className="text-slate-500">ملفات حزمة التأسيس: </span><b>{record.zip_storage_path ? "متاحة في التخزين الآمن" : record.status === "generated" ? "تُنزل مباشرة عند التوليد" : "لم تُولد بعد"}</b></p>
          </div>
        </article>
      ))}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !busy) setSelected(null);
        }}>
          <section role="dialog" aria-modal="true" aria-labelledby="convert-title" className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-2xl">
            <h2 id="convert-title" className="text-lg font-extrabold text-slate-900">نقل بعد صدور السجل التجاري</h2>
            <p className="mt-1 text-xs leading-5 text-slate-500">سيتم إنشاء سجل شركة ونسخ بيانات المؤسسين إلى قائمة الأطراف. راجع البيانات قبل الإتمام.</p>
            <div className="mt-4 space-y-3">
              <label className="block text-xs font-bold text-slate-700">رقم السجل التجاري<input required value={registerNumber} onChange={(event) => setRegisterNumber(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm" /></label>
              <label className="block text-xs font-bold text-slate-700">مكتب السجل التجاري<input required value={registerOffice} onChange={(event) => setRegisterOffice(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm" /></label>
              <label className="block text-xs font-bold text-slate-700">تاريخ القيد<input required type="date" value={registerDate} onChange={(event) => setRegisterDate(event.target.value)} className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm" /></label>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setSelected(null)} disabled={Boolean(busy)} className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700">إلغاء</button>
              <button type="button" onClick={() => void convert()} disabled={Boolean(busy) || !registerNumber.trim() || !registerOffice.trim() || !registerDate}
                className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-extrabold text-slate-950 disabled:opacity-50">تأكيد النقل</button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
