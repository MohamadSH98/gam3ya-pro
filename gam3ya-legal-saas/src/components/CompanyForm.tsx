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

function ExtractedBadge({ shown }: { shown: boolean }) {
  if (!shown) return null;
  return (
    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
      مستخرج — راجع
    </span>
  );
}

export function CompanyForm() {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ocrPopulated, setOcrPopulated] = useState<Record<string, boolean>>({});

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
    const filled: Record<string, boolean> = {};
    if (data.name_ar) {
      setNameAr(data.name_ar);
      filled.nameAr = true;
    }
    setCompanyType(data.company_type);
    setLawType(data.law_type);
    if (data.register_number) {
      setRegisterNumber(data.register_number);
      filled.registerNumber = true;
    }
    if (data.unified_register_num) {
      setUnifiedRegisterNum(data.unified_register_num);
      filled.unifiedRegisterNum = true;
    }
    if (data.entity_national_num) {
      setEntityNationalNum(data.entity_national_num);
      filled.entityNationalNum = true;
    }
    if (data.register_office) setRegisterOffice(data.register_office);
    if (data.register_date) {
      setRegisterDate(data.register_date);
      filled.registerDate = true;
    }
    if (data.register_expiry_date) {
      setRegisterExpiryDate(data.register_expiry_date);
      filled.registerExpiryDate = true;
    }
    if (data.address) {
      setAddress(data.address);
      filled.address = true;
    }
    if (data.capital > 0) {
      setCapital(data.capital);
      filled.capital = true;
    }
    if (data.total_shares > 0) {
      setTotalShares(data.total_shares);
      filled.totalShares = true;
    }
    if (data.purpose_text) {
      setPurposeText(data.purpose_text);
      filled.purposeText = true;
    }
    if (data.current_auditor) {
      setCurrentAuditor(data.current_auditor);
      filled.currentAuditor = true;
    }
    if (data.partners.length > 0) {
      filled.partners = true;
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
        })),
      );
    }
    setOcrPopulated(filled);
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
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm font-bold text-rose-700">
            {error}
          </div>
        )}

        {/* Single clean privacy assurance banner */}
        <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>
            بيانات الشركة ومستنداتها مشفرة بـ AES-256-GCM ومقصورة على مكتبك فقط، مع إمكانية الحذف
            النهائي في أي وقت.
          </span>
        </div>

        {/* Section 1 */}
        <section className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <h3 className="text-sm font-extrabold text-slate-900">
            1. البيانات الأساسية والسجل التجاري
          </h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 flex flex-wrap items-center gap-1.5 text-xs font-bold text-slate-700">
                <span>الاسم التجاري (بالعربية) *</span>
                <LegalHint>اكتب الاسم كما ورد في مستخرج السجل التجاري أو عقد التأسيس.</LegalHint>
                <ExtractedBadge shown={Boolean(ocrPopulated.nameAr)} />
              </label>
              <input
                placeholder="مثال: النور للتجارة والاستثمار"
                value={nameAr}
                onChange={(e) => setNameAr(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">الشكل القانوني</label>
              <select
                value={companyType}
                onChange={(e) => setCompanyType(e.target.value as CompanyType)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
              >
                {(Object.entries(COMPANY_TYPE_LABELS) as Array<[CompanyType, string]>).map(
                  ([val, label]) => (
                    <option key={val} value={val}>
                      {label}
                    </option>
                  ),
                )}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">القانون الحاكم</label>
              <select
                value={lawType}
                onChange={(e) => setLawType(e.target.value as LawType)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
              >
                <option value="law_159_1981">قانون الشركات رقم 159 لسنة 1981</option>
                <option value="law_72_2017">قانون الاستثمار رقم 72 لسنة 2017</option>
                <option value="law_17_1999">قانون التجارة رقم 17 لسنة 1999</option>
              </select>
            </div>

            {companyType === "jsc" && (
              <>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    رأس المال المرخص به (اختياري)
                  </label>
                  <input
                    type="number"
                    value={authorizedCapital}
                    onChange={(e) =>
                      setAuthorizedCapital(e.target.value ? Number(e.target.value) : "")
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm tabular-nums"
                  />
                </div>
                <div className="flex items-end pb-2">
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700">
                    <input
                      type="checkbox"
                      checked={isPublicSub}
                      onChange={(e) => setIsPublicSub(e.target.checked)}
                    />
                    <span>مساهمة اكتتاب عام (حد أدنى 500,000 ج.م)</span>
                  </label>
                </div>
              </>
            )}

            {companyType === "sole_to_corp" && (
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  الشكل القانوني المستهدف للتحول
                </label>
                <select
                  value={targetTransform}
                  onChange={(e) => setTargetTransform(e.target.value as "llc" | "jsc")}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
                >
                  <option value="llc">التحول إلى شركة ذات مسئولية محدودة (ش.ذ.م.م)</option>
                  <option value="jsc">التحول إلى شركة مساهمة مصرية (ش.م.م)</option>
                </select>
              </div>
            )}

            {companyType === "foreign_branch" && (
              <div className="flex items-end pb-2 sm:col-span-2">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700">
                  <input
                    type="checkbox"
                    checked={isRepOffice}
                    onChange={(e) => setIsRepOffice(e.target.checked)}
                  />
                  <span>مكتب تمثيل علمي/فني غير تجاري (المواد 174-177)</span>
                </label>
              </div>
            )}

            <div>
              <label className="mb-1 flex flex-wrap items-center gap-1.5 text-xs font-bold text-slate-700">
                <span>رقم السجل التجاري *</span>
                <LegalHint>طابق رقم القيد حرفياً مع المستند الأصلي قبل الحفظ.</LegalHint>
                <ExtractedBadge shown={Boolean(ocrPopulated.registerNumber)} />
              </label>
              <input
                inputMode="numeric"
                placeholder="رقم القيد"
                value={registerNumber}
                onChange={(e) => setRegisterNumber(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm tabular-nums"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">مكتب السجل التجاري *</label>
              <input
                value={registerOffice}
                onChange={(e) => setRegisterOffice(e.target.value)}
                required
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 flex flex-wrap items-center gap-1.5 text-xs font-bold text-slate-700">
                <span>تاريخ مستخرج السجل</span>
                <ExtractedBadge shown={Boolean(ocrPopulated.registerDate)} />
              </label>
              <input
                type="date"
                value={registerDate}
                onChange={(e) => setRegisterDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 flex flex-wrap items-center gap-1.5 text-xs font-bold text-slate-700">
                <span>صلاحية السجل (ساري حتى)</span>
                <ExtractedBadge shown={Boolean(ocrPopulated.registerExpiryDate)} />
              </label>
              <input
                type="date"
                value={registerExpiryDate}
                onChange={(e) => setRegisterExpiryDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 flex flex-wrap items-center gap-1.5 text-xs font-bold text-slate-700">
                <span>الرقم الموحد للسجل التجاري</span>
                <ExtractedBadge shown={Boolean(ocrPopulated.unifiedRegisterNum)} />
              </label>
              <input
                inputMode="numeric"
                placeholder="الرقم الموحد"
                value={unifiedRegisterNum}
                onChange={(e) => setUnifiedRegisterNum(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm tabular-nums"
              />
            </div>

            <div>
              <label className="mb-1 flex flex-wrap items-center gap-1.5 text-xs font-bold text-slate-700">
                <span>الرقم القومي للمنشأة</span>
                <ExtractedBadge shown={Boolean(ocrPopulated.entityNationalNum)} />
              </label>
              <input
                inputMode="numeric"
                placeholder="الرقم القومي للمنشأة"
                value={entityNationalNum}
                onChange={(e) => setEntityNationalNum(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm tabular-nums"
              />
            </div>
          </div>
        </section>

        {/* Section 2 */}
        <section className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <h3 className="text-sm font-extrabold text-slate-900">2. رأس المال والعنوان والغرض</h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 flex flex-wrap items-center gap-1.5 text-xs font-bold text-slate-700">
                <span>رأس المال (ج.م) *</span>
                <LegalHint>راجع القيمة الرقمية في السجل أو عقد التأسيس وتأكد من العملة.</LegalHint>
                <ExtractedBadge shown={Boolean(ocrPopulated.capital)} />
              </label>
              <input
                type="number"
                inputMode="decimal"
                placeholder="مثال: 50000"
                value={capital}
                onChange={(e) => setCapital(Number(e.target.value))}
                required
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm tabular-nums"
              />
            </div>

            <div>
              <label className="mb-1 flex flex-wrap items-center gap-1.5 text-xs font-bold text-slate-700">
                <span>إجمالي الحصص / الأسهم *</span>
                <LegalHint>يجب أن يطابق إجمالي حصص أو أسهم الشركاء في المستندات.</LegalHint>
                <ExtractedBadge shown={Boolean(ocrPopulated.totalShares)} />
              </label>
              <input
                type="number"
                inputMode="numeric"
                placeholder="مثال: 500"
                value={totalShares}
                onChange={(e) => setTotalShares(Number(e.target.value))}
                required
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm tabular-nums"
              />
            </div>

            <div>
              <label className="mb-1 flex flex-wrap items-center gap-1.5 text-xs font-bold text-slate-700">
                <span>مراقب الحسابات الحالي</span>
                <ExtractedBadge shown={Boolean(ocrPopulated.currentAuditor)} />
              </label>
              <input
                value={currentAuditor}
                onChange={(e) => setCurrentAuditor(e.target.value)}
                placeholder="الاسم كما في العقد"
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">مهلة الدعوة بالعقد (أيام)</label>
              <input
                type="number"
                value={noticeDays}
                onChange={(e) => setNoticeDays(Number(e.target.value))}
                min={1}
                className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 flex flex-wrap items-center gap-1.5 text-xs font-bold text-slate-700">
              <span>المركز الرئيسي *</span>
              <ExtractedBadge shown={Boolean(ocrPopulated.address)} />
            </label>
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              required
              placeholder="العنوان الكامل كما في السجل التجاري"
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 flex flex-wrap items-center gap-1.5 text-xs font-bold text-slate-700">
              <span>غرض الكيان الحالي *</span>
              <ExtractedBadge shown={Boolean(ocrPopulated.purposeText)} />
            </label>
            <textarea
              rows={2}
              value={purposeText}
              onChange={(e) => setPurposeText(e.target.value)}
              required
              placeholder="الأنشطة الفعلية المقيدة بالسجل"
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
            />
          </div>

          {/* Collapsible article numbers */}
          <details className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <summary className="cursor-pointer text-xs font-extrabold text-slate-700">
              تخصيص أرقام المواد في عقد الشركة (الافتراضي: {articles.name}، {articles.purpose}،{" "}
              {articles.address}، {articles.capital}، {articles.management_appointment}،{" "}
              {articles.management_powers}، {articles.auditor})
            </summary>
            <div className="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
              {(
                [
                  ["name", "مادة الاسم"],
                  ["purpose", "مادة الغرض"],
                  ["address", "مادة المقر"],
                  ["capital", "مادة رأس المال"],
                  ["management_appointment", "تعيين الإدارة"],
                  ["management_powers", "صلاحيات الإدارة"],
                  ["auditor", "مراقب الحسابات"],
                ] as const
              ).map(([key, label]) => (
                <div key={key}>
                  <label className="mb-1 block font-bold text-slate-600">{label}</label>
                  <input
                    type="number"
                    value={articles[key]}
                    onChange={(e) => setArticles({ ...articles, [key]: Number(e.target.value) })}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                  />
                </div>
              ))}
            </div>
          </details>
        </section>

        {/* Section 3 */}
        <section className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-extrabold text-slate-900">
                  3. هيكل الشركاء والمديرين
                </h3>
                <ExtractedBadge shown={Boolean(ocrPopulated.partners)} />
              </div>
              {companyType !== "foreign_branch" && (
                <p
                  className={`mt-0.5 text-xs font-bold ${
                    sharesSum === totalShares ? "text-emerald-600" : "text-rose-600"
                  }`}
                >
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
              className="flex items-center gap-1 rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-100"
            >
              <Plus className="h-4 w-4" />
              <span>إضافة طرف</span>
            </button>
          </div>

          <div className="space-y-3">
            {partners.map((p, idx) => (
              <div
                key={idx}
                className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={p.partner_type}
                      onChange={(e) => {
                        const n = [...partners];
                        n[idx].partner_type = e.target.value as "natural" | "legal";
                        setPartners(n);
                      }}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold"
                    >
                      <option value="natural">شخص طبيعي</option>
                      <option value="legal">شخص اعتباري (شركة)</option>
                    </select>
                    <select
                      value={p.partner_role_type}
                      onChange={(e) => {
                        const n = [...partners];
                        n[idx].partner_role_type = e.target.value as PartnerRoleType;
                        setPartners(n);
                      }}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold"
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
                    <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700">
                      <input
                        type="checkbox"
                        checked={p.is_manager}
                        onChange={(e) => {
                          const n = [...partners];
                          n[idx].is_manager = e.target.checked;
                          setPartners(n);
                        }}
                      />
                      <span>له حق الإدارة</span>
                    </label>
                  </div>
                  {partners.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setPartners(partners.filter((_, i) => i !== idx))}
                      aria-label="حذف الطرف"
                      className="rounded-lg p-1 text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2">
                  <input
                    placeholder="الاسم الكامل"
                    value={p.full_name}
                    onChange={(e) => {
                      const n = [...partners];
                      n[idx].full_name = e.target.value;
                      setPartners(n);
                    }}
                    required
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2"
                  />
                  <input
                    placeholder="الجنسية"
                    value={p.nationality}
                    onChange={(e) => {
                      const n = [...partners];
                      n[idx].nationality = e.target.value;
                      setPartners(n);
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2"
                  />
                  <input
                    placeholder={
                      p.partner_type === "legal" ? "رقم السجل التجاري" : "الرقم القومي أو الجواز"
                    }
                    value={p.partner_type === "legal" ? p.commercial_register_number : p.id_number}
                    onChange={(e) => {
                      const n = [...partners];
                      if (p.partner_type === "legal") n[idx].commercial_register_number = e.target.value;
                      else n[idx].id_number = e.target.value;
                      setPartners(n);
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2"
                  />
                  <input
                    type="number"
                    placeholder="عدد الحصص / الأسهم"
                    value={p.shares}
                    onChange={(e) => {
                      const n = [...partners];
                      n[idx].shares = Number(e.target.value);
                      setPartners(n);
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-bold tabular-nums"
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-gradient-to-l from-blue-700 to-indigo-700 px-6 py-3 text-sm font-bold text-white shadow-md shadow-blue-700/20 hover:from-blue-600 hover:to-indigo-600 disabled:opacity-50"
          >
            {saving ? "جاري الحفظ..." : "حفظ بيانات الكيان"}
          </button>
        </div>
      </form>

      <aside className="order-first space-y-4 lg:sticky lg:top-20 lg:order-last lg:col-span-5 lg:max-h-[calc(100vh-6rem)] lg:self-start lg:overflow-y-auto">
        <OcrSplitView onExtracted={applyOcrData} />
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <h3 className="mb-3 text-sm font-extrabold text-slate-900">إرشادات القراءة والمراجعة</h3>
          <div className="space-y-3 text-xs leading-6 text-slate-600">
            <p className="flex gap-2">
              <FileCheck2 className="mt-1 h-4 w-4 shrink-0 text-blue-700" />
              <span>
                <strong className="text-slate-800">ما الذي يُنصح برفعه؟</strong>
                <br />
                مستخرج السجل التجاري الحديث كاملاً (شاملاً صفحة التأشيرات الأخيرة إن وُجدت) أو عقد
                التأسيس.
              </span>
            </p>
            <p className="flex gap-2">
              <ScanLine className="mt-1 h-4 w-4 shrink-0 text-blue-700" />
              <span>
                <strong className="text-slate-800">نصائح لدقة قراءة عالية:</strong>
                <br />
                صوّر الصفحة كاملة بإضاءة جيدة بدون ظل أو انعكاس — ملفات الـ PDF الأصلية تعطي أعلى
                دقة.
              </span>
            </p>
            <p className="flex gap-2">
              <ShieldCheck className="mt-1 h-4 w-4 shrink-0 text-emerald-600" />
              <span>
                <strong className="text-slate-800">قاعدة المراجعة البشرية:</strong>
                <br />
                راجع دائماً رقم القيد، رأس المال، والرقم القومي مقارنةً بالمستند الأصلي قبل الحفظ.
              </span>
            </p>
          </div>
        </div>
      </aside>
    </div>
  );
}
