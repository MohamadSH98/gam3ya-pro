"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, Download, FileArchive, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { validateAssemblyCompliance } from "@/lib/legal/validator";
import { computeShareTransfers } from "@/lib/legal/transfers";
import { generateAssemblyAction } from "@/app/(dashboard)/assemblies/actions";
import { COMPANY_TYPE_LABELS, type CompanyRecord, type FirmFixedData, type PartnerRecord } from "@/types/legal";
import { formatEGP } from "@/lib/utils";

interface CompanyWithPartners extends CompanyRecord {
  partners: PartnerRecord[];
}

export function AssemblyWizard({
  companies,
  firmFixedData,
  initialCompanyId,
}: {
  companies: CompanyWithPartners[];
  firmFixedData: FirmFixedData;
  initialCompanyId?: string;
}) {
  const [selectedId, setSelectedId] = useState(initialCompanyId || companies[0]?.id || "");
  const company = companies.find((c) => c.id === selectedId);

  const [assemblyDate, setAssemblyDate] = useState("2026-12-08");
  const [invitationDate, setInvitationDate] = useState("2026-11-22");
  const [meetingNumber, setMeetingNumber] = useState<1 | 2>(1);
  const [attendingPct, setAttendingPct] = useState(100);
  const [approvalPct, setApprovalPct] = useState(100);
  const [waiver100, setWaiver100] = useState(false);
  const [blankMode, setBlankMode] = useState(false);
  const [includeIncorpPack, setIncludeIncorpPack] = useState(true);

  const [modifyName, setModifyName] = useState(false);
  const [newName, setNewName] = useState("");
  const [modifyPurpose, setModifyPurpose] = useState(false);
  const [newPurpose, setNewPurpose] = useState("");
  const [modifyAddress, setModifyAddress] = useState(false);
  const [newAddress, setNewAddress] = useState("");
  const [modifyShares, setModifyShares] = useState(false);
  const [modifyManagement, setModifyManagement] = useState(true);
  const [modifyAuditor, setModifyAuditor] = useState(false);
  const [hasInKindShares, setHasInKindShares] = useState(false);
  const [newAuditor, setNewAuditor] = useState(firmFixedData.default_new_auditor || "");

  const [newPartners, setNewPartners] = useState<PartnerRecord[]>(company?.partners || []);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generatedDocId, setGeneratedDocId] = useState<string | null>(null);

  if (!company) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
        يرجى إضافة شركة واحدة على الأقل قبل إنشاء جمعية أو تعديل قانوني.
      </div>
    );
  }

  function handleSelectCompany(id: string) {
    setSelectedId(id);
    const found = companies.find((c) => c.id === id);
    if (found) setNewPartners(found.partners);
    setGeneratedDocId(null);
  }

  const effectiveNewPartners = modifyShares ? newPartners : company.partners;
  const computedTransfers = modifyShares ? computeShareTransfers(company.partners, newPartners, company.share_value) : [];

  const liveReport = validateAssemblyCompliance({
    company,
    firmFixedData,
    assembly_date: assemblyDate,
    assembly_time: "11:00 صباحاً",
    meeting_number: meetingNumber,
    invitation_date: invitationDate,
    is_100_percent_waiver: waiver100,
    is_blank_template: blankMode,
    include_incorporation_pack: includeIncorpPack,
    amendments: {
      modify_name: modifyName,
      new_name_ar: newName,
      modify_purpose: modifyPurpose,
      new_purpose_text: newPurpose,
      modify_address: modifyAddress,
      new_address: newAddress,
      modify_shares: modifyShares,
      modify_management: modifyManagement,
      modify_auditor: modifyAuditor,
      new_auditor: newAuditor,
      has_in_kind_shares: hasInKindShares,
    },
    old_partners: company.partners,
    new_partners: effectiveNewPartners,
    voting_summary: {
      attending_partners_count: company.partners.length,
      total_partners_count: company.partners.length,
      attending_shares_percentage: attendingPct,
      approval_shares_percentage: approvalPct,
      quorum_met: attendingPct >= (meetingNumber === 1 ? 50 : 25),
    },
  });

  async function handleGenerate() {
    setError(null);
    setLoading(true);
    const res = await generateAssemblyAction({
      company_id: company!.id,
      assembly_date: assemblyDate,
      assembly_time: "11:00 صباحاً",
      meeting_number: meetingNumber,
      invitation_date: invitationDate,
      is_100_percent_waiver: waiver100,
      is_blank_template: blankMode,
      include_incorporation_pack: includeIncorpPack,
      amendments: {
        modify_name: modifyName,
        new_name_ar: newName,
        modify_purpose: modifyPurpose,
        new_purpose_text: newPurpose,
        modify_address: modifyAddress,
        new_address: newAddress,
        modify_shares: modifyShares,
        modify_management: modifyManagement,
        modify_auditor: modifyAuditor,
        new_auditor: newAuditor,
        has_in_kind_shares: hasInKindShares,
      },
      new_partners: effectiveNewPartners,
      attending_shares_percentage: attendingPct,
      approval_shares_percentage: approvalPct,
    });
    setLoading(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    if (res.documentId) setGeneratedDocId(res.documentId);
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-7 space-y-5">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <h2 className="text-sm font-extrabold text-slate-900">1. اختيار الكيان والتواريخ والنصاب</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-600 mb-1">الشركة / الكيان القانوني</label>
              <select value={selectedId} onChange={(e) => handleSelectCompany(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name_ar} — {COMPANY_TYPE_LABELS[c.company_type]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">تاريخ الانعقاد / القرار</label>
              <input type="date" value={assemblyDate} onChange={(e) => setAssemblyDate(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">تاريخ توجيه الدعوات</label>
              <input type="date" value={invitationDate} disabled={waiver100} onChange={(e) => setInvitationDate(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">نسبة الحضور (%) / الاجتماع</label>
              <div className="flex gap-2">
                <input type="number" min={0} max={100} value={attendingPct} onChange={(e) => setAttendingPct(Number(e.target.value))} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
                <select value={meetingNumber} onChange={(e) => setMeetingNumber(Number(e.target.value) as 1 | 2)} className="rounded-xl border border-slate-300 px-2.5 py-2 text-xs font-bold">
                  <option value={1}>اجتماع 1</option>
                  <option value={2}>اجتماع 2</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">نسبة الموافقة بالتصويت (%)</label>
              <input type="number" min={0} max={100} value={approvalPct} onChange={(e) => setApprovalPct(Number(e.target.value))} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>

          <div className="flex flex-wrap gap-4 pt-1 text-xs font-bold text-slate-700">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={waiver100} onChange={(e) => setWaiver100(e.target.checked)} />
              <span>تنازل 100% عن مهلة الدعوة</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={includeIncorpPack} onChange={(e) => setIncludeIncorpPack(e.target.checked)} />
              <span>تضمين صيغة التوكيل + قائمة مراجعة GAFI</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer text-rose-700">
              <input type="checkbox" checked={blankMode} onChange={(e) => setBlankMode(e.target.checked)} />
              <span>نسخة فارغة (***)</span>
            </label>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <h2 className="text-sm font-extrabold text-slate-900">2. التعديلات المطلوبة</h2>
          <div className="flex flex-wrap gap-2.5 text-xs font-bold">
            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-50 border">
              <input type="checkbox" checked={modifyName} onChange={(e) => setModifyName(e.target.checked)} />
              <span>تعديل الاسم (مادة {company.article_mapping.name})</span>
            </label>
            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-50 border">
              <input type="checkbox" checked={modifyPurpose} onChange={(e) => setModifyPurpose(e.target.checked)} />
              <span>تعديل الغرض (مادة {company.article_mapping.purpose})</span>
            </label>
            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-50 border">
              <input type="checkbox" checked={modifyAddress} onChange={(e) => setModifyAddress(e.target.checked)} />
              <span>تعديل المقر (مادة {company.article_mapping.address})</span>
            </label>
            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900">
              <input type="checkbox" checked={modifyShares} onChange={(e) => setModifyShares(e.target.checked)} />
              <span>بيع وتنازل حصص / تعديل شركاء (مادة {company.article_mapping.capital})</span>
            </label>
            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-50 border">
              <input type="checkbox" checked={modifyManagement} onChange={(e) => setModifyManagement(e.target.checked)} />
              <span>الإدارة والصلاحيات</span>
            </label>
            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-50 border">
              <input type="checkbox" checked={modifyAuditor} onChange={(e) => setModifyAuditor(e.target.checked)} />
              <span>مراقب الحسابات (مادة {company.article_mapping.auditor})</span>
            </label>
            {company.company_type === "jsc" && (
              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-50 border border-blue-200">
                <input type="checkbox" checked={hasInKindShares} onChange={(e) => setHasInKindShares(e.target.checked)} />
                <span>حصص عينية (تقييم خبراء نوفمبر 2026)</span>
              </label>
            )}
          </div>

          {modifyName && <input placeholder="الاسم الجديد" value={newName} onChange={(e) => setNewName(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />}
          {modifyPurpose && <textarea rows={2} placeholder="الغرض الجديد" value={newPurpose} onChange={(e) => setNewPurpose(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />}
          {modifyAddress && <input placeholder="المركز الرئيسي الجديد" value={newAddress} onChange={(e) => setNewAddress(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />}
          {modifyAuditor && <input placeholder="مراقب الحسابات الجديد" value={newAuditor} onChange={(e) => setNewAuditor(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />}

          {/* Interactive New Partners & Share Transfers Editor */}
          {modifyShares && (
            <div className="pt-3 border-t border-slate-100 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold text-slate-900">هيكل الشركاء الجديد بعد التنازل (الإجمالي المطلوب: {company.total_shares})</h3>
                <button
                  type="button"
                  onClick={() =>
                    setNewPartners([
                      ...newPartners,
                      {
                        id: `np-${Date.now()}`,
                        partner_type: "natural",
                        partner_role_type: "partner",
                        full_name: "",
                        gender: "male",
                        nationality: "مصري",
                        is_foreign: false,
                        id_number: "",
                        address: "القاهرة",
                        shares: 0,
                        percentage: 0,
                        is_manager: false,
                        has_full_authority: false,
                        authority_type: "sole",
                      },
                    ])
                  }
                  className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-bold flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>إضافة شريك جديد</span>
                </button>
              </div>

              {newPartners.map((p, idx) => (
                <div key={p.id} className="p-3 rounded-xl border border-slate-200 bg-slate-50 grid grid-cols-1 md:grid-cols-4 gap-2 text-xs">
                  <input placeholder="الاسم" value={p.full_name} onChange={(e) => { const n = [...newPartners]; n[idx] = { ...n[idx], full_name: e.target.value }; setNewPartners(n); }} className="rounded-lg border px-2 py-1.5 bg-white" />
                  <input placeholder="الجنسية" value={p.nationality} onChange={(e) => { const n = [...newPartners]; n[idx] = { ...n[idx], nationality: e.target.value }; setNewPartners(n); }} className="rounded-lg border px-2 py-1.5 bg-white" />
                  <input type="number" placeholder="الحصص" value={p.shares} onChange={(e) => { const n = [...newPartners]; n[idx] = { ...n[idx], shares: Number(e.target.value) }; setNewPartners(n); }} className="rounded-lg border px-2 py-1.5 bg-white font-bold" />
                  <div className="flex items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-1 font-bold">
                      <input type="checkbox" checked={p.is_manager} onChange={(e) => { const n = [...newPartners]; n[idx] = { ...n[idx], is_manager: e.target.checked }; setNewPartners(n); }} />
                      <span>مدير</span>
                    </label>
                    {newPartners.length > 1 && (
                      <button type="button" onClick={() => setNewPartners(newPartners.filter((_, i) => i !== idx))} className="text-rose-600">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}

              {computedTransfers.length > 0 && (
                <div className="p-3 rounded-xl bg-amber-50/60 border border-amber-200 text-xs space-y-1">
                  <p className="font-extrabold text-amber-900">عقود البيع والتنازل المحسوبة تلقائياً ({computedTransfers.length}):</p>
                  {computedTransfers.map((t, i) => (
                    <p key={i}>• عقد {i + 1}: {t.seller_name} ← {t.buyer_name} ({t.shares} حصة بقيمة {formatEGP(t.nominal_value)} ج.م)</p>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {error && <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-bold">{error}</div>}

        {generatedDocId ? (
          <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-emerald-800 font-bold text-sm">
              <CheckCircle2 className="w-5 h-5" />
              <span>تم توليد وتشفير كافة مستندات الملف بنجاح!</span>
            </div>
            <a href={`/api/documents/download/${generatedDocId}`} className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-2">
              <Download className="w-4 h-4" />
              <span>تحميل الحزمة المشفرة (.ZIP)</span>
            </a>
          </div>
        ) : (
          <button
            type="button"
            disabled={loading || !liveReport.isValid}
            onClick={handleGenerate}
            className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <FileArchive className="w-4 h-4" />
            <span>{loading ? "جاري التوليد والتشفير..." : "توليد وتشفير جميع ملفات Word وحزمها في ZIP"}</span>
          </button>
        )}
      </div>

      {/* Live Legal Compliance Panel */}
      <div className="lg:col-span-5">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3 sticky top-6">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-amber-600" />
              تقرير الفحص القانوني الفوري
            </h3>
            <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${liveReport.isValid ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"}`}>
              {liveReport.isValid ? "جاهز للتوليد" : `${liveReport.errorsCount} أخطاء مانعة`}
            </span>
          </div>

          <div className="space-y-2.5">
            {liveReport.issues.map((issue, idx) => (
              <div
                key={idx}
                className={`p-3 rounded-xl border text-xs ${
                  issue.level === "error"
                    ? "bg-rose-50 border-rose-200 text-rose-900"
                    : issue.level === "warning"
                    ? "bg-amber-50 border-amber-200 text-amber-900"
                    : "bg-blue-50 border-blue-200 text-blue-900"
                }`}
              >
                <p className="font-bold flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>{issue.title}</span>
                </p>
                <p className="mt-1 opacity-90 leading-relaxed">{issue.message}</p>
                {issue.legal_reference && <p className="mt-1 text-[11px] font-bold opacity-75">السند: {issue.legal_reference}</p>}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
