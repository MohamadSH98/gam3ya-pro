import type { PartnerRecord } from "@/types/legal";
import { isForeignNationality } from "@/lib/utils";
import { parseEgyptianNationalId } from "@/lib/legal/arabic-grammar";

export function getPartnerGender(partner: PartnerRecord): PartnerRecord["gender"] {
  if (
    partner.partner_type === "natural" &&
    partner.id_type !== "passport" &&
    !isForeignNationality(partner.nationality)
  ) {
    return parseEgyptianNationalId(partner.id_number || "")?.gender || partner.gender;
  }
  return partner.gender;
}

export function formatPartnerReference(p: PartnerRecord, blankMode = false): string {
  const star = (v?: string | null) => (blankMode ? "***" : (v && v.trim() ? v.trim() : "***"));

  if (p.partner_type === "legal") {
    const repTitle = p.legal_representative_title || "الممثل القانوني";
    return `شركة/ ${star(p.full_name)} (سجل تجاري رقم ${star(p.commercial_register_number)})، ويمثلها قانوناً ${repTitle} السيد/ ${star(p.legal_representative_name)} (هوية رقم ${star(p.legal_representative_id)})`;
  }

  const gender = getPartnerGender(p);
  const title = gender === "female" ? "السيدة/" : "السيد/";
  const idLabel = p.id_type === "passport" || isForeignNationality(p.nationality) ? "جواز سفر رقم" : "بطاقة رقم قومي";
  const addressText = isForeignNationality(p.nationality)
    ? star(p.nationality) // قاعدة المكتب والهيئة: عنوان الأجنبي يُكتب بالدولة فقط
    : star(p.address);

  return `${title} ${star(p.full_name)} (${star(p.nationality)})، ${idLabel}: ${star(p.id_number)}، المقيم${gender === "female" ? "ة" : ""} في: ${addressText}`;
}

export function formatPartnerShortName(p: PartnerRecord, blankMode = false): string {
  if (blankMode) return "***";
  if (p.partner_type === "legal") {
    return `شركة/ ${p.full_name}`;
  }
  return `${getPartnerGender(p) === "female" ? "السيدة/" : "السيد/"} ${p.full_name}`;
}

/**
 * صياغة نحوية دقيقة لمادة تعيين المديرين ومادة الصلاحيات (مفرد مذكر / مفرد مؤنث / مثنى / جمع)
 */
export function buildManagementGrammar(managers: PartnerRecord[], blankMode = false): {
  appointmentClause: string;
  powersClause: string;
  roleTitlePlurality: string;
} {
  const normalizedManagers = managers.map((manager) => ({
    ...manager,
    gender: getPartnerGender(manager),
  }));
  if (normalizedManagers.length === 0) {
    return {
      appointmentClause: "يتولى إدارة الشركة المدير المعين بقرار الشركاء.",
      powersClause: "يكون لمدير الشركة كافة الصلاحيات اللازمة لإدارة الشركة وتمثيلها أمام القضاء والغير.",
      roleTitlePlurality: "مدير",
    };
  }

  const namesList = normalizedManagers.map((m) => formatPartnerShortName(m, blankMode)).join(" و ");
  const hasJoint = normalizedManagers.some((m) => m.authority_type === "joint");
  const allFemale = normalizedManagers.every((m) => m.gender === "female");

  if (normalizedManagers.length === 1) {
    const m = normalizedManagers[0];
    const isFem = m.gender === "female";
    const pronoun = isFem ? "لها" : "له";
    const managerNoun = isFem ? "لمديرة الشركة منفردة" : "لمدير الشركة منفرداً";
    const appointSuffix = isFem ? "مديرةً للشركة منفردةً" : "مديراً للشركة منفرداً";

    return {
      roleTitlePlurality: isFem ? "مديرة" : "مدير",
      appointmentClause: `يتولى إدارة الشركة ${formatPartnerShortName(m, blankMode)} بصفته${isFem ? "ا" : ""} ${appointSuffix} لمدة غير محددة.`,
      powersClause: `يكون ${managerNoun} أوسع السلطات والصلاحيات اللازمة لإدارة الشركة وتمثيلها أمام القضاء والغير والبنوك والجهات الحكومية وغير الحكومية والشهر العقاري، و${pronoun} حق التوقيع على كافة العقود والاتفاقيات وفتح وتشغيل وغلق الحسابات البنكية والسحب والإيداع وطلب التسهيلات الائتمانية، وكذلك تأسيس الشركات وفتح فروع للشركة داخل جمهورية مصر العربية أو خارجها وتوقيع عقودها وتعديلاتها وتوكيل الغير في كل أو بعض هذه الصلاحيات.`,
    };
  }

  if (normalizedManagers.length === 2) {
    const authorityMode = hasJoint
      ? allFemale ? "مجتمعتين" : "مجتمعين"
      : allFemale ? "مجتمعتين أو منفردتين" : "مجتمعين أو منفردين";
    const managerDual = allFemale ? "لمديرتي الشركة" : "لمديري الشركة";
    const pronoun = "لهما";

    return {
      roleTitlePlurality: allFemale ? "مديرتين" : "مديرين",
      appointmentClause: `يتولى إدارة الشركة كل من ${namesList} ${authorityMode} لمدة غير محددة.`,
      powersClause: `يكون ${managerDual} ${authorityMode} أوسع السلطات والصلاحيات اللازمة لإدارة الشركة وتمثيلها أمام القضاء والغير والبنوك والجهات الحكومية وغير الحكومية والشهر العقاري، و${pronoun} حق التوقيع على كافة العقود والاتفاقيات وفتح وتشغيل وغلق الحسابات البنكية والسحب والإيداع وطلب التسهيلات الائتمانية، وكذلك تأسيس الشركات وفتح فروع للشركة داخل جمهورية مصر العربية أو خارجها وتوقيع عقودها وتعديلاتها وتوكيل الغير في كل أو بعض هذه الصلاحيات.`,
    };
  }

  // 3 أو أكثر (جمع)
  const authorityMode = hasJoint
    ? allFemale ? "مجتمعات" : "مجتمعين"
    : allFemale ? "مجتمعات أو منفردات" : "مجتمعين أو منفردين";
  const managerPlural = allFemale ? "لمديرات الشركة" : "لمديري الشركة";
  const pronoun = allFemale ? "لهن" : "لهم";

  return {
    roleTitlePlurality: allFemale ? "مديرات" : "مديرين",
    appointmentClause: `يتولى إدارة الشركة كل من ${namesList} ${authorityMode} لمدة غير محددة.`,
    powersClause: `يكون ${managerPlural} ${authorityMode} أوسع السلطات والصلاحيات اللازمة لإدارة الشركة وتمثيلها أمام القضاء والغير والبنوك والجهات الحكومية وغير الحكومية والشهر العقاري، و${pronoun} حق التوقيع على كافة العقود والاتفاقيات وفتح وتشغيل وغلق الحسابات البنكية والسحب والإيداع وطلب التسهيلات الائتمانية، وكذلك تأسيس الشركات وفتح فروع للشركة داخل جمهورية مصر العربية أو خارجها وتوقيع عقودها وتعديلاتها وتوكيل الغير في كل أو بعض هذه الصلاحيات.`,
  };
}
