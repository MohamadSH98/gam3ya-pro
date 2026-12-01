import { parseEgyptianNationalId } from "@/lib/legal/arabic-grammar";
import { buildCapTableRows } from "@/lib/legal/cap-table";
import { isForeignNationality, sanitizeFileName } from "@/lib/utils";

export type IncorporationEntityType =
  | "sole_proprietorship"
  | "one_person"
  | "llc"
  | "jsc"
  | "general_partnership"
  | "limited_partnership";

export type IncorporationLawType = "law_159" | "law_72" | "commercial_law";

export interface IncorporationPerson {
  id?: string;
  fullName: string;
  nationality?: string;
  nationalIdOrPassport?: string;
  idType?: "national_id" | "passport";
  personType?: "natural" | "legal";
  address?: string;
  partnerRole?: "owner" | "founder" | "partner" | "general_partner" | "limited_partner" | "shareholder";
  shares?: number;
  percentage?: number;
  isManager?: boolean;
  signingAuthority?: boolean;
  authorityType?: "sole" | "joint" | "limited";
  gender?: "male" | "female";
}

export interface IncorporationManager extends IncorporationPerson {
  role?: string;
  isChairman?: boolean;
  isManagingDirector?: boolean;
}

export interface IncorporationData {
  entityType: IncorporationEntityType;
  lawType?: IncorporationLawType;
  proposedNameAr: string;
  tradeNameAr?: string;
  hqAddress?: string;
  durationYears?: number | null;
  purpose?: string;
  capital?: number;
  issuedCapital?: number;
  authorizedCapital?: number | null;
  paidPercentage?: number;
  totalShares?: number;
  shareValue?: number;
  founders?: IncorporationPerson[];
  owners?: IncorporationPerson[];
  managers?: IncorporationManager[];
  board?: IncorporationManager[];
  auditor?: { name?: string; registryNumber?: string; address?: string };
}

export interface IncorporationValidationResult {
  blockingErrors: string[];
  missingRequiredFields: string[];
  hasOnlyMissingRequiredFields: boolean;
  legalViolations: string[];
  legalWarnings: string[];
  requiresSecurityClearance: boolean;
  contractSectionsEnabled: boolean;
  boardSectionEnabled: boolean;
  auditorSectionEnabled: boolean;
  capTable: ReturnType<typeof buildCapTableRows>;
}

const RESTRICTED_ONE_PERSON_ACTIVITIES = ["بنوك", "تأمين", "ادخار", "تلقي أموال", "اكتتاب عام"];
const REGULATED_ACTIVITIES: Array<{ term: string; notice: string }> = [
  { term: "استيراد", notice: "نشاط الاستيراد قد يتطلب القيد في سجل المستوردين واستيفاء شروط الملكية ورأس المال." },
  { term: "سياحة", notice: "النشاط السياحي قد يتطلب ترخيصاً وموافقات وزارة السياحة والآثار." },
  { term: "أدوية", notice: "نشاط الأدوية قد يتطلب تراخيص وموافقات هيئة الدواء المصرية." },
  { term: "صيدلة", notice: "النشاط الصيدلي يخضع لترخيص مهني وموافقات هيئة الدواء المصرية." },
  { term: "تطوير عقاري", notice: "التطوير العقاري قد يخضع لاشتراطات الترخيص والضمانات ورأس المال الخاصة بالنشاط." },
  { term: "إلحاق عمالة", notice: "إلحاق العمالة يتطلب التحقق من ترخيص وزارة العمل والضمانات المقررة." },
  { term: "أمن وحراسة", notice: "الأمن والحراسة نشاط مرخص وقد يخضع لاشتراطات الجنسية والموافقات الأمنية." },
  { term: "تمويل", notice: "نشاط التمويل يتطلب موافقة وترخيص الجهة الرقابية المختصة." },
  { term: "تعليم", notice: "النشاط التعليمي قد يتطلب ترخيصاً وموافقة وزارة التربية والتعليم أو الجهة المختصة." },
  { term: "إعلام", notice: "النشاط الإعلامي قد يتطلب تراخيص وموافقات المجلس الأعلى لتنظيم الإعلام." },
];

