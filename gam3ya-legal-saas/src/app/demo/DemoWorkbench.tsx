"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, Download, FlaskConical, Scale, ShieldCheck } from "lucide-react";
import { COMPANY_TYPE_LABELS, DEFAULT_ARTICLE_MAPPING, type AssemblyInput, type CompanyType } from "@/types/legal";
import { validateAssemblyCompliance } from "@/lib/legal/validator";

const FIXED_DEMO = {
  secretary: "الأستاذ/ أمين سر تجريبي",
  teller1: "الأستاذ/ فارز أصوات أول (وهمي)",
  teller2: "الأستاذ/ فارز أصوات ثانٍ (وهمي)",
  delegates: "السادة/ مفوضو المكتب القانوني (بيانات تجريبية)",
  default_new_auditor: "مكتب المحاسبة التجريبي - القاهرة",
  security_agent: "وكيل استعلام تجريبي",
};

const DEMO_PRESETS: Record<CompanyType, AssemblyInput> = {
  llc: {
    company: {
      id: "demo-llc", firm_id: "demo", name_ar: "شركة النيل التجريبية للتجارة (مثال وهمي)", company_type: "llc", law_type: "law_72_2017",
      register_number: "100001", register_office: "استثمار القاهرة", address: "شارع تجريبي 10 - مدينة نصر - القاهرة",
      capital: 100000, total_shares: 100, share_value: 1000, purpose_text: "تجارة الجملة والتجزئة والتوزيع وتطوير البرمجيات (نشاط تجريبي).",
      purpose_activities: [], article_mapping: DEFAULT_ARTICLE_MAPPING, invitation_notice_days: 15,
    },
    firmFixedData: FIXED_DEMO, assembly_date: "2026-12-08", assembly_time: "11:00 صباحاً", meeting_number: 1,
    invitation_date: "2026-11-22", is_100_percent_waiver: false, is_blank_template: false, include_incorporation_pack: true,
    amendments: { modify_name: false, modify_purpose: false, modify_address: false, modify_shares: true, modify_management: true, modify_auditor: true },
    old_partners: [
      { id: "o1", partner_type: "natural", partner_role_type: "partner", full_name: "شريك خارج أول (اسم وهمي)", gender: "male", nationality: "مصري", is_foreign: false, id_number: "29001010000001", address: "القاهرة", shares: 50, percentage: 50, is_manager: true, has_full_authority: true, authority_type: "sole" },
      { id: "o2", partner_type: "natural", partner_role_type: "partner", full_name: "شريك خارج ثانٍ (اسم وهمي)", gender: "male", nationality: "مصري", is_foreign: false, id_number: "29001010000002", address: "الجيزة", shares: 50, percentage: 50, is_manager: false, has_full_authority: false, authority_type: "sole" },
    ],
    new_partners: [
      { id: "n1", partner_type: "natural", partner_role_type: "partner", full_name: "شريك جديد أول (اسم وهمي)", gender: "male", nationality: "مصري", is_foreign: false, id_number: "29101010000003", address: "القاهرة", shares: 70, percentage: 70, is_manager: true, has_full_authority: true, authority_type: "sole" },
      { id: "n2", partner_type: "natural", partner_role_type: "partner", full_name: "شريكة جديدة ثانية (اسم وهمي)", gender: "female", nationality: "مصرية", is_foreign: false, id_number: "29201010000004", address: "الإسكندرية", shares: 30, percentage: 30, is_manager: true, has_full_authority: true, authority_type: "sole" },
    ],
    voting_summary: { attending_partners_count: 2, total_partners_count: 2, attending_shares_percentage: 100, approval_shares_percentage: 100, quorum_met: true },
  },
  opc: {
    company: {
      id: "demo-opc", firm_id: "demo", name_ar: "شركة الأفق التجريبية للتوريدات (مثال وهمي)", company_type: "opc", law_type: "law_72_2017",
      register_number: "100002", register_office: "استثمار القاهرة", address: "حي تجريبي - القاهرة الجديدة",
      capital: 50000, total_shares: 500, share_value: 100, purpose_text: "التجارة العامة والتوريدات العمومية وتجارة المواد الغذائية (مثال وهمي).",
      purpose_activities: [], article_mapping: DEFAULT_ARTICLE_MAPPING, invitation_notice_days: 15,
    },
    firmFixedData: FIXED_DEMO, assembly_date: "2026-12-08", assembly_time: "12:00 ظهراً", meeting_number: 1,
    is_100_percent_waiver: true, is_blank_template: false, include_incorporation_pack: true,
    amendments: { modify_name: true, new_name_ar: "شركة المستقبل التجريبية للتجارة", modify_purpose: false, modify_address: false, modify_shares: true, modify_management: true, modify_auditor: false },
    old_partners: [{ id: "o1", partner_type: "natural", partner_role_type: "owner", full_name: "مالك سابق تجريبي (اسم وهمي)", gender: "male", nationality: "مصري", is_foreign: false, id_number: "28501010000005", shares: 500, percentage: 100, is_manager: true, has_full_authority: true, authority_type: "sole" }],
    new_partners: [{ id: "n1", partner_type: "natural", partner_role_type: "owner", full_name: "مستثمر أجنبي تجريبي (اسم وهمي)", gender: "male", nationality: "أردني", is_foreign: true, id_number: "TESTPASS001", shares: 500, percentage: 100, is_manager: true, has_full_authority: true, authority_type: "sole" }],
    voting_summary: { attending_partners_count: 1, total_partners_count: 1, attending_shares_percentage: 100, approval_shares_percentage: 100, quorum_met: true },
  },
  jsc: {
    company: {
      id: "demo-jsc", firm_id: "demo", name_ar: "الشركة النموذجية للتقنية (مثال وهمي)", company_type: "jsc", law_type: "law_159_1981",
      register_number: "100003", register_office: "استثمار القاهرة", address: "المنطقة التكنولوجية - الجيزة",
      capital: 500000, authorized_capital: 2000000, total_shares: 5000, share_value: 100, purpose_text: "تطوير البرمجيات ونظم المعلومات والحلول السحابية (مثال وهمي).",
      purpose_activities: [], article_mapping: DEFAULT_ARTICLE_MAPPING, invitation_notice_days: 15,
    },
    firmFixedData: FIXED_DEMO, assembly_date: "2026-12-08", assembly_time: "01:00 ظهراً", meeting_number: 1,
    invitation_date: "2026-11-22", is_100_percent_waiver: false, is_blank_template: false, include_incorporation_pack: true,
    amendments: { modify_name: false, modify_purpose: false, modify_address: true, new_address: "الحي المالي - العاصمة الإدارية الجديدة", modify_shares: false, modify_management: true, modify_auditor: false, has_in_kind_shares: true },
    old_partners: [
      { id: "j1", partner_type: "natural", partner_role_type: "board_chairman", full_name: "رئيس مجلس إدارة تجريبي", gender: "male", nationality: "مصري", is_foreign: false, id_number: "28001010000011", shares: 2500, percentage: 50, is_manager: true, has_full_authority: true, authority_type: "sole" },
      { id: "j2", partner_type: "natural", partner_role_type: "board_member", full_name: "عضو مجلس إدارة تجريبية", gender: "female", nationality: "مصرية", is_foreign: false, id_number: "28601010000012", shares: 1500, percentage: 30, is_manager: true, has_full_authority: false, authority_type: "joint" },
      { id: "j3", partner_type: "legal", partner_role_type: "board_member", full_name: "شركة الاستثمار التجريبية (شخص اعتباري)", gender: "male", nationality: "إماراتية", is_foreign: true, commercial_register_number: "TEST-CR-900", legal_representative_name: "ممثل قانوني تجريبي", legal_representative_nationality: "إماراتي", legal_representative_id: "TESTPASS002", shares: 1000, percentage: 20, is_manager: true, has_full_authority: false, authority_type: "joint" },
    ],
    new_partners: [],
    voting_summary: { attending_partners_count: 3, total_partners_count: 3, attending_shares_percentage: 100, approval_shares_percentage: 100, quorum_met: true },
  },
  partnership_general: {
    company: {
      id: "demo-pg", firm_id: "demo", name_ar: "شركة التضامن النموذجية وشركاه (مثال وهمي)", company_type: "partnership_general", law_type: "law_17_1999",
      register_number: "100004", register_office: "سجل تجاري القاهرة", address: "شارع افتراضي 20 - القاهرة",
      capital: 200000, total_shares: 200, share_value: 1000, purpose_text: "التوريدات العمومية وتجارة مستلزمات المكاتب (مثال وهمي).",
      purpose_activities: [], article_mapping: DEFAULT_ARTICLE_MAPPING, invitation_notice_days: 15,
    },
    firmFixedData: FIXED_DEMO, assembly_date: "2026-12-08", assembly_time: "11:00 صباحاً", meeting_number: 1,
    is_100_percent_waiver: true, is_blank_template: false, include_incorporation_pack: true,
    amendments: { modify_name: false, modify_purpose: false, modify_address: false, modify_shares: false, modify_management: true, modify_auditor: false },
    old_partners: [
      { id: "p1", partner_type: "natural", partner_role_type: "general_partner", full_name: "شريك متضامن أول (وهمي)", gender: "male", nationality: "مصري", is_foreign: false, id_number: "28101010000021", shares: 100, percentage: 50, is_manager: true, has_full_authority: true, authority_type: "sole" },
      { id: "p2", partner_type: "natural", partner_role_type: "general_partner", full_name: "شريك متضامن ثانٍ (وهمي)", gender: "male", nationality: "مصري", is_foreign: false, id_number: "28401010000022", shares: 100, percentage: 50, is_manager: true, has_full_authority: true, authority_type: "sole" },
    ],
    new_partners: [],
    voting_summary: { attending_partners_count: 2, total_partners_count: 2, attending_shares_percentage: 100, approval_shares_percentage: 100, quorum_met: true },
  },
  partnership_limited: {
    company: {
      id: "demo-pl", firm_id: "demo", name_ar: "شركة التوصية النموذجية (مثال وهمي)", company_type: "partnership_limited", law_type: "law_17_1999",
      register_number: "100005", register_office: "سجل تجاري الجيزة", address: "شارع افتراضي 30 - الجيزة",
      capital: 150000, total_shares: 150, share_value: 1000, purpose_text: "تجارة وتوزيع المنتجات الغذائية (مثال وهمي).",
      purpose_activities: [], article_mapping: DEFAULT_ARTICLE_MAPPING, invitation_notice_days: 15,
    },
    firmFixedData: FIXED_DEMO, assembly_date: "2026-12-08", assembly_time: "11:00 صباحاً", meeting_number: 1,
    is_100_percent_waiver: true, is_blank_template: false, include_incorporation_pack: true,
    amendments: { modify_name: false, modify_purpose: false, modify_address: false, modify_shares: false, modify_management: true, modify_auditor: false },
    old_partners: [
      { id: "pl1", partner_type: "natural", partner_role_type: "general_partner", full_name: "شريك متضامن مدير (وهمي)", gender: "male", nationality: "مصري", is_foreign: false, id_number: "28701010000031", shares: 100, percentage: 66.67, is_manager: true, has_full_authority: true, authority_type: "sole" },
      { id: "pl2", partner_type: "natural", partner_role_type: "limited_partner", full_name: "شريكة موصية (وهمي)", gender: "female", nationality: "مصرية", is_foreign: false, id_number: "29301010000032", shares: 50, percentage: 33.33, is_manager: false, has_full_authority: false, authority_type: "limited" },
    ],
    new_partners: [],
    voting_summary: { attending_partners_count: 2, total_partners_count: 2, attending_shares_percentage: 100, approval_shares_percentage: 100, quorum_met: true },
  },
  sole_to_corp: {
    company: {
      id: "demo-sc", firm_id: "demo", name_ar: "منشأة الريادة الفردية التجريبية (مثال وهمي)", company_type: "sole_to_corp", law_type: "law_159_1981",
      target_transformed_type: "llc", register_number: "100006", register_office: "سجل تجاري الإسكندرية", address: "حي افتراضي - الإسكندرية",
      capital: 300000, total_shares: 300, share_value: 1000, purpose_text: "تجهيز وتوزيع المنتجات التجارية والغذائية (مثال وهمي).",
      purpose_activities: [], article_mapping: DEFAULT_ARTICLE_MAPPING, invitation_notice_days: 15,
    },
    firmFixedData: FIXED_DEMO, assembly_date: "2026-12-08", assembly_time: "11:00 صباحاً", meeting_number: 1,
    is_100_percent_waiver: true, is_blank_template: false, include_incorporation_pack: true,
    amendments: { modify_name: true, new_name_ar: "شركة الريادة التجارية (ش.ذ.م.م - مثال وهمي)", modify_purpose: false, modify_address: false, modify_shares: false, modify_management: true, modify_auditor: false },
    old_partners: [
      { id: "sc1", partner_type: "natural", partner_role_type: "partner", full_name: "مؤسس أول تجريبي (وهمي)", gender: "male", nationality: "مصري", is_foreign: false, id_number: "29501010000041", shares: 240, percentage: 80, is_manager: true, has_full_authority: true, authority_type: "sole" },
      { id: "sc2", partner_type: "natural", partner_role_type: "partner", full_name: "مؤسس ثانٍ تجريبي (وهمي)", gender: "male", nationality: "مصري", is_foreign: false, id_number: "29601010000042", shares: 60, percentage: 20, is_manager: false, has_full_authority: false, authority_type: "sole" },
    ],
    new_partners: [],
    voting_summary: { attending_partners_count: 2, total_partners_count: 2, attending_shares_percentage: 100, approval_shares_percentage: 100, quorum_met: true },
  },
  foreign_branch: {
    company: {
      id: "demo-fb", firm_id: "demo", name_ar: "فرع شركة أفق الدولية التجريبية (مثال وهمي)", company_type: "foreign_branch", law_type: "law_159_1981",
      is_rep_office: false, register_number: "100007", register_office: "استثمار القاهرة", address: "المعادي - القاهرة",
      capital: 50000, total_shares: 1, share_value: 50000, purpose_text: "تنفيذ مشروعات هندسية متعاقد عليها داخل جمهورية مصر العربية (مثال وهمي).",
      purpose_activities: [], article_mapping: DEFAULT_ARTICLE_MAPPING, invitation_notice_days: 15,
    },
    firmFixedData: FIXED_DEMO, assembly_date: "2026-12-08", assembly_time: "11:00 صباحاً", meeting_number: 1,
    is_100_percent_waiver: true, is_blank_template: false, include_incorporation_pack: true,
    amendments: { modify_name: false, modify_purpose: false, modify_address: false, modify_shares: false, modify_management: true, modify_auditor: false },
    old_partners: [
      { id: "fb1", partner_type: "natural", partner_role_type: "branch_manager", full_name: "مدير فرع أجنبي تجريبي (وهمي)", gender: "male", nationality: "ألماني", is_foreign: true, id_number: "TESTPASS003", shares: 1, percentage: 100, is_manager: true, has_full_authority: true, authority_type: "sole" },
    ],
    new_partners: [],
    voting_summary: { attending_partners_count: 1, total_partners_count: 1, attending_shares_percentage: 100, approval_shares_percentage: 100, quorum_met: true },
  },
};

