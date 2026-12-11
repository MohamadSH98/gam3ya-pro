"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FileCheck2, Plus, ScanLine, ShieldCheck, Trash2 } from "lucide-react";
import {
  COMPANY_TYPE_LABELS,
  DEFAULT_ARTICLE_MAPPING,
  type CompanyType,
  type LawType,
  type PartnerRoleType,
} from "@/types/legal";
import type { ExtractedCompanyData } from "@/lib/ocr/schema";
import { createCompanyAction } from "@/app/(dashboard)/companies/actions";
import { OcrSplitView } from "./OcrSplitView";
import { LegalHint } from "@/components/ui/LegalHint";

type PartnerDraft = {
  partner_type: "natural" | "legal";
  partner_role_type: PartnerRoleType;
  full_name: string;
  gender: "male" | "female";
  nationality: string;
  id_type: "national_id" | "passport";
  id_number: string;
  id_expiry_date: string;
  address: string;
  commercial_register_number: string;
  legal_representative_name: string;
  legal_representative_nationality: string;
  shares: number;
  is_manager: boolean;
  authority_type: "sole" | "joint" | "limited";
};

export function CompanyForm() {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [nameAr, setNameAr] = useState("");
  const [companyType, setCompanyType] = useState<CompanyType>("llc");
  const [lawType, setLawType] = useState<LawType>("law_159_1981");
  const [isPublicSub, setIsPublicSub] = useState(false);
  const [isRepOffice, setIsRepOffice] = useState(false);
  const [targetTransform, setTargetTransform] = useState<"llc" | "jsc">("llc");
  const [registerNumber, setRegisterNumber] = useState("");
  const [unifiedRegisterNum, setUnifiedRegisterNum] = useState("");
  const [entityNationalNum, setEntityNationalNum] = useState("");
  const [registerOffice, setRegisterOffice] = useState("استثمار القاهرة");
  const [registerDate, setRegisterDate] = useState("");
  const [registerExpiryDate, setRegisterExpiryDate] = useState("");
  const [address, setAddress] = useState("");
  const [capital, setCapital] = useState(50000);
  const [authorizedCapital, setAuthorizedCapital] = useState<number | "">("");
  const [totalShares, setTotalShares] = useState(500);
  const [noticeDays, setNoticeDays] = useState(15);
  const [purposeText, setPurposeText] = useState("");
  const [currentAuditor, setCurrentAuditor] = useState("");
  const [articles, setArticles] = useState(DEFAULT_ARTICLE_MAPPING);

  const [partners, setPartners] = useState<PartnerDraft[]>([
    {
      partner_type: "natural",
      partner_role_type: "partner",
      full_name: "",
      gender: "male",
      nationality: "مصري",
      id_type: "national_id",
      id_number: "",
      id_expiry_date: "",
      address: "",
      commercial_register_number: "",
      legal_representative_name: "",
      legal_representative_nationality: "مصري",
      shares: 250,
      is_manager: true,
      authority_type: "sole",
    },
    {
      partner_type: "natural",
      partner_role_type: "partner",
      full_name: "",
      gender: "male",
      nationality: "مصري",
      id_type: "national_id",
      id_number: "",
      id_expiry_date: "",
      address: "",
      commercial_register_number: "",
      legal_representative_name: "",
      legal_representative_nationality: "مصري",
      shares: 250,
      is_manager: false,
      authority_type: "sole",
    },
  ]);

  function applyOcrData(data: ExtractedCompanyData) {
    if (data.name_ar) setNameAr(data.name_ar);
    setCompanyType(data.company_type);
    setLawType(data.law_type);
    if (data.register_number) setRegisterNumber(data.register_number);
    if (data.register_office) setRegisterOffice(data.register_office);
    if (data.register_date) setRegisterDate(data.register_date);
    if (data.address) setAddress(data.address);
    if (data.capital > 0) setCapital(data.capital);
    if (data.total_shares > 0) setTotalShares(data.total_shares);
    if (data.purpose_text) setPurposeText(data.purpose_text);
    if (data.current_auditor) setCurrentAuditor(data.current_auditor);
    if (data.partners.length > 0) {
      setPartners(
        data.partners.map((p) => ({
          partner_type: p.partner_type,
          partner_role_type: p.partner_role_type,
          full_name: p.full_name,
          gender: p.gender,
          nationality: p.nationality,
          id_type: p.id_type,
          id_number: p.id_number,
          id_expiry_date: p.id_expiry_date || "",
          address: p.address,
          commercial_register_number: p.commercial_register_number || "",
          legal_representative_name: p.legal_representative_name || "",
          legal_representative_nationality: p.legal_representative_nationality || "مصري",
          shares: p.shares,
          is_manager: p.is_manager,
          authority_type: "sole",
        }))
      );
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    const res = await createCompanyAction({
      name_ar: nameAr,
      company_type: companyType,
      law_type: lawType,
      is_public_subscription: isPublicSub,
      is_rep_office: isRepOffice,
      target_transformed_type: targetTransform,
      register_number: registerNumber,
      unified_register_num: unifiedRegisterNum || undefined,
      entity_national_num: entityNationalNum || undefined,
      register_office: registerOffice,
      register_date: registerDate || null,
      register_expiry_date: registerExpiryDate || null,
      address,
      capital: Number(capital),
      authorized_capital: authorizedCapital === "" ? null : Number(authorizedCapital),
      total_shares: Number(totalShares),
      current_auditor: currentAuditor || undefined,
      purpose_text: purposeText,
      invitation_notice_days: Number(noticeDays),
      article_mapping: articles,
      partners: partners.map((p) => ({
        ...p,
        shares: Number(p.shares),
        id_expiry_date: p.id_expiry_date || null,
      })),
    });
    setSaving(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    router.push("/companies");
  }

  const sharesSum = partners.reduce((s, p) => s + Number(p.shares || 0), 0);

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
      <form onSubmit={handleSubmit} className="order-last space-y-5 lg:order-first lg:col-span-7">
        {error && <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-bold">{error}</div>}

        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 flex items-center gap-2 text-xs text-emerald-900">
          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>بيانات هذه الشركة ومستنداتها مشفرة بتشفير AES-256-GCM ومقصورة على مكتبك فقط، ويمكنك حذفها نهائياً في أي وقت من صفحة الشركات.</span>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm space-y-4">
          <h3 className="text-sm font-extrabold text-slate-900">1. البيانات الأساسية والسمة التجارية</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-600">الاسم التجاري (بالعربية) <LegalHint>اكتب الاسم كما ورد في مستخرج السجل التجاري أو عقد التأسيس.</LegalHint></label>
              <input placeholder="مثال: النور للتجارة والاستثمار" value={nameAr} onChange={(e) => setNameAr(e.target.value)} required className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">الشكل القانوني (كافة الأشكال المصرية)</label>
              <select value={companyType} onChange={(e) => setCompanyType(e.target.value as CompanyType)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
                {(Object.entries(COMPANY_TYPE_LABELS) as Array<[CompanyType, string]>).map(([val, label]) => (
                  <option key={val} value={val}>{label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">القانون الحاكم</label>
              <select value={lawType} onChange={(e) => setLawType(e.target.value as LawType)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
                <option value="law_159_1981">قانون الشركات رقم 159 لسنة 1981 (تعديلات 2026)</option>
                <option value="law_72_2017">قانون الاستثمار رقم 72 لسنة 2017</option>
                <option value="law_17_1999">قانون التجارة رقم 17 لسنة 1999 (شركات الأشخاص)</option>
              </select>
            </div>

            {companyType === "jsc" && (
              <>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">رأس المال المرخص به (اختياري — بحد أقصى 10 أمثال)</label>
                  <input type="number" value={authorizedCapital} onChange={(e) => setAuthorizedCapital(e.target.value ? Number(e.target.value) : "")} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
                </div>
                <div className="flex items-end pb-2">
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700">
                    <input type="checkbox" checked={isPublicSub} onChange={(e) => setIsPublicSub(e.target.checked)} />
                    <span>شركة مساهمة اكتتاب عام (حد أدنى 500,000 ج.م)</span>
                  </label>
                </div>
              </>
            )}

            {companyType === "sole_to_corp" && (
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">الشكل القانوني المستهدف للتحول (نوفمبر 2026)</label>
                <select value={targetTransform} onChange={(e) => setTargetTransform(e.target.value as "llc" | "jsc")} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
                  <option value="llc">التحول إلى شركة ذات مسئولية محدودة (ش.ذ.م.م)</option>
                  <option value="jsc">التحول إلى شركة مساهمة مصرية (ش.م.م)</option>
                </select>
              </div>
            )}

            {companyType === "foreign_branch" && (
              <div className="flex items-end pb-2">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700">
                  <input type="checkbox" checked={isRepOffice} onChange={(e) => setIsRepOffice(e.target.checked)} />
                  <span>مكتب تمثيل علمي/فني غير تجاري (المواد 174-177)</span>
                </label>
              </div>
            )}

            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-600">رقم السجل التجاري <LegalHint>طابق رقم القيد حرفياً مع المستند الأصلي قبل الحفظ.</LegalHint></label>
              <input inputMode="numeric" placeholder="رقم القيد كما يظهر بالمستخرج" value={registerNumber} onChange={(e) => setRegisterNumber(e.target.value)} required className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">مكتب السجل التجاري</label>
              <input value={registerOffice} onChange={(e) => setRegisterOffice(e.target.value)} required className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">تاريخ مستخرج السجل التجاري</label>
              <input type="date" value={registerDate} onChange={(e) => setRegisterDate(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">الرقم الموحد للسجل التجاري (اختياري)</label>
              <input inputMode="numeric" placeholder="الرقم الموحد" value={unifiedRegisterNum} onChange={(e) => setUnifiedRegisterNum(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">الرقم القومي للمنشأة (اختياري)</label>
              <input inputMode="numeric" placeholder="الرقم القومي للمنشأة" value={entityNationalNum} onChange={(e) => setEntityNationalNum(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">صلاحية السجل / ساري حتى (اختياري)</label>
              <input type="date" value={registerExpiryDate} onChange={(e) => setRegisterExpiryDate(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
        </div>

        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 flex items-center gap-2 text-xs text-emerald-900">
          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>بيانات هذه الشركة ومستنداتها مشفرة بتشفير AES-256-GCM ومقصورة على مكتبك فقط، ويمكنك حذفها نهائياً في أي وقت من صفحة الشركات.</span>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm space-y-4">
          <h3 className="text-sm font-extrabold text-slate-900">2. رأس المال والعنوان والغرض</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">مهلة الدعوة بالعقد (أيام)</label>
              <input type="number" value={noticeDays} onChange={(e) => setNoticeDays(Number(e.target.value))} min={1} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-600">رأس المال (ج.م) <LegalHint>راجع القيمة الرقمية في السجل أو عقد التأسيس، وتأكد من العملة قبل المتابعة.</LegalHint></label>
              <input type="number" inputMode="decimal" placeholder="مثال: 500000" value={capital} onChange={(e) => setCapital(Number(e.target.value))} required className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums" />
            </div>
            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-bold text-slate-600">إجمالي الحصص / الأسهم <LegalHint>يجب أن يطابق إجمالي حصص أو أسهم الشركاء الواردة في مستندات الشركة.</LegalHint></label>
              <input type="number" inputMode="numeric" placeholder="إجمالي الحصص أو الأسهم" value={totalShares} onChange={(e) => setTotalShares(Number(e.target.value))} required className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">مراقب الحسابات الحالي</label>
              <input value={currentAuditor} onChange={(e) => setCurrentAuditor(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">المركز الرئيسي</label>
            <input value={address} onChange={(e) => setAddress(e.target.value)} required className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">غرض الكيان الحالي</label>
            <textarea rows={2} value={purposeText} onChange={(e) => setPurposeText(e.target.value)} required className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
          <h3 className="text-sm font-extrabold text-slate-900">أرقام المواد الديناميكية حسب العقد</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
            {(
              [
                ["name", "مادة الاسم"],
                ["purpose", "مادة الغرض"],
                ["address", "مادة المقر"],
                ["capital", "مادة رأس المال"],
                ["management_appointment", "مادة تعيين الإدارة"],
                ["management_powers", "مادة صلاحيات الإدارة"],
                ["auditor", "مادة مراقب الحسابات"],
              ] as const
            ).map(([key, label]) => (
              <div key={key}>
                <label className="block font-bold text-slate-600 mb-1">{label}</label>
                <input
                  type="number"
                  value={articles[key]}
                  onChange={(e) => setArticles({ ...articles, [key]: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                />
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 flex items-center gap-2 text-xs text-emerald-900">
          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>بيانات هذه الشركة ومستنداتها مشفرة بتشفير AES-256-GCM ومقصورة على مكتبك فقط، ويمكنك حذفها نهائياً في أي وقت من صفحة الشركات.</span>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">3. هيكل الشركاء والمديرين</h3>
              {companyType !== "foreign_branch" && (
                <p className={`text-xs font-bold ${sharesSum === totalShares ? "text-emerald-600" : "text-rose-600"}`}>
                  إجمالي الحصص/الأسهم المدخلة: {sharesSum} / {totalShares}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() =>
                setPartners([
                  ...partners,
                  {
                    partner_type: "natural",
                    partner_role_type: "partner",
                    full_name: "",
                    gender: "male",
                    nationality: "مصري",
                    id_type: "national_id",
                    id_number: "",
                    id_expiry_date: "",
                    address: "",
                    commercial_register_number: "",
                    legal_representative_name: "",
                    legal_representative_nationality: "مصري",
                    shares: 0,
                    is_manager: false,
                    authority_type: "sole",
                  },
                ])
              }
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold flex items-center gap-1"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة طرف</span>
            </button>
          </div>

          <div className="space-y-3">
            {partners.map((p, idx) => (
              <div key={idx} className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={p.partner_type}
                      onChange={(e) => { const n = [...partners]; n[idx].partner_type = e.target.value as "natural" | "legal"; setPartners(n); }}
                      className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-bold bg-white"
                    >
                      <option value="natural">شخص طبيعي</option>
                      <option value="legal">شخص اعتباري (شركة)</option>
                    </select>
                    <select
                      value={p.partner_role_type}
                      onChange={(e) => { const n = [...partners]; n[idx].partner_role_type = e.target.value as PartnerRoleType; setPartners(n); }}
                      className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-bold bg-white"
                    >
                      <option value="partner">شريك (ش.ذ.م.م)</option>
                      <option value="owner">مالك (شخص واحد)</option>
                      <option value="shareholder">مساهم (ش.م.م)</option>
                      <option value="board_chairman">رئيس مجلس إدارة</option>
                      <option value="board_member">عضو مجلس إدارة</option>
                      <option value="general_partner">شريك متضامن</option>
                      <option value="limited_partner">شريك موصي</option>
                      <option value="branch_manager">مدير فرع / مكتب تمثيل</option>
                    </select>
                    <label className="inline-flex items-center gap-1.5 text-xs font-bold">
                      <input type="checkbox" checked={p.is_manager} onChange={(e) => { const n = [...partners]; n[idx].is_manager = e.target.checked; setPartners(n); }} />
                      <span>له حق الإدارة</span>
                    </label>
                  </div>
                  {partners.length > 1 && (
                    <button type="button" onClick={() => setPartners(partners.filter((_, i) => i !== idx))} className="text-rose-600 p-1">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5 text-xs">
                  <input placeholder="الاسم الكامل" value={p.full_name} onChange={(e) => { const n = [...partners]; n[idx].full_name = e.target.value; setPartners(n); }} required className="rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white" />
                  <input placeholder="الجنسية" value={p.nationality} onChange={(e) => { const n = [...partners]; n[idx].nationality = e.target.value; setPartners(n); }} className="rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white" />
                  <input placeholder={p.partner_type === "legal" ? "رقم السجل التجاري" : "الرقم القومي / جواز السفر"} value={p.partner_type === "legal" ? p.commercial_register_number : p.id_number} onChange={(e) => { const n = [...partners]; if (p.partner_type === "legal") n[idx].commercial_register_number = e.target.value; else n[idx].id_number = e.target.value; setPartners(n); }} className="rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white" />
                  <input type="number" placeholder="الحصص / الأسهم" value={p.shares} onChange={(e) => { const n = [...partners]; n[idx].shares = Number(e.target.value); setPartners(n); }} className="rounded-lg border border-slate-300 px-2.5 py-1.5 bg-white font-bold" />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold text-sm">
            {saving ? "جاري الحفظ..." : "حفظ بيانات الكيان"}
          </button>
        </div>
      </form>
      <aside className="order-first space-y-4 lg:sticky lg:top-6 lg:order-last lg:col-span-5 lg:max-h-[calc(100vh-3rem)] lg:self-start lg:overflow-y-auto">
        <OcrSplitView onExtracted={applyOcrData} />
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <h3 className="mb-3 text-sm font-extrabold text-slate-900">إرشادات القراءة والمراجعة</h3>
          <div className="space-y-3 text-xs leading-6 text-slate-600">
            <p className="flex gap-2"><FileCheck2 className="mt-1 h-4 w-4 shrink-0 text-amber-600" /><span><strong className="text-slate-800">ما الذي يُنصح برفعه؟</strong><br />مستخرج السجل التجاري الحديث كاملاً (شاملاً صفحة التأشيرات الأخيرة إن وُجدت) أو عقد التأسيس / النظام الأساسي.</span></p>
            <p className="flex gap-2"><ScanLine className="mt-1 h-4 w-4 shrink-0 text-amber-600" /><span><strong className="text-slate-800">نصائح لدقة قراءة 100%:</strong><br />صوّر الصفحة كاملة بإضاءة جيدة بدون ظل أو انعكاس على الأرقام والأختام — ملفات الـ PDF الأصلية تعطي أعلى دقة.</span></p>
            <p className="flex gap-2"><ShieldCheck className="mt-1 h-4 w-4 shrink-0 text-amber-600" /><span><strong className="text-slate-800">قاعدة المراجعة القانونية:</strong><br />القراءة الذكية توفّر وقت الكتابة؛ راجع دائماً رقم القيد، رأس المال، والرقم القومي مقارنةً بالمستند الأصلي قبل الحفظ.</span></p>
          </div>
        </div>
      </aside>
    </div>
  );
}