function isValidTafqeetAmount(value: number): boolean {
  if (!Number.isFinite(value) || Math.abs(value) > Number.MAX_SAFE_INTEGER / 100) return false;
  return Number.isSafeInteger(Math.round(value * 100));
}

function peopleIn(data: IncorporationData): IncorporationPerson[] {
  return [...(data.founders || []), ...(data.owners || []), ...(data.managers || []), ...(data.board || [])];
}

function nonEmpty(value?: string): boolean {
  return Boolean(value?.trim());
}

export function validateIncorporation(data: IncorporationData): IncorporationValidationResult {
  const blockingErrors: string[] = [];
  const missingRequiredErrors = new Set<string>();
  const legalViolations: string[] = [];
  const legalWarnings: string[] = [];
  const founders = data.founders || [];
  const owners = data.owners || [];
  const managers = data.managers || [];
  const board = data.board || [];
  const capital = data.issuedCapital ?? data.capital ?? 0;
  const paidPercentage = data.paidPercentage;
  const addMissingRequiredError = (message: string) => {
    blockingErrors.push(message);
    missingRequiredErrors.add(message);
  };
  const addLegalViolation = (message: string) => {
    blockingErrors.push(message);
    legalViolations.push(message);
  };
  const capTable = buildCapTableRows(
    founders.map((person, index) => ({
      id: person.id || `founder-${index}`,
      name: person.fullName,
      shares: Number.isSafeInteger(person.shares) && (person.shares || 0) >= 0 ? person.shares || 0 : -1,
    })),
    data.shareValue ?? 0,
  );

  if (!nonEmpty(data.proposedNameAr)) addMissingRequiredError("الاسم المقترح للكيان مطلوب.");
  if (!nonEmpty(data.hqAddress)) addMissingRequiredError("عنوان المركز الرئيسي مطلوب.");
  if (!nonEmpty(data.purpose)) addMissingRequiredError("يجب إدخال غرض ونشاط الكيان.");
  if (capital <= 0) addMissingRequiredError("يجب أن يكون رأس المال المصدر أكبر من صفر.");
  if ([...founders, ...owners, ...managers, ...board].some((person) => !nonEmpty(person.fullName))) {
    addMissingRequiredError("يجب إدخال الاسم الكامل لكل مؤسس أو مالك أو مدير أو عضو مجلس إدارة.");
  }
  if (data.durationYears != null &&
      (!Number.isSafeInteger(data.durationYears) || data.durationYears <= 0 || data.durationYears > 999_999_999_999_999)) {
    blockingErrors.push("مدة الكيان يجب أن تكون عدداً صحيحاً موجباً صالحاً للتفقيط.");
  }
  if ([...founders, ...owners].some((person) =>
    person.shares != null &&
    (!Number.isSafeInteger(person.shares) || person.shares < 0 || person.shares > 999_999_999_999_999),
  )) {
    blockingErrors.push("عدد الحصص أو الأسهم يجب أن يكون عدداً صحيحاً غير سالب وضمن نطاق التفقيط.");
  }
  if (data.totalShares != null &&
      (!Number.isSafeInteger(data.totalShares) || data.totalShares < 0 || data.totalShares > 999_999_999_999_999)) {
    blockingErrors.push("إجمالي الحصص أو الأسهم يجب أن يكون عدداً صحيحاً غير سالب وضمن نطاق التفقيط.");
  }
  for (const [label, value] of [
    ["رأس المال", capital],
    ...(data.authorizedCapital == null ? [] : [["رأس المال المرخص به", data.authorizedCapital] as [string, number]]),
    ...(data.shareValue == null ? [] : [["القيمة الاسمية", data.shareValue] as [string, number]]),
  ] as Array<[string, number]>) {
    if (!isValidTafqeetAmount(value) || value < 0) {
      blockingErrors.push(`${label} يجب أن يكون مبلغاً موجباً صالحاً للتفقيط.`);
    }
  }

  if ((data.entityType === "general_partnership" || data.entityType === "limited_partnership") &&
      data.lawType !== "commercial_law") {
    addLegalViolation("يخضع شكل شركات الأشخاص لقانون التجارة رقم 17 لسنة 1999؛ اختر قانون التجارة.");
  }
  if (data.entityType === "sole_proprietorship" && data.lawType === "law_159") {
    addLegalViolation("المنشأة الفردية لا تؤسس كشركة وفق قانون 159؛ اختر قانون الاستثمار أو قانون التجارة بحسب مسار النشاط.");
  }
  if (["one_person", "llc", "jsc"].includes(data.entityType) &&
      data.lawType === "commercial_law") {
    addLegalViolation("الشكل القانوني المختار يخضع لقانون الشركات أو قانون الاستثمار، وليس لقانون شركات الأشخاص.");
  }

  if (data.entityType === "sole_proprietorship") {
    const naturalOwners = (owners.length ? owners : founders).filter((person) =>
      (person.personType || "natural") === "natural",
    );
    if (naturalOwners.length !== 1 || (owners.length ? owners : founders).length !== 1) {
      addLegalViolation("المنشأة الفردية يجب أن يكون لها مالك واحد فقط من الأشخاص الطبيعيين.");
    }
  }

  if (data.entityType === "one_person") {
    if (founders.length !== 1) {
      const error = "يجب أن يكون لشركة الشخص الواحد مؤسس واحد فقط.";
      if (founders.length === 0) addMissingRequiredError(error);
      else addLegalViolation(error);
    }
    if (capital < 1000) {
      const error = "رأس المال المصدر يجب ألا يقل عن 1,000 جنيه مصري.";
      if (capital <= 0) addMissingRequiredError(error);
      else addLegalViolation(error);
    }
    if (paidPercentage !== 100) {
      const error = "يجب سداد 100% من رأس المال عند التأسيس.";
      if (paidPercentage == null) addMissingRequiredError(error);
      else addLegalViolation(error);
    }
    const purpose = data.purpose || "";
    const restricted = RESTRICTED_ONE_PERSON_ACTIVITIES.filter((term) => purpose.includes(term));
    if (restricted.length) {
      legalWarnings.push(`راجع جواز شكل شركة الشخص الواحد للنشاط المقترح؛ يتضمن نشاطاً مقيداً: ${restricted.join("، ")}.`);
    }
  }

  if (data.entityType === "llc") {
    if (founders.length < 2 || founders.length > 50) {
      const error = "يجب أن يتراوح عدد الشركاء في الشركة ذات المسؤولية المحدودة بين 2 و50 شريكاً.";
      if (founders.length === 0) addMissingRequiredError(error);
      else addLegalViolation(error);
    }
    if (founders.some((person) => !nonEmpty(person.fullName))) {
      addMissingRequiredError("يجب إدخال الاسم الكامل لكل شريك في الشركة ذات المسؤولية المحدودة.");
    }
    if (data.shareValue == null || data.shareValue <= 0) {
      addMissingRequiredError("يجب إدخال قيمة اسمية موجبة للحصة.");
    }
    const totalShares = founders.reduce((sum, person) => sum + (person.shares || 0), 0);
    if (!Number.isSafeInteger(data.totalShares) || totalShares !== data.totalShares) {
      blockingErrors.push("مجموع حصص الشركاء لا يساوي إجمالي الحصص المحدد.");
    }
    const capTableCapital = capTable.reduce((sum, row) => sum + row.capital, 0);
    if (!Number.isFinite(capTableCapital) || Math.round(capTableCapital * 100) !== Math.round(capital * 100)) {
      blockingErrors.push("يجب أن يساوي إجمالي الحصص مضروباً في القيمة الاسمية رأس المال المصدر.");
    }
    const percentageTotal = capTable.reduce((sum, row) => sum + row.percentage, 0);
    if (Math.round(percentageTotal * 100) !== 10000) {
      blockingErrors.push("يجب أن يساوي مجموع نسب الشركاء 100.00% وفق جدول توزيع الحصص.");
    }
    if (!managers.some((manager) => nonEmpty(manager.fullName)) &&
        !founders.some((person) => person.isManager && nonEmpty(person.fullName))) {
      addMissingRequiredError("يجب تعيين مدير واحد على الأقل وإدخال اسمه للشركة ذات المسؤولية المحدودة.");
    }
    if (capital >= 250000 || founders.length > 10) {
      legalWarnings.push("يلزم التحقق من وجوب تعيين مراقب حسابات وفق رأس المال وعدد الشركاء؛ راجع متطلبات الهيئة قبل الإيداع.");
    }
  }

  if (data.entityType === "jsc") {
    if (founders.length < 3) {
      const error = "يجب ألا يقل عدد مؤسسي شركة المساهمة عن ثلاثة.";
      if (founders.length === 0) addMissingRequiredError(error);
      else addLegalViolation(error);
    }
    if (founders.some((person) => !nonEmpty(person.fullName))) {
      blockingErrors.push("يجب إدخال الاسم الكامل لكل مؤسس في شركة المساهمة.");
    }
    if (capital < 250000) {
      const error = "رأس المال المصدر لشركة المساهمة يجب ألا يقل عن 250,000 جنيه مصري.";
      if (capital <= 0) addMissingRequiredError(error);
      else addLegalViolation(error);
    }
    if (data.authorizedCapital != null &&
        (data.authorizedCapital < capital || data.authorizedCapital > capital * 10)) {
      blockingErrors.push("رأس المال المرخص به يجب ألا يقل عن المصدر وألا يزيد على عشرة أمثاله.");
    }
    const totalShares = founders.reduce((sum, person) => sum + (person.shares || 0), 0);
    if (!Number.isSafeInteger(data.totalShares) || totalShares !== data.totalShares) {
      blockingErrors.push("مجموع أسهم المؤسسين لا يساوي إجمالي الأسهم المحدد.");
    }
    const issuedFromShares = totalShares * (data.shareValue || 0);
    if (!Number.isFinite(issuedFromShares) || Math.round(issuedFromShares * 100) !== Math.round(capital * 100)) {
      blockingErrors.push("يجب أن يساوي إجمالي الأسهم مضروباً في القيمة الاسمية رأس المال المصدر.");
    }
    if (data.shareValue == null || data.shareValue < 0.1 || data.shareValue > 1000) {
      blockingErrors.push("القيمة الاسمية للسهم يجب أن تكون بين 0.10 و1,000 جنيه مصري.");
    }
    if (paidPercentage == null || paidPercentage < 10 || paidPercentage > 100) {
      blockingErrors.push("نسبة المسدد عند التأسيس يجب أن تكون بين 10% و100%.");
    }
    if (Math.round(capTable.reduce((sum, row) => sum + row.percentage, 0) * 100) !== 10000) {
      blockingErrors.push("يجب أن يساوي مجموع نسب اكتتاب المؤسسين 100.00%.");
    }
    if (board.length < 3) {
      const error = "يجب ألا يقل عدد أعضاء أول مجلس إدارة عن ثلاثة.";
      if (board.length === 0) addMissingRequiredError(error);
      else addLegalViolation(error);
    }
    if (board.some((member) => !nonEmpty(member.fullName))) {
      blockingErrors.push("يجب إدخال الاسم الكامل لكل عضو في أول مجلس الإدارة.");
    }
    if (!board.some((member) => member.isChairman && nonEmpty(member.fullName)) ||
        !board.some((member) => member.isManagingDirector && nonEmpty(member.fullName))) {
      blockingErrors.push("يجب تحديد رئيس مجلس الإدارة والعضو المنتدب من أعضاء المجلس.");
    }
    if (!nonEmpty(data.auditor?.name) || !nonEmpty(data.auditor?.registryNumber)) {
      blockingErrors.push("يجب إدخال اسم مراقب الحسابات ورقم قيده.");
    }
  }

  if (data.entityType === "general_partnership") {
    const generalPartners = founders.filter((person) => person.partnerRole === "general_partner");
    if (generalPartners.length < 2) blockingErrors.push("يجب وجود شريكين متضامنين على الأقل في شركة التضامن.");
    const partnerNames = generalPartners.map((person) => person.fullName.trim()).filter(Boolean);
    const tradeName = data.tradeNameAr || "";
    if (!tradeName.includes("وشركاه") || !partnerNames.some((name) => tradeName.includes(name))) {
      legalWarnings.push("ينبغي أن يتضمن عنوان شركة التضامن اسم شريك متضامن وعبارة «وشركاه».");
    }
  }

  if (data.entityType === "limited_partnership") {
    const generalPartners = founders.filter((person) => person.partnerRole === "general_partner");
    const limitedPartners = founders.filter((person) => person.partnerRole === "limited_partner");
    if (!generalPartners.length) blockingErrors.push("يجب وجود شريك متضامن واحد على الأقل.");
    if (!limitedPartners.length) blockingErrors.push("يجب وجود شريك موصٍ واحد على الأقل.");
    const proposedName = data.proposedNameAr || "";
    const tradeName = data.tradeNameAr || "";
    for (const partner of limitedPartners) {
      const name = partner.fullName.trim();
      const listedAsManager = [...managers, ...board].some((manager) =>
        (partner.id && manager.id === partner.id) ||
        (partner.nationalIdOrPassport && manager.nationalIdOrPassport === partner.nationalIdOrPassport) ||
        (name && manager.fullName.trim() === name),
      );
      if (partner.isManager || partner.signingAuthority || listedAsManager) {
        addLegalViolation(`لا يجوز منح الشريك الموصي ${name || "المحدد"} سلطة إدارة أو توقيع؛ وإلا تعرض للمسؤولية التضامنية غير المحدودة وفق قانون التجارة.`);
      }
      if (name && (proposedName.includes(name) || tradeName.includes(name))) {
        addLegalViolation(`لا يجوز إدراج اسم الشريك الموصي ${name} في الاسم المقترح أو الاسم التجاري وفق حظر قانون التجارة.`);
      }
    }
  }

  if (data.entityType === "general_partnership" || data.entityType === "limited_partnership") {
    const generalPartners = founders.filter((person) => person.partnerRole === "general_partner");
    const managersOutsideGeneralPartners = managers.filter((manager) =>
      !generalPartners.some((partner) =>
        (partner.id && manager.id === partner.id) ||
        (partner.nationalIdOrPassport && manager.nationalIdOrPassport === partner.nationalIdOrPassport) ||
        (partner.fullName.trim() && partner.fullName.trim() === manager.fullName.trim()),
      ),
    );
    if (managersOutsideGeneralPartners.length) {
      addLegalViolation("تقتصر إدارة شركة الأشخاص وسلطة التوقيع فيها على الشريك المتضامن أو الشركاء المتضامنين.");
    }
    const totalShares = founders.reduce((sum, person) => sum + (person.shares || 0), 0);
    if (!Number.isSafeInteger(data.totalShares) || (data.totalShares || 0) <= 0) {
      blockingErrors.push("يجب تحديد إجمالي موجب وصحيح لعدد حصص الشركاء.");
    }
    if (data.shareValue == null || data.shareValue <= 0) {
      blockingErrors.push("يجب إدخال قيمة اسمية موجبة للحصة.");
    }
    if (data.totalShares != null && totalShares !== data.totalShares) {
      blockingErrors.push("مجموع حصص الشركاء لا يساوي إجمالي الحصص المحدد.");
    }
    if (data.shareValue != null && data.totalShares != null &&
        Math.round(data.shareValue * data.totalShares * 100) !== Math.round(capital * 100)) {
      blockingErrors.push("يجب أن يساوي إجمالي الحصص مضروباً في القيمة الاسمية رأس المال.");
    }
    if (data.totalShares && data.totalShares > 0) {
      const distribution = capTable.reduce((sum, row) => sum + row.percentage, 0);
      if (Math.round(distribution * 100) !== 10000) blockingErrors.push("يجب أن يساوي مجموع نسب الشركاء 100.00%.");
    }
  }

  for (const person of peopleIn(data)) {
    if (!person.nationality || isForeignNationality(person.nationality)) continue;
    const id = person.nationalIdOrPassport?.trim();
    const looksLikeNationalId = Boolean(id && /^[0-9٠-٩۰-۹]{14}$/.test(id));
    if (id && ((person.idType || "national_id") === "national_id" || looksLikeNationalId)) {
      const parsed = parseEgyptianNationalId(id);
      if (!parsed) {
        blockingErrors.push(`رقم بطاقة الرقم القومي المصري غير صحيح: ${person.fullName || "أحد الأطراف"}؛ يجب إدخال رقم صالح من 14 رقماً.`);
      } else {
        if (person.gender && person.gender !== parsed.gender) {
          legalWarnings.push(`النوع المستخرج من الرقم القومي لا يطابق البيانات المدخلة لـ ${person.fullName || "أحد الأطراف"}؛ تم اعتماد النوع المستخرج.`);
        }
        if (parsed.isMinor) {
          legalWarnings.push(`${person.fullName || "أحد الأطراف"} دون 21 عاماً؛ يلزم التحقق من ولاية/وصاية ولي الأمر أو إذن المحكمة الحسبية بحسب الحالة قبل التأسيس.`);
        }
      }
    }
  }

  const requiresSecurityClearance = peopleIn(data).some((person) =>
    Boolean(person.nationality && isForeignNationality(person.nationality)),
  );
  if (requiresSecurityClearance) {
    legalWarnings.push("يوجد طرف غير مصري؛ تحقق من موافقات الجهات الأمنية والقيود الخاصة بالنشاط قبل تقديم الملف.");
  }

  const purpose = data.purpose || "";
  for (const activity of REGULATED_ACTIVITIES) {
    if (purpose.includes(activity.term)) legalWarnings.push(activity.notice);
  }

  const missingRequiredFields: string[] = [];
  if (!nonEmpty(data.proposedNameAr)) missingRequiredFields.push("الاسم المقترح");
  if (!nonEmpty(data.hqAddress)) missingRequiredFields.push("عنوان المركز الرئيسي");
  if (!nonEmpty(data.purpose)) missingRequiredFields.push("غرض ونشاط الكيان");
  if (capital <= 0) missingRequiredFields.push("رأس المال المصدر");
  const requiredPeople = data.entityType === "sole_proprietorship"
    ? (owners.length ? owners : founders)
    : data.entityType === "llc"
      ? [...founders, ...managers]
      : data.entityType === "jsc"
        ? [...founders, ...board]
        : founders;
  requiredPeople.forEach((person, index) => {
    if (!nonEmpty(person.fullName)) missingRequiredFields.push(`اسم الطرف ${index + 1}`);
  });
  if (data.entityType === "llc" && (data.shareValue == null || data.shareValue <= 0)) {
    missingRequiredFields.push("القيمة الاسمية للحصة");
  }
  const uniqueBlockingErrors = [...new Set(blockingErrors)];
  return {
    blockingErrors: uniqueBlockingErrors,
    missingRequiredFields,
    hasOnlyMissingRequiredFields: uniqueBlockingErrors.length > 0 &&
      uniqueBlockingErrors.every((error) => missingRequiredErrors.has(error)),
    legalViolations: [...new Set(legalViolations)],
    legalWarnings: [...new Set(legalWarnings)],
    requiresSecurityClearance,
    contractSectionsEnabled: data.entityType !== "sole_proprietorship",
    boardSectionEnabled: data.entityType === "jsc",
    auditorSectionEnabled: data.entityType === "jsc" || data.entityType === "llc",
    capTable,
  };
}

