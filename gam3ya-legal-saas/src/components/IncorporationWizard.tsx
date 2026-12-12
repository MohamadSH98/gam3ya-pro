"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, Check, ChevronLeft, ChevronRight, FilePlus2, Loader2, Plus, ScanLine, Trash2 } from "lucide-react";
import { saveIncorporationAction } from "@/app/(dashboard)/incorporations/actions";
import { IncorporationPackButton } from "@/components/IncorporationPackButton";
import type { IncorporationPayload } from "@/lib/legal/incorporation-schema";
import { parseEgyptianNationalId } from "@/lib/legal/arabic-grammar";
import { isForeignNationality } from "@/lib/utils";
import {
  getIncorporationDocxFileList,
  getIncorporationGafiChecklist,
  validateIncorporation,
  type IncorporationData,
  type IncorporationEntityType,
  type IncorporationLawType,
  type IncorporationManager,
  type IncorporationPerson,
} from "@/lib/legal/incorporation-validator";
import { tafqeetEGP, tafqeetShares } from "@/lib/legal/tafqeet";

type PersonDraft = IncorporationPerson & { fullName: string; nationality: string; nationalIdOrPassport: string };
type ManagerDraft = IncorporationManager & { fullName: string; nationality: string; nationalIdOrPassport: string };
type WizardData = Omit<IncorporationData, "founders" | "owners" | "managers" | "board"> & {
  lawType: IncorporationLawType;
  tradeNameAr: string;
  hqAddress: string;
  durationYears: number | null;
  fiscalYear: string;
  purpose: string;
  capital: number;
  issuedCapital: number;
  authorizedCapital: number | null;
  paidPercentage: number;
  totalShares: number;
  shareValue: number;
  founders: PersonDraft[];
  owners: PersonDraft[];
  managers: ManagerDraft[];
  board: ManagerDraft[];
  auditor: { name: string; registryNumber: string; address: string };
};

const EMPTY_PERSON: PersonDraft = {
  fullName: "",
  nationality: "مصري",
  nationalIdOrPassport: "",
  address: "",
  idType: "national_id",
  partnerRole: "partner",
  shares: 0,
  percentage: 0,
  isManager: false,
  signingAuthority: false,
  authorityType: "sole",
  gender: "male",
};

function blankManager(): ManagerDraft {
  return { fullName: "", nationality: "مصري", nationalIdOrPassport: "", address: "", idType: "national_id", authorityType: "sole" };
}

const ENTITY_CARDS: Array<{
  type: IncorporationEntityType;
  title: string;
  short: string;
  document: string;
}> = [
  { type: "sole_proprietorship", title: "منشأة فردية", short: "مالك طبيعي واحد وإدارة مباشرة.", document: "طلب تأسيس بدون عقد" },
  { type: "one_person", title: "شركة الشخص الواحد", short: "شركة ذات مسؤولية محدودة يملكها شخص واحد.", document: "نظام أساسي وقرارات مالك" },
  { type: "llc", title: "شركة ذات مسؤولية محدودة", short: "من شريكين إلى 50 شريكاً.", document: "عقد تأسيس" },
  { type: "jsc", title: "شركة مساهمة", short: "ثلاثة مؤسسين على الأقل ومجلس إدارة.", document: "نظام أساسي ومحضر مجلس" },
  { type: "general_partnership", title: "شركة تضامن", short: "شريكان متضامنان على الأقل.", document: "عقد شركة تضامن" },
  { type: "limited_partnership", title: "شركة توصية بسيطة", short: "شريك متضامن وشريك موصٍ على الأقل.", document: "عقد شركة توصية بسيطة" },
];

const LAW_LABELS: Record<IncorporationLawType, string> = {
  law_159: "قانون الشركات رقم 159 لسنة 1981 وتعديلاته",
  law_72: "قانون الاستثمار رقم 72 لسنة 2017",
  commercial_law: "قانون التجارة رقم 17 لسنة 1999",
};

const inputClass = "mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-right text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100";
const labelClass = "block text-xs font-bold text-slate-700";

function moneyWords(value: number): string {
  try {
    return tafqeetEGP(value);
  } catch {
    return "أدخل مبلغاً صالحاً للتفقيط.";
  }
}

function MoneyInput({ label, value, onChange, min = 0 }: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
}) {
  return (
    <label className={labelClass}>
      {label}
      <input type="number" min={min} step="0.01" value={value}
        onChange={(event) => onChange(Number(event.target.value) || 0)} className={`${inputClass} tabular-nums`} />
      <span className="mt-1 block text-[11px] font-medium leading-5 text-blue-800">{moneyWords(value)}</span>
    </label>
  );
}

