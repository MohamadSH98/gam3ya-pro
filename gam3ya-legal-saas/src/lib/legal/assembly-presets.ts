import { formatEGP } from "@/lib/utils";
import { tafqeetEGP, tafqeetShares } from "@/lib/legal/tafqeet";
import type { CompanyRecord, PartnerRecord } from "@/types/legal";

export const ASSEMBLY_PRESETS = [
  { id: "headquarters", title: "تغيير المركز الرئيسي", article: "تعديل المادة 4" },
  { id: "management", title: "تعديل الإدارة وحق التوقيع", article: "تعديل مواد الإدارة" },
  { id: "purpose", title: "تعديل أو إضافة غرض الشركة", article: "تعديل المادة 3" },
  { id: "name", title: "تعديل الاسم التجاري", article: "تعديل المادة 2" },
  { id: "capital_increase", title: "زيادة رأس المال", article: "تعديل المادة 6" },
  { id: "share_transfer", title: "التنازل عن حصص / دخول أو تخارج شريك", article: "تعديل هيكل الشركاء" },
] as const;

export type AssemblyPresetId = (typeof ASSEMBLY_PRESETS)[number]["id"];
export type ManagementAction = "appoint" | "remove" | "powers";
export type SigningAuthority = "sole" | "joint";

export interface AssemblyPresetValues {
  newAddress: string;
  newCompanyName: string;
  newPurpose: string;
  managementAction: ManagementAction;
  managerName: string;
  managerGender: "male" | "female";
  managerNationalId: string;
  signingAuthority: SigningAuthority;
  newCapital: string;
  newShareCount: string;
  transferSellerId: string;
  buyerName: string;
  buyerId: string;
  buyerNationality: string;
  transferredShares: string;
}

type PresetCompany = Pick<
  CompanyRecord,
  "name_ar" | "address" | "purpose_text" | "capital" | "total_shares" | "share_value" | "article_mapping" | "company_type"
> & { partners: PartnerRecord[] };

const placeholder = "....................";
const amount = (value: number) => Number.isFinite(value) && Math.abs(value) <= Number.MAX_SAFE_INTEGER / 100
  ? `${formatEGP(value)} جنيه مصري (${tafqeetEGP(value)})`
  : "قيمة غير صالحة";
const shareCount = (value: number, unit: "حصة" | "سهم") =>
  Number.isSafeInteger(value) && value >= 0 && value <= 999_999_999_999_999
    ? `${formatEGP(value)} ${unit} (${tafqeetShares(value, unit)})`
    : "عدد غير صالح";