export function getIncorporationGafiChecklist(data: IncorporationData): string[] {
  const checklist = ["مستند إثبات المقر: عقد إيجار أو سند ملكية بحسب الحالة."];
  if (data.entityType !== "sole_proprietorship") {
    checklist.push("مشروع عقد التأسيس/النظام الأساسي أو نموذج التأسيس المعتمد بحسب الشكل القانوني.");
  } else {
    checklist.push("طلب تأسيس منشأة فردية (بدون عقد تأسيس).");
  }
  checklist.push("بطاقات الرقم القومي للمصريين أو جوازات السفر للأجانب للمؤسسين/المالك والمديرين.");
  if (["llc", "jsc", "one_person"].includes(data.entityType)) {
    checklist.push("شهادة عدم التباس الاسم التجاري من الجهة المختصة.");
  }
  if (data.entityType === "jsc" || data.entityType === "one_person") {
    checklist.push("شهادة بنكية بإيداع رأس المال/المسدد وفق الشكل القانوني وإجراءات الهيئة.");
  }
  if (data.entityType === "jsc") {
    checklist.push("شهادة إيداع/قيد الأسهم لدى شركة مصر للمقاصة والإيداع والقيد المركزي (MCDR).");
    checklist.push("شهادة قيد مراقب الحسابات بسجل مراقبي الحسابات.");
  }
  if (data.entityType === "llc" || data.entityType === "general_partnership" ||
      data.entityType === "limited_partnership") {
    checklist.push("بيانات الشركاء ونسبهم وسلطات الإدارة والتوقيع.");
  }
  if (data.entityType === "one_person") checklist.push("إقرار المالك بملكية الشركة وإقرار عدم تعارض النشاط مع القيود القانونية.");
  if (validateIncorporation(data).requiresSecurityClearance) {
    checklist.push("موافقة/استعلام أمني للأطراف الأجانب عند انطباقه.");
  }
  checklist.push("التوكيلات أو التفويضات القانونية لمقدم الطلب، إن وجد.");
  return checklist;
}