export function IncorporationWizard({ initialId, initialData }: {
  initialId?: string;
  initialData?: IncorporationPayload;
}) {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const [savedId, setSavedId] = useState<string | undefined>();
  const [ocrBusy, setOcrBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [savedMessage, setSavedMessage] = useState("");
  const uploadRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const [data, setData] = useState<WizardData>({
    entityType: "llc",
    lawType: "law_159",
    proposedNameAr: "",
    tradeNameAr: "",
    hqAddress: "",
    durationYears: 25,
    fiscalYear: "من 1 يناير إلى 31 ديسمبر",
    purpose: "",
    capital: 100000,
    issuedCapital: 100000,
    authorizedCapital: null,
    paidPercentage: 100,
    totalShares: 1000,
    shareValue: 100,
    founders: [
      { ...EMPTY_PERSON, shares: 500, percentage: 50 },
      { ...EMPTY_PERSON, shares: 500, percentage: 50 },
    ],
    owners: [],
    managers: [blankManager()],
    board: [blankManager(), blankManager(), blankManager()],
    auditor: { name: "", registryNumber: "", address: "" },
  });

  useEffect(() => {
    if (!initialData) return;
    const normalizePerson = (person: Partial<PersonDraft>): PersonDraft => ({
      ...EMPTY_PERSON,
      ...person,
      fullName: person.fullName || "",
      nationality: person.nationality || "مصري",
      nationalIdOrPassport: person.nationalIdOrPassport || "",
    });
    const normalizeManager = (person: Partial<ManagerDraft>): ManagerDraft => ({
      ...blankManager(),
      ...person,
      fullName: person.fullName || "",
      nationality: person.nationality || "مصري",
      nationalIdOrPassport: person.nationalIdOrPassport || "",
    });
    setData((current) => ({
      ...current,
      ...initialData,
      durationYears: initialData.durationYears ?? current.durationYears,
      fiscalYear: initialData.fiscalYear || current.fiscalYear,
      founders: initialData.founders.map(normalizePerson),
      owners: initialData.owners.map(normalizePerson),
      managers: initialData.managers.map(normalizeManager),
      board: initialData.board.map(normalizeManager),
      auditor: {
        name: initialData.auditor?.name || "",
        registryNumber: initialData.auditor?.registryNumber || "",
        address: initialData.auditor?.address || "",
      },
    }));
    setSavedId(initialId);
  }, [initialData, initialId]);

  const validation = useMemo(() => validateIncorporation(data), [data]);
  const checklist = useMemo(() => getIncorporationGafiChecklist(data), [data]);
  const docxFiles = useMemo(() => getIncorporationDocxFileList(data), [data]);
  const sharesTotal = data.founders.reduce((sum, founder) => sum + (Number(founder.shares) || 0), 0);

  function setField<K extends keyof WizardData>(key: K, value: WizardData[K]) {
    setData((current) => ({ ...current, [key]: value }));
  }

  function updateFounder(index: number, patch: Partial<PersonDraft>) {
    setData((current) => {
      const founders = current.founders.map((founder, i) => {
        if (i !== index) return founder;
        const updated = { ...founder, ...patch };
        if (patch.nationalIdOrPassport && !isForeignNationality(updated.nationality)) {
          const parsed = parseEgyptianNationalId(patch.nationalIdOrPassport);
          if (parsed) updated.gender = parsed.gender;
        }
        return updated;
      });
      return {
        ...current,
        founders,
        owners: current.entityType === "sole_proprietorship" ? founders : current.owners,
      };
    });
  }

  function updateBuilder(kind: "managers" | "board", index: number, patch: Partial<ManagerDraft>) {
    setData((current) => ({
      ...current,
      [kind]: current[kind].map((person, i) => {
        if (i !== index) return person;
        const updated = { ...person, ...patch };
        if (patch.nationalIdOrPassport && !isForeignNationality(updated.nationality)) {
          const parsed = parseEgyptianNationalId(patch.nationalIdOrPassport);
          if (parsed) updated.gender = parsed.gender;
        }
        return updated;
      }),
    }));
  }

  function chooseEntity(entityType: IncorporationEntityType) {
    const lawType: IncorporationLawType = entityType.includes("partnership") ? "commercial_law" : data.lawType;
    setData((current) => {
      let founders = current.founders;
      if (entityType === "sole_proprietorship") founders = founders.slice(0, 1);
      if (entityType === "general_partnership" || entityType === "limited_partnership") {
        founders = founders.map((founder) => ({
          ...founder,
          partnerRole: founder.partnerRole === "limited_partner" && entityType === "limited_partnership"
            ? "limited_partner"
            : "general_partner",
        }));
      }
      return {
        ...current,
        entityType,
        lawType,
        founders,
        paidPercentage: entityType === "one_person" ? 100 : current.paidPercentage,
        owners: entityType === "sole_proprietorship" ? founders.slice(0, 1) : [],
      };
    });
  }

  async function readAttachment(file: File, kind: "lease" | "id_card", personIndex?: number, builder?: "managers" | "board") {
    const taskKey = builder ? `${builder}-${personIndex}` : kind;
    setOcrBusy(taskKey);
    setError("");
    try {
      const body = new FormData();
      body.append("file", file);
      body.append("docType", kind);
      const response = await fetch("/api/ocr/extract-attachment", { method: "POST", body });
      const result = await response.json();
      if (!response.ok || !result.data) throw new Error(result.error || "تعذر قراءة المستند.");
      if (kind === "lease") {
        setField("hqAddress", result.data.propertyAddress || "");
      } else if (typeof personIndex === "number") {
        const extracted = result.data;
        const values = {
          fullName: extracted.fullName || "",
          nationalIdOrPassport: extracted.nationalIdOrPassport || "",
          nationality: extracted.nationality || "مصري",
          address: extracted.address || "",
          gender: extracted.gender || "male",
          idType: isForeignNationality(extracted.nationality) ? "passport" as const : "national_id" as const,
        };
        if (builder) updateBuilder(builder, personIndex, values);
        else updateFounder(personIndex, values);
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "تعذر قراءة المستند.");
    } finally {
      setOcrBusy(null);
    }
  }

  async function saveDraft() {
    setSaving(true);
    setError("");
    setSavedMessage("");
    const result = await saveIncorporationAction({ id: savedId, payload: data });
    setSaving(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    setSavedId(result.id);
    setSavedMessage("تم حفظ مسودة التأسيس. الحفظ لا يعني اعتماد الملف أو صدور السجل التجاري.");
  }

  function stepLabel(number: number, title: string) {
    return (
      <button type="button" onClick={() => setStep(number)}
        className={`flex min-w-0 flex-1 items-center justify-center sm:justify-start gap-2 rounded-xl px-2 py-2 text-start text-xs font-bold transition sm:px-3 ${step === number ? "bg-blue-700 text-white shadow-sm" : "bg-white text-slate-600 hover:bg-blue-50"}`}>
        <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${step === number ? "bg-white text-blue-700" : number < step ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
          {number < step ? <Check className="h-4 w-4" /> : number}
        </span>
        <span className="hidden sm:block truncate">{title}</span>
      </button>
    );
  }

  function personCard(person: PersonDraft, index: number) {
    const uploadKey = `founder-${index}`;
    return (
      <article key={person.id || index} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-slate-800">{data.entityType === "sole_proprietorship" ? "بيانات المالك" : `المؤسس / الشريك ${index + 1}`}</h3>
          {data.founders.length > (data.entityType === "sole_proprietorship" ? 1 : 1) && (
            <button type="button" onClick={() => setField("founders", data.founders.filter((_, i) => i !== index))}
              className="rounded-lg p-2 text-rose-700 hover:bg-rose-50" aria-label="حذف الطرف"><Trash2 className="h-4 w-4" /></button>
          )}
        </div>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <label className={labelClass}>الاسم الرباعي<input value={person.fullName} onChange={(event) => updateFounder(index, { fullName: event.target.value })} className={inputClass} /></label>
          <label className={labelClass}>الجنسية<input value={person.nationality || ""} onChange={(event) => updateFounder(index, { nationality: event.target.value, idType: isForeignNationality(event.target.value) ? "passport" : "national_id" })} className={inputClass} /></label>
          <label className={labelClass}>رقم الهوية / جواز السفر<input value={person.nationalIdOrPassport || ""} onChange={(event) => updateFounder(index, { nationalIdOrPassport: event.target.value })} className={inputClass} /></label>
          <label className={labelClass}>العنوان<input value={person.address || ""} onChange={(event) => updateFounder(index, { address: event.target.value })} className={inputClass} /></label>
          <label className={labelClass}>النوع
            <select value={person.gender || "male"} onChange={(event) => updateFounder(index, { gender: event.target.value as "male" | "female" })} className={inputClass}>
              <option value="male">ذكر</option><option value="female">أنثى</option>
            </select>
          </label>
          {(data.entityType === "general_partnership" || data.entityType === "limited_partnership") && (
            <label className={labelClass}>صفة الشريك
              <select value={person.partnerRole || "general_partner"} onChange={(event) => updateFounder(index, { partnerRole: event.target.value as PersonDraft["partnerRole"] })} className={inputClass}>
                <option value="general_partner">متضامن</option>
                {data.entityType === "limited_partnership" && <option value="limited_partner">موصي</option>}
              </select>
            </label>
          )}
          {data.entityType === "limited_partnership" && person.partnerRole === "limited_partner" && (
            <div className="flex flex-wrap gap-4 self-end pb-2 text-xs font-bold text-rose-800">
              <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(person.isManager)} onChange={(event) => updateFounder(index, { isManager: event.target.checked })} />ممنوح سلطة إدارة</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(person.signingAuthority)} onChange={(event) => updateFounder(index, { signingAuthority: event.target.checked })} />ممنوح سلطة توقيع</label>
            </div>
          )}
          {data.entityType !== "sole_proprietorship" && (
            <label className={labelClass}>عدد الحصص / الأسهم
              <input type="number" min="0" step="1" value={person.shares || 0}
                onChange={(event) => {
                  const shares = Number(event.target.value) || 0;
                  updateFounder(index, { shares, percentage: data.totalShares ? Math.round((shares / data.totalShares) * 10000) / 100 : 0 });
                }} className={inputClass} />
              <span className="mt-1 block text-[11px] font-medium text-amber-800">
                {Number.isSafeInteger(person.shares) ? tafqeetShares(person.shares || 0, data.entityType === "jsc" ? "سهم" : "حصة") : "أدخل عدداً صحيحاً."}
              </span>
            </label>
          )}
        </div>
        {data.entityType === "limited_partnership" && person.partnerRole === "limited_partner" && (
          <p className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-bold leading-5 text-rose-800">
            الشريك الموصي لا يباشر الإدارة أو التوقيع ولا يدرج اسمه في الاسم التجاري، وإلا تعرض للمسؤولية التضامنية غير المحدودة.
          </p>
        )}
        <input ref={(element) => { uploadRefs.current[uploadKey] = element; }} type="file" accept="image/*,application/pdf" className="hidden"
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            if (file) void readAttachment(file, "id_card", index);
            event.currentTarget.value = "";
          }} />
        <button type="button" onClick={() => uploadRefs.current[uploadKey]?.click()}
          disabled={ocrBusy === uploadKey}
          className="mt-3 inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-extrabold text-blue-800 hover:bg-blue-100 disabled:opacity-60">
          {ocrBusy === uploadKey ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScanLine className="h-4 w-4" />}
          مسح بطاقة/جواز
        </button>
      </article>
    );
  }

  function managerCard(kind: "managers" | "board", person: ManagerDraft, index: number) {
    const uploadKey = `${kind}-${index}`;
    return (
      <article key={`${kind}-${index}`} className="rounded-xl border border-slate-200 bg-white p-3">
        <div className="grid gap-3 md:grid-cols-2">
          <label className={labelClass}>{kind === "board" ? `عضو مجلس الإدارة ${index + 1}` : `المدير ${index + 1}`}
            <input value={person.fullName} onChange={(event) => updateBuilder(kind, index, { fullName: event.target.value })} className={inputClass} />
          </label>
          <label className={labelClass}>الجنسية
            <input value={person.nationality || "مصري"} onChange={(event) => updateBuilder(kind, index, { nationality: event.target.value, idType: isForeignNationality(event.target.value) ? "passport" : "national_id" })} className={inputClass} />
          </label>
          <label className={labelClass}>رقم الهوية / جواز السفر
            <input value={person.nationalIdOrPassport || ""} onChange={(event) => updateBuilder(kind, index, { nationalIdOrPassport: event.target.value })} className={inputClass} />
          </label>
          <label className={labelClass}>العنوان
            <input value={person.address || ""} onChange={(event) => updateBuilder(kind, index, { address: event.target.value })} className={inputClass} />
          </label>
          {kind === "board" && (
            <div className="flex flex-wrap gap-4 self-end pb-2 text-xs font-bold text-slate-700">
              <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(person.isChairman)} onChange={(event) => updateBuilder(kind, index, { isChairman: event.target.checked })} />رئيس المجلس</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={Boolean(person.isManagingDirector)} onChange={(event) => updateBuilder(kind, index, { isManagingDirector: event.target.checked })} />العضو المنتدب</label>
            </div>
          )}
        </div>
        <input ref={(element) => { uploadRefs.current[uploadKey] = element; }} type="file" accept="image/*,application/pdf" className="hidden"
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            if (file) void readAttachment(file, "id_card", index, kind);
            event.currentTarget.value = "";
          }} />
        <button type="button" onClick={() => uploadRefs.current[uploadKey]?.click()} disabled={ocrBusy === uploadKey}
          className="mt-2 inline-flex items-center gap-2 text-xs font-bold text-blue-700 hover:underline">
          {ocrBusy === uploadKey ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScanLine className="h-4 w-4" />} مسح بطاقة/جواز
        </button>
      </article>
    );
  }

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
      <div className="space-y-4">
        <div className="sticky top-[72px] z-20 space-y-1.5 rounded-2xl border border-slate-200 bg-slate-100/95 p-1.5 shadow-sm backdrop-blur">
          <nav aria-label="مراحل التأسيس" className="flex gap-1">
            {stepLabel(1, "الكيان والبيانات")} {stepLabel(2, "رأس المال")} {stepLabel(3, "الأطراف والإدارة")} {stepLabel(4, "الفحص والحزمة")}
          </nav>
          <p className="px-2 text-center text-[11px] font-extrabold text-blue-800 sm:hidden">
            المرحلة {step} من 4: {["الكيان والبيانات", "رأس المال والهيكل المالي", "الأطراف والإدارة", "الفحص وحزمة التأسيس"][step - 1]}
          </p>
        </div>
        {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-bold text-rose-800">{error}</div>}
        {savedMessage && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-bold text-emerald-800">{savedMessage}</div>}

        {step === 1 && (
          <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
            <header><p className="text-xs font-extrabold text-blue-700">المرحلة 1 من 4</p><h1 className="mt-1 text-lg font-extrabold text-slate-900">اختيار الكيان والقانون والبيانات الأساسية</h1></header>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {ENTITY_CARDS.map((card) => (
                <button key={card.type} type="button" onClick={() => chooseEntity(card.type)}
                  className={`rounded-2xl border p-4 text-start transition ${data.entityType === card.type ? "border-blue-600 bg-blue-50/70 ring-2 ring-blue-100" : "border-slate-200 hover:border-blue-300"}`}>
                  <span className="flex items-center justify-between gap-2"><Building2 className="h-5 w-5 text-blue-700" />{data.entityType === card.type && <Check className="h-4 w-4 text-emerald-700" />}</span>
                  <span className="mt-2 block text-sm font-extrabold text-slate-900">{card.title}</span>
                  <span className="mt-1 block text-xs leading-5 text-slate-600">{card.short}</span>
                  <span className="mt-2 block rounded-lg bg-white/80 px-2 py-1 text-[11px] font-extrabold text-blue-900">المستند: {card.document}</span>
                </button>
              ))}
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <label className={labelClass}>القانون الحاكم
                <select value={data.lawType} onChange={(event) => setField("lawType", event.target.value as IncorporationLawType)} className={inputClass}>
                  {(Object.entries(LAW_LABELS) as Array<[IncorporationLawType, string]>).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <label className={labelClass}>الاسم المقترح بالعربية
                <input value={data.proposedNameAr} onChange={(event) => setField("proposedNameAr", event.target.value)} className={inputClass} placeholder="الاسم المراد حجزه وتأسيس الكيان به" />
              </label>
              <label className={labelClass}>الاسم التجاري (إن اختلف)
                <input value={data.tradeNameAr} onChange={(event) => setField("tradeNameAr", event.target.value)} className={inputClass} placeholder="الاسم التجاري" />
              </label>
              <label className={labelClass}>عنوان المركز الرئيسي
                <input value={data.hqAddress} onChange={(event) => setField("hqAddress", event.target.value)} className={inputClass} placeholder="العنوان كاملاً كما في عقد المقر" />
              </label>
              <label className={labelClass}>مدة الكيان (سنة)
                <input type="number" min="1" value={data.durationYears ?? ""} onChange={(event) => setField("durationYears", event.target.value ? Number(event.target.value) : null)} className={inputClass} />
              </label>
              <label className={labelClass}>الغرض والنشاط
                <textarea rows={3} value={data.purpose} onChange={(event) => setField("purpose", event.target.value)} className={inputClass} placeholder="اذكر الأنشطة بالتفصيل" />
              </label>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <input ref={(element) => { uploadRefs.current.lease = element; }} type="file" accept="image/*,application/pdf" className="hidden"
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  if (file) void readAttachment(file, "lease");
                  event.currentTarget.value = "";
                }} />
              <button type="button" onClick={() => uploadRefs.current.lease?.click()} disabled={ocrBusy === "lease"}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-blue-800 disabled:opacity-60">
                {ocrBusy === "lease" ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScanLine className="h-4 w-4" />}
                مسح عقد الإيجار/التمليك
              </button>
              <p className="mt-2 text-[11px] leading-5 text-slate-600">تُستخرج بيانات العنوان فقط؛ راجعها وصححها قبل الحفظ.</p>
            </div>
            {data.purpose && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900">
                <p className="font-extrabold">رادار الأنشطة المنظمة</p>
                {validation.legalWarnings.filter((warning) => warning.includes("نشاط") || warning.includes("النشاط") || warning.includes("يتطلب")).length
                  ? <ul className="mt-1 list-disc space-y-1 ps-5">{validation.legalWarnings.filter((warning) => warning.includes("نشاط") || warning.includes("النشاط") || warning.includes("يتطلب")).map((warning) => <li key={warning}>{warning}</li>)}</ul>
                  : <p className="mt-1">لا توجد مطابقة مباشرة في قائمة الأنشطة المنظمة المدمجة؛ لا يغني ذلك عن مراجعة التراخيص.</p>}
              </div>
            )}
          </section>
        )}

        {step === 2 && (
          <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
            <header><p className="text-xs font-extrabold text-blue-700">المرحلة 2 من 4</p><h2 className="mt-1 text-lg font-extrabold text-slate-900">رأس المال والهيكل المالي</h2></header>
            <div className="grid gap-4 md:grid-cols-2">
              {data.entityType === "jsc" && (
                <>
                  <MoneyInput label="رأس المال المصدر" value={data.issuedCapital} onChange={(value) => setData((current) => ({ ...current, issuedCapital: value, capital: value }))} min={250000} />
                  <MoneyInput label="رأس المال المرخص به (اختياري)" value={data.authorizedCapital ?? 0} onChange={(value) => setField("authorizedCapital", value || null)} />
                  <label className={labelClass}>نسبة المسدد عند التأسيس (%)
                    <input type="number" min="10" max="100" step="0.01" value={data.paidPercentage} onChange={(event) => setField("paidPercentage", Number(event.target.value) || 0)} className={inputClass} />
                  </label>
                  <MoneyInput label="القيمة الاسمية للسهم" value={data.shareValue} onChange={(value) => setField("shareValue", value)} min={0.1} />
                  <label className={labelClass}>إجمالي عدد الأسهم<input type="number" min="1" step="1" value={data.totalShares} onChange={(event) => setField("totalShares", Number(event.target.value) || 0)} className={inputClass} />
                    <span className="mt-1 block text-[11px] font-medium text-amber-800">{Number.isSafeInteger(data.totalShares) ? tafqeetShares(data.totalShares, "سهم") : "أدخل عدداً صحيحاً."}</span>
                  </label>
                </>
              )}
              {data.entityType === "one_person" && (
                <>
                  <MoneyInput label="رأس المال المصدر" value={data.capital} onChange={(value) => setData((current) => ({ ...current, capital: value, issuedCapital: value }))} min={1000} />
                  <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-extrabold text-emerald-900">نسبة السداد عند التأسيس: 100% (إلزامي)</p>
                  <MoneyInput label="القيمة الاسمية للحصة" value={data.shareValue} onChange={(value) => setField("shareValue", value)} />
                  <label className={labelClass}>إجمالي عدد الحصص<input type="number" min="1" step="1" value={data.totalShares} onChange={(event) => setField("totalShares", Number(event.target.value) || 0)} className={inputClass} />
                    <span className="mt-1 block text-[11px] font-medium text-amber-800">{Number.isSafeInteger(data.totalShares) ? tafqeetShares(data.totalShares) : "أدخل عدداً صحيحاً."}</span>
                  </label>
                </>
              )}
              {!["jsc", "one_person"].includes(data.entityType) && (
                <>
                  <MoneyInput label="رأس المال" value={data.capital} onChange={(value) => setData((current) => ({ ...current, capital: value, issuedCapital: value }))} />
                  {data.entityType !== "sole_proprietorship" && (
                    <>
                      <MoneyInput label={data.entityType === "llc" ? "القيمة الاسمية للحصة" : "القيمة الاسمية للحصة (إن وجدت)"} value={data.shareValue} onChange={(value) => setField("shareValue", value)} />
                      <label className={labelClass}>إجمالي عدد الحصص<input type="number" min="0" step="1" value={data.totalShares} onChange={(event) => setField("totalShares", Number(event.target.value) || 0)} className={inputClass} />
                        <span className="mt-1 block text-[11px] font-medium text-amber-800">{Number.isSafeInteger(data.totalShares) ? tafqeetShares(data.totalShares) : "أدخل عدداً صحيحاً."}</span>
                      </label>
                    </>
                  )}
                  {data.entityType === "llc" && <p className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs leading-5 text-slate-700">توزيع رأس المال للشركة المحدودة: {data.totalShares} حصة × {data.shareValue} ج.م = {data.totalShares * data.shareValue} ج.م.</p>}
                </>
              )}
            </div>
            {data.entityType === "one_person" && <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-bold leading-5 text-amber-900">تعرض هذه الشاشة الحدود التي طلبتها في قواعد Phase 3A؛ راجع آخر قرارات الهيئة وشروط النشاط قبل الاعتماد.</p>}
          </section>
        )}

        {step === 3 && (
          <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
            <header><p className="text-xs font-extrabold text-blue-700">المرحلة 3 من 4</p><h2 className="mt-1 text-lg font-extrabold text-slate-900">المؤسسون / الشركاء / المالك والإدارة</h2></header>
            {validation.contractSectionsEnabled ? (
              <div className="space-y-3">
                {data.founders.map((person, index) => personCard(person, index))}
                {data.entityType !== "sole_proprietorship" && <button type="button" onClick={() => setField("founders", [...data.founders, { ...EMPTY_PERSON, partnerRole: data.entityType === "limited_partnership" ? "general_partner" : "partner" }])}
                  className="inline-flex items-center gap-2 rounded-xl border border-dashed border-slate-400 px-4 py-2 text-xs font-extrabold text-slate-700 hover:border-blue-600 hover:bg-blue-50"><Plus className="h-4 w-4" />إضافة مؤسس / شريك</button>}
              </div>
            ) : (
              <div className="space-y-3">{personCard(data.founders[0] || EMPTY_PERSON, 0)}</div>
            )}
            {data.entityType !== "sole_proprietorship" && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-slate-900">جدول توزيع الحصص / الأسهم</h3>
                  <span className={`rounded-full px-3 py-1 text-xs font-extrabold ${sharesTotal === data.totalShares ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"}`}>{data.totalShares ? ((sharesTotal / data.totalShares) * 100).toFixed(2) : "0.00"}% موزع</span>
                </div>
                <div className="mt-3 h-3 overflow-hidden rounded-full bg-slate-200">
                  <div className={`h-full transition-all ${sharesTotal === data.totalShares ? "bg-emerald-500" : "bg-amber-500"}`} style={{ width: `${data.totalShares ? Math.min(100, (sharesTotal / data.totalShares) * 100) : 0}%` }} />
                </div>
                <div className="mt-3 space-y-1 text-xs text-slate-700">
                  {validation.capTable.map((row) => <p key={row.id} className="flex justify-between gap-3"><span>{row.name || "مؤسس دون اسم"}</span><b>{row.shares} — {row.percentage.toFixed(2)}%</b></p>)}
                </div>
              </div>
            )}
            {data.entityType !== "sole_proprietorship" && (
              <div className="space-y-3 rounded-2xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-slate-900">{data.entityType === "jsc" ? "أول مجلس إدارة (3 أعضاء على الأقل)" : "المديرون"}</h3>
                  <button type="button" onClick={() => setField(data.entityType === "jsc" ? "board" : "managers", [...(data.entityType === "jsc" ? data.board : data.managers), blankManager()])}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-3 py-2 text-xs font-bold hover:bg-amber-50"><Plus className="h-4 w-4" />إضافة</button>
                </div>
                {(data.entityType === "jsc" ? data.board : data.managers).map((person, index) => managerCard(data.entityType === "jsc" ? "board" : "managers", person, index))}
                {data.entityType === "jsc" && <p className="text-xs leading-5 text-slate-600">علّم عضواً واحداً كرئيس للمجلس وآخر كعضو منتدب.</p>}
              </div>
            )}
            {validation.auditorSectionEnabled && (
              <div className="grid gap-3 rounded-2xl border border-amber-200 bg-amber-50/60 p-4 md:grid-cols-2">
                <h3 className="md:col-span-2 text-sm font-extrabold text-slate-900">مراقب الحسابات {data.entityType === "llc" ? "(اختياري مبدئياً؛ راجع التنبيه)" : "(إلزامي)"}</h3>
                <label className={labelClass}>الاسم<input value={data.auditor.name} onChange={(event) => setField("auditor", { ...data.auditor, name: event.target.value })} className={inputClass} /></label>
                <label className={labelClass}>رقم القيد<input value={data.auditor.registryNumber} onChange={(event) => setField("auditor", { ...data.auditor, registryNumber: event.target.value })} className={inputClass} /></label>
                <label className={labelClass}>العنوان<input value={data.auditor.address} onChange={(event) => setField("auditor", { ...data.auditor, address: event.target.value })} className={inputClass} /></label>
              </div>
            )}
          </section>
        )}

        {step === 4 && (
          <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
            <header><p className="text-xs font-extrabold text-blue-700">المرحلة 4 من 4</p><h2 className="mt-1 text-lg font-extrabold text-slate-900">الفحص القانوني ومراجعة حزمة التأسيس</h2></header>
            <div className={`rounded-2xl border p-4 ${validation.blockingErrors.length ? "border-rose-200 bg-rose-50" : "border-emerald-200 bg-emerald-50"}`}>
              <h3 className="text-sm font-extrabold text-slate-900">الفحوصات الإلزامية ({validation.blockingErrors.length})</h3>
              {validation.blockingErrors.length ? <ul className="mt-2 list-disc space-y-1 ps-5 text-xs font-semibold leading-5 text-rose-800">{validation.blockingErrors.map((item) => <li key={item}>{item}</li>)}</ul> : <p className="mt-2 text-xs font-bold text-emerald-800">لا توجد موانع بحسب قواعد الفحص المدمجة.</p>}
            </div>
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
              <h3 className="text-sm font-extrabold text-slate-900">تنبيهات قانونية وإجرائية ({validation.legalWarnings.length})</h3>
              {validation.legalWarnings.length ? <ul className="mt-2 list-disc space-y-1 ps-5 text-xs font-medium leading-5 text-amber-900">{validation.legalWarnings.map((item) => <li key={item}>{item}</li>)}</ul> : <p className="mt-2 text-xs text-amber-900">لا توجد تنبيهات آلية مطابقة.</p>}
              {validation.requiresSecurityClearance && <p className="mt-3 rounded-xl bg-amber-100 p-2 text-xs font-extrabold text-amber-950">يلزم التحقق من الموافقات الأمنية للأطراف الأجانب عند انطباقها.</p>}
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 p-4">
                <h3 className="text-sm font-extrabold text-slate-900">قائمة مستندات نافذة الهيئة</h3>
                <ul className="mt-3 space-y-2 text-xs leading-5 text-slate-700">{checklist.map((item) => <li key={item} className="flex gap-2"><span className="mt-0.5 h-4 w-4 shrink-0 rounded border border-slate-300 bg-white" />{item}</li>)}</ul>
              </div>
              <div className="rounded-2xl border border-slate-200 p-4">
                <h3 className="text-sm font-extrabold text-slate-900">ملفات DOCX المحددة لهذا الكيان</h3>
                <ul className="mt-3 space-y-2 text-xs leading-5 text-slate-700">{docxFiles.map((file) => <li key={file} className="flex items-center gap-2"><FilePlus2 className="h-4 w-4 shrink-0 text-blue-700" />{file}</li>)}</ul>
                <p className="mt-3 rounded-xl bg-slate-50 p-3 text-[11px] leading-5 text-slate-600">تُنشأ ملفات DOCX المدرجة بعد اجتياز الموانع الإلزامية، وتُنزل الحزمة مباشرة أو تحفظ مشفرة إذا كان التخزين الآمن مهيأً.</p>
              </div>
            </div>
            <IncorporationPackButton
              incorporationId={savedId || initialId}
              prepare={async () => {
                if (savedId) return { id: savedId };
                const result = await saveIncorporationAction({ id: initialId, payload: data });
                if (result.error || !result.id) return { error: result.error || "تعذر حفظ مسودة التأسيس." };
                setSavedId(result.id);
                setSavedMessage("تم حفظ المسودة قبل توليد الحزمة.");
                return { id: result.id };
              }}
            />
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-[11px] leading-5 text-slate-600">
              أداة فحص إجرائي أولي وليست رأياً قانونياً أو ضماناً لقبول الطلب. تخضع المتطلبات للنصوص السارية واللوائح والقرارات والنماذج الرسمية لدى الهيئة العامة للاستثمار والجهات المختصة.
            </div>
          </section>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button type="button" onClick={() => setStep((current) => Math.max(1, current - 1))} disabled={step === 1}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-extrabold text-slate-700 hover:bg-slate-50 disabled:opacity-40"><ChevronRight className="h-4 w-4" />السابق</button>
          <div className="flex flex-wrap gap-2">
            {step < 4 ? <button type="button" onClick={() => setStep((current) => Math.min(4, current + 1))}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-blue-700 to-indigo-700 px-5 py-2.5 text-xs font-extrabold text-white shadow-sm hover:from-blue-600 hover:to-indigo-600">التالي<ChevronLeft className="h-4 w-4" /></button>
              : <button type="button" onClick={() => { void saveDraft().then(() => router.refresh()); }}
                className="rounded-xl bg-gradient-to-l from-blue-700 to-indigo-700 px-5 py-2.5 text-xs font-extrabold text-white shadow-sm hover:from-blue-600 hover:to-indigo-600">حفظ ومراجعة الملفات</button>}
          </div>
        </div>
      </div>

      <aside className="lg:sticky lg:top-20 space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div>
          <p className="text-xs font-bold text-slate-500">ملخص التأسيس</p>
          <h2 className="mt-1 text-sm font-extrabold text-slate-900">{ENTITY_CARDS.find((card) => card.type === data.entityType)?.title}</h2>
        </div>
        <dl className="space-y-2 text-xs">
          <div className="flex justify-between gap-3"><dt className="text-slate-500">القانون</dt><dd className="text-end font-bold text-slate-800">{data.lawType === "law_159" ? "159/1981" : data.lawType === "law_72" ? "72/2017" : "التجارة"}</dd></div>
          <div className="flex justify-between gap-3"><dt className="text-slate-500">رأس المال</dt><dd className="font-bold text-slate-800">{data.issuedCapital || data.capital} ج.م</dd></div>
          <div className="flex justify-between gap-3"><dt className="text-slate-500">الأطراف</dt><dd className="font-bold text-slate-800">{data.entityType === "sole_proprietorship" ? data.owners.length || data.founders.length : data.founders.length}</dd></div>
          {data.entityType !== "sole_proprietorship" && <div className="flex justify-between gap-3"><dt className="text-slate-500">توزيع الحصص/الأسهم</dt><dd className={`font-bold ${sharesTotal === data.totalShares ? "text-emerald-700" : "text-rose-700"}`}>{sharesTotal}/{data.totalShares}</dd></div>}
        </dl>
        <div className={`rounded-xl p-3 text-xs font-extrabold ${validation.legalViolations.length ? "bg-rose-50 text-rose-800" : validation.blockingErrors.length ? "bg-amber-50 text-amber-900" : "bg-emerald-50 text-emerald-800"}`}>
          {validation.legalViolations.length
            ? "مخالفة قانونية"
            : validation.hasOnlyMissingRequiredFields
              ? `${validation.missingRequiredFields.length} حقول مطلوبة للإكمال`
              : validation.blockingErrors.length
                ? "تحتاج البيانات إلى مراجعة"
                : "لا توجد موانع آلية"}
        </div>
        <button type="button" onClick={() => void saveDraft()} disabled={saving}
          className="w-full rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs font-extrabold text-blue-800 hover:bg-blue-100 disabled:opacity-50">
          {saving ? <Loader2 className="mx-auto h-4 w-4 animate-spin" /> : "حفظ مسودة التأسيس"}
        </button>
        <p className="text-[11px] leading-5 text-slate-500">الانتقال إلى مرحلة أخرى لا يحفظ البيانات تلقائياً؛ استخدم زر الحفظ لحفظ المسودة.</p>
      </aside>
    </div>
  );
}