export function buildAssemblyResolutionText(
  company: PresetCompany,
  selectedPresets: AssemblyPresetId[],
  values: AssemblyPresetValues,
  delegates: string,
  fullCapitalAttendance = false
) {
  const orderedPresets = ASSEMBLY_PRESETS
    .map((preset) => preset.id)
    .filter((presetId) => selectedPresets.includes(presetId));
  const ownershipUnit = company.company_type === "jsc" ? "سهم" : "حصة";
  const resolutions = orderedPresets.map((presetId) => {
    switch (presetId) {
      case "headquarters":
        return [
          `أولاً: تعديل المادة (${company.article_mapping.address}) الخاصة بالمركز الرئيسي.`,
          `قبل التعديل: ${company.address || placeholder}.`,
          `بعد التعديل: يكون المركز الرئيسي للشركة في ${values.newAddress.trim() || placeholder}.`,
        ].join("\n");
      case "management": {
        const actionText = {
          appoint: "تعيين",
          remove: "عزل",
          powers: "تعديل صلاحيات",
        }[values.managementAction];
        const authorityText = values.signingAuthority === "joint" ? "مجتمعين" : "منفرداً";
        const managerTitle = values.managerGender === "female" ? "السيدة/" : "السيد/";
        const removalText = values.managerGender === "female"
          ? " وإنهاء صفتها وصلاحياتها الإدارية"
          : " وإنهاء صفته وصلاحياته الإدارية";
        return [
          `تعديل المادتين (${company.article_mapping.management_appointment}) و(${company.article_mapping.management_powers}) بشأن الإدارة وحق التوقيع.`,
          `قبل التعديل: وفقاً للنص القائم بالنظام الأساسي.`,
          `بعد التعديل: ${actionText} ${managerTitle} ${values.managerName.trim() || placeholder}، رقم الهوية ${values.managerNationalId.trim() || placeholder}${values.managementAction === "remove" ? removalText : `، ويكون حق التوقيع ${authorityText}`}.`,
        ].join("\n");
      }
      case "purpose":
        return [
          `تعديل المادة (${company.article_mapping.purpose}) الخاصة بغرض الشركة.`,
          `قبل التعديل: ${company.purpose_text || placeholder}.`,
          `بعد التعديل: ${values.newPurpose.trim() || placeholder}.`,
        ].join("\n");
      case "name":
        return [
          `تعديل المادة (${company.article_mapping.name}) الخاصة باسم الشركة.`,
          `قبل التعديل: ${company.name_ar}.`,
          `بعد التعديل: ${values.newCompanyName.trim() || placeholder}.`,
        ].join("\n");
      case "capital_increase": {
        const newCapital = Number(values.newCapital);
        const newShareCount = Number(values.newShareCount);
        const increaseAmount = Number.isFinite(newCapital) ? newCapital - company.capital : 0;
        const newShareValue = newShareCount > 0 ? newCapital / newShareCount : 0;
        return [
          `تعديل المادة (${company.article_mapping.capital}) الخاصة برأس المال.`,
          `قبل التعديل: رأس المال ${amount(company.capital)} موزع على ${shareCount(company.total_shares, ownershipUnit)}، قيمة كل منها ${amount(company.share_value)}.`,
          `مقدار الزيادة: ${amount(increaseAmount)}.`,
          `بعد التعديل: يصبح رأس المال ${amount(Number.isFinite(newCapital) ? newCapital : 0)} موزعاً على ${shareCount(Number.isFinite(newShareCount) ? newShareCount : 0, ownershipUnit)}، قيمة كل منها ${amount(newShareValue)}.`,
        ].join("\n");
      }
      case "share_transfer": {
        const seller = company.partners.find((partner) => partner.id === values.transferSellerId);
        const buyer = company.partners.find((partner) => partner.id_number === values.buyerId.trim());
        const transferCount = Number(values.transferredShares);
        const sellerRemaining = seller
          ? seller.shares - (Number.isFinite(transferCount) ? transferCount : 0)
          : 0;
        const buyerAfter = (buyer?.shares || 0) + (Number.isFinite(transferCount) ? transferCount : 0);
        return [
          `إثبات التنازل عن الحصص وتعديل هيكل الشركاء.`,
          `قبل التعديل: يملك السيد/ ${seller?.full_name || placeholder} عدد ${shareCount(seller?.shares || 0, "حصة")}، ويملك المشتري ${shareCount(buyer?.shares || 0, "حصة")}.`,
          `بعد التعديل: يتنازل السيد/ ${seller?.full_name || placeholder} إلى السيد/ ${values.buyerName.trim() || placeholder}، رقم الهوية ${values.buyerId.trim() || placeholder}، الجنسية ${values.buyerNationality.trim() || placeholder}، عن عدد ${shareCount(Number.isFinite(transferCount) ? transferCount : 0, "حصة")}؛ ليصبح رصيد المتنازل ${shareCount(sellerRemaining, "حصة")} ورصيد المشتري ${shareCount(buyerAfter, "حصة")}.`,
        ].join("\n");
      }
    }
  });

  const isSoleOwnerCompany = company.company_type === "opc";
  if (resolutions.length === 0) {
    if (isSoleOwnerCompany) return "محضر قرارات مالك الشركة (شركة شخص واحد):";
    return fullCapitalAttendance
      ? `قرارات الجمعية العامة غير العادية:\nانعقاد الجمعية بحضور كامل رأس المال وتنازل الحاضرين عن مواعيد وإجراءات الدعوة.`
      : "";
  }
  if (fullCapitalAttendance && !isSoleOwnerCompany) {
    resolutions.push("انعقاد الجمعية بحضور كامل رأس المال وتنازل الحاضرين عن مواعيد وإجراءات الدعوة.");
  }
  resolutions.push(
    `ويُفوَّض السيد/ ${delegates.trim() || "مفوض مكتب المحاماة"} في إنهاء إجراءات التوثيق والتصديق والتأشير بهذه التعديلات في السجل التجاري أمام الجهات المختصة.`
  );
  const heading = isSoleOwnerCompany
    ? "محضر قرارات مالك الشركة (شركة شخص واحد):"
    : "قرارات الجمعية العامة غير العادية:";
  return `${heading}\n${resolutions.join("\n\n")}`;
}