export function getIncorporationAppointmentFileNames(data: IncorporationData): string[] {
  const appointments = data.entityType === "jsc"
    ? data.board || []
    : data.entityType === "llc" || data.entityType === "one_person"
      ? [...(data.managers || []), ...(data.founders || []).filter((person) => person.isManager)]
      : [];
  const seen = new Set<string>();
  const usedNames = new Set<string>();
  const fileNames: string[] = [];
  for (const [index, person] of appointments.entries()) {
    const key = person.nationalIdOrPassport?.trim() || person.fullName.trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    const baseName = `03_اقرار_قبول_التعيين_${sanitizeFileName(person.fullName || `مسؤول_${index + 1}`)}`;
    let fileName = `${baseName}.docx`;
    let duplicate = 2;
    while (usedNames.has(fileName)) {
      fileName = `${baseName}_${duplicate}.docx`;
      duplicate += 1;
    }
    usedNames.add(fileName);
    fileNames.push(fileName);
  }
  return fileNames;
}

export function getIncorporationDocxFileList(data: IncorporationData): string[] {
  const primaryFiles: Record<IncorporationEntityType, string> = {
    sole_proprietorship: "01_طلب_تأسيس_منشأة_فردية.docx",
    one_person: "01_النظام_الأساسي_لشركة_شخص_واحد.docx",
    llc: "01_عقد_تأسيس_شركة_ذات_مسئولية_محدودة.docx",
    jsc: "01_العقد_الابتدائي_والنظام_الأساسي_مساهمة.docx",
    general_partnership: "01_عقد_شركة_تضامن.docx",
    limited_partnership: "01_عقد_شركة_توصية_بسيطة.docx",
  };
  const files = [primaryFiles[data.entityType]];
  if (data.entityType === "general_partnership" || data.entityType === "limited_partnership") {
    files.push("02_ملخص_عقد_الشركة_للشهر_والتسجيل.docx");
  }
  files.push(...getIncorporationAppointmentFileNames(data));
  if (data.entityType === "jsc" || (data.entityType === "llc" && nonEmpty(data.auditor?.name))) {
    files.push("04_قبول_مراقب_الحسابات.docx");
  }
  files.push("05_اقرار_صحة_البيانات_وتفويض_التأسيس.docx");
  if (validateIncorporation(data).requiresSecurityClearance) {
    files.push("06_بيانات_الاستعلام_الامني_للاجانب.docx");
  }
  files.push("07_قائمة_مستندات_شباك_التأسيس_GAFI.docx");
  return files;
}