export function DemoWorkbench() {
  const [selectedType, setSelectedType] = useState<CompanyType>("llc");
  const [blankMode, setBlankMode] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const preset: AssemblyInput = {
    ...DEMO_PRESETS[selectedType],
    is_blank_template: blankMode,
  };
  const report = validateAssemblyCompliance(preset);

  async function handleDownloadDemoZip() {
    setError(null);
    setDownloading(true);
    try {
      const res = await fetch("/api/demo/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(preset),
      });
      if (!res.ok) {
        const j = await res.json();
        setError(j.error || "تعذر توليد الحزمة.");
      } else {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `demo_${selectedType}_bundle.zip`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
      }
    } catch {
      setError("حدث خطأ أثناء تحميل الملفات.");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white shadow-sm">
              <Scale className="h-5 w-5" />
            </div>
            <div>
              <h1 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
                <FlaskConical className="h-4 w-4 text-blue-700" />
                <span>معمل التجربة الفورية — جمعياتي (بيانات وهمية 100%)</span>
              </h1>
              <p className="text-xs text-slate-500">
                أمثلة افتراضية لتجربة الفحص القانوني وتوليد ملفات Word الأصلية (.docx + .zip)
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/dashboard"
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              لوحة التحكم
            </Link>
            <Link
              href="/login"
              className="rounded-xl bg-blue-700 px-4 py-2 text-xs font-extrabold text-white hover:bg-blue-800"
            >
              دخول المكتب
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {(Object.entries(COMPANY_TYPE_LABELS) as Array<[CompanyType, string]>).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSelectedType(key)}
              className={`rounded-2xl border p-3.5 text-start text-xs font-extrabold transition ${
                selectedType === key
                  ? "border-blue-700 bg-blue-700 text-white shadow-sm"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-blue-50/50"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-slate-900">{preset.company.name_ar}</h2>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">
                س.ت: {preset.company.register_number}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs text-slate-600">
              <div className="rounded-xl bg-slate-50 p-3">
                <strong>رأس المال:</strong> {preset.company.capital.toLocaleString("ar-EG")} ج.م
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <strong>مكتب السجل:</strong> {preset.company.register_office}
              </div>
              <div className="col-span-2 rounded-xl bg-slate-50 p-3">
                <strong>الغرض:</strong> {preset.company.purpose_text}
              </div>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-rose-700">
              <input
                type="checkbox"
                checked={blankMode}
                onChange={(e) => setBlankMode(e.target.checked)}
              />
              <span>تفعيل وضع النجوم الحمراء (***) لتوليد قوالب فارغة</span>
            </label>

            {error && (
              <div className="rounded-xl bg-rose-50 p-3 text-xs font-bold text-rose-700">
                {error}
              </div>
            )}

            <button
              type="button"
              disabled={downloading || !report.isValid}
              onClick={handleDownloadDemoZip}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-blue-700 to-indigo-700 py-3 text-sm font-extrabold text-white shadow-sm hover:from-blue-600 hover:to-indigo-600 disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              <span>
                {downloading
                  ? "جاري توليد ملفات Word..."
                  : "توليد وتحميل حزمة ملفات Word الأصلية (.ZIP) الآن"}
              </span>
            </button>
          </div>

          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>تقرير الامتثال القانوني</span>
              </h3>
              <span className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                <CheckCircle2 className="w-4 h-4" />
                <span>مطابق للقانون</span>
              </span>
            </div>
            <div className="space-y-2">
              {report.issues.map((issue, idx) => (
                <div key={idx} className={`p-3 rounded-xl border text-xs ${issue.level === "warning" ? "bg-amber-50 border-amber-200 text-amber-900" : "bg-blue-50 border-blue-200 text-blue-900"}`}>
                  <p className="font-bold flex items-center gap-1.5"><AlertTriangle className="w-3.5 h-3.5 shrink-0" /><span>{issue.title}</span></p>
                  <p className="mt-1 opacity-90">{issue.message}</p>
                </div>
              ))}
              {report.issues.length === 0 && (
                <p className="text-xs text-emerald-700 font-bold">لا توجد ملاحظات — الملف مستوفٍ 100%.</p>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
