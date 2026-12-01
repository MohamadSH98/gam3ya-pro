import { formatEGP } from "@/lib/utils";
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
  "name_ar" | "address" | "purpose_text" | "capital" | "total_shares" | "share_value" | "article_mapping"
> & { partners: PartnerRecord[] };

const placeholder = "....................";

export function buildAssemblyResolutionText(
  company: PresetCompany,
  selectedPresets: AssemblyPresetId[],
  values: AssemblyPresetValues,
  delegates: string
) {
  const orderedPresets = ASSEMBLY_PRESETS
    .map((preset) => preset.id)
    .filter((presetId) => selectedPresets.includes(presetId));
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
          `قبل التعديل: رأس المال ${formatEGP(company.capital)} جنيه مصري موزع على ${formatEGP(company.total_shares)} حصة/سهم، قيمة كل منها ${formatEGP(company.share_value)} جنيه مصري.`,
          `مقدار الزيادة: ${formatEGP(increaseAmount)} جنيه مصري.`,
          `بعد التعديل: يصبح رأس المال ${formatEGP(Number.isFinite(newCapital) ? newCapital : 0)} جنيه مصري موزعاً على ${formatEGP(Number.isFinite(newShareCount) ? newShareCount : 0)} حصة/سهم، قيمة كل منها ${formatEGP(newShareValue)} جنيه مصري.`,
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
          `قبل التعديل: يملك السيد/ ${seller?.full_name || placeholder} عدد ${formatEGP(seller?.shares || 0)} حصة، ويملك المشتري ${formatEGP(buyer?.shares || 0)} حصة.`,
          `بعد التعديل: يتنازل السيد/ ${seller?.full_name || placeholder} إلى السيد/ ${values.buyerName.trim() || placeholder}، رقم الهوية ${values.buyerId.trim() || placeholder}، الجنسية ${values.buyerNationality.trim() || placeholder}، عن عدد ${formatEGP(Number.isFinite(transferCount) ? transferCount : 0)} حصة؛ ليصبح رصيد المتنازل ${formatEGP(sellerRemaining)} حصة ورصيد المشتري ${formatEGP(buyerAfter)} حصة.`,
        ].join("\n");
      }
    }
  });

  if (resolutions.length === 0) return "";
  resolutions.push(
    `ويُفوَّض السيد/ ${delegates.trim() || "مفوض مكتب المحاماة"} في إنهاء إجراءات التوثيق والتصديق والتأشير بهذه التعديلات في السجل التجاري أمام الجهات المختصة.`
  );
  return `قرارات الجمعية العامة غير العادية:\n${resolutions.join("\n\n")}`;
}
