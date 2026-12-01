import { formatEGP, isForeignNationality } from "@/lib/utils";
import { tafqeetEGP, tafqeetShares } from "@/lib/legal/tafqeet";
import {
  formatNationalityAdjective,
  formatSigningAuthority,
  formatTitle,
  parseEgyptianNationalId,
} from "@/lib/legal/arabic-grammar";
import { getLegalFormTerminology } from "@/lib/legal/terminology";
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
  managerNationality: string;
  managerIdType: "national_id" | "passport";
  managerCount?: number;
  allManagersFemale?: boolean;
  signingAuthority: SigningAuthority;
  newCapital: string;
  newShareCount: string;
  transferSellerId: string;
  buyerName: string;
  buyerId: string;
  buyerNationality: string;
  buyerGender: "male" | "female";
  transferredShares: string;
}

type PresetCompany = Pick<
  CompanyRecord,
  "name_ar" | "address" | "purpose_text" | "capital" | "total_shares" | "share_value" | "article_mapping" | "company_type"
> & { partners: PartnerRecord[]; target_transformed_type?: "llc" | "jsc" };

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
  const terminology = getLegalFormTerminology(company.company_type, company.target_transformed_type);
  const ownershipUnit = terminology.equityUnitSingular;
  const resolutions = orderedPresets.map((presetId) => {
    switch (presetId) {
      case "headquarters":
        return [
          `أولاً: تعديل المادة (${company.article_mapping.address}) الخاصة بالمركز الرئيسي.`,
          `قبل التعديل: ${company.address || placeholder}.`,
          `بعد التعديل: يكون المركز الرئيسي للشركة في ${values.newAddress.trim() || placeholder}.`,
        ].join("\n");
      case "management": {
        const managerGender = values.managerIdType === "national_id" &&
          !isForeignNationality(values.managerNationality)
          ? parseEgyptianNationalId(values.managerNationalId)?.gender || values.managerGender
          : values.managerGender;
        const managerCount = values.managerCount || (values.signingAuthority === "joint" ? 2 : 1);
        const allManagersFemale = values.allManagersFemale ?? managerGender === "female";
        const authorityGender = allManagersFemale ? "female" : managerGender;
        const actionText = {
          appoint: "تعيين",
          remove: "عزل",
          powers: "تعديل صلاحيات",
        }[values.managementAction];
        const authorityText = formatSigningAuthority(
          values.signingAuthority,
          authorityGender,
          managerCount,
        );
        const managerTitle = `${formatTitle(managerGender)}/`;
        const managerPronoun = values.signingAuthority === "joint"
          ? managerCount === 2 ? "لهما" : allManagersFemale ? "لهن" : "لهم"
          : managerGender === "female" ? "لها" : "له";
        const removalText = managerGender === "female"
          ? " وإنهاء صفتها وصلاحياتها الإدارية"
          : " وإنهاء صفته وصلاحياته الإدارية";
        return [
          `تعديل المادتين (${company.article_mapping.management_appointment}) و(${company.article_mapping.management_powers}) بشأن ${terminology.managementBody} وحق التوقيع.`,
          `قبل التعديل: وفقاً للنص القائم بـ${terminology.charterTerm}.`,
          `بعد التعديل: ${actionText} ${managerTitle} ${values.managerName.trim() || placeholder}، رقم الهوية ${values.managerNationalId.trim() || placeholder}${values.managementAction === "remove" ? removalText : `، ويكون ${managerPronoun} حق التوقيع ${authorityText}`}.`,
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
          `تعديل المادة (${company.article_mapping.capital}) الخاصة برأس المال وفق ${terminology.charterTerm}.`,
          `قبل التعديل: رأس المال ${amount(company.capital)} موزع على ${shareCount(company.total_shares, ownershipUnit)}، قيمة كل ${ownershipUnit} ${amount(company.share_value)}.`,
          `مقدار الزيادة: ${amount(increaseAmount)}.`,
          `بعد التعديل: يصبح رأس المال ${amount(Number.isFinite(newCapital) ? newCapital : 0)} موزعاً على ${shareCount(Number.isFinite(newShareCount) ? newShareCount : 0, ownershipUnit)}، قيمة كل ${ownershipUnit} ${amount(newShareValue)}.`,
        ].join("\n");
      }
      case "share_transfer": {
        const seller = company.partners.find((partner) => partner.id === values.transferSellerId);
        const sellerGender = seller && seller.id_type !== "passport" && !isForeignNationality(seller.nationality)
          ? parseEgyptianNationalId(seller.id_number || "")?.gender || seller.gender
          : seller?.gender || "male";
        const parsedBuyerGender = !isForeignNationality(values.buyerNationality)
          ? parseEgyptianNationalId(values.buyerId)?.gender
          : undefined;
        const buyerGender = parsedBuyerGender || values.buyerGender;
        const buyer = company.partners.find((partner) => partner.id_number === values.buyerId.trim());
        const transferCount = Number(values.transferredShares);
        const sellerRemaining = seller
          ? seller.shares - (Number.isFinite(transferCount) ? transferCount : 0)
          : 0;
        const buyerAfter = (buyer?.shares || 0) + (Number.isFinite(transferCount) ? transferCount : 0);
        return [
          `إثبات التنازل عن ${terminology.equityUnitPlural} وتعديل هيكل ${terminology.equityHolderPlural}.`,
          `قبل التعديل: يملك ${formatTitle(sellerGender)}/ ${seller?.full_name || placeholder} عدد ${shareCount(seller?.shares || 0, ownershipUnit)}، ويملك المشتري ${shareCount(buyer?.shares || 0, ownershipUnit)}.`,
          `بعد التعديل: يتنازل ${formatTitle(sellerGender)}/ ${seller?.full_name || placeholder} إلى ${formatTitle(buyerGender)}/ ${values.buyerName.trim() || placeholder}، رقم الهوية ${values.buyerId.trim() || placeholder}، ${formatNationalityAdjective(values.buyerNationality || "مصري", buyerGender)}، عن عدد ${shareCount(Number.isFinite(transferCount) ? transferCount : 0, ownershipUnit)}؛ ليصبح رصيد المتنازل ${shareCount(sellerRemaining, ownershipUnit)} ورصيد المشتري ${shareCount(buyerAfter, ownershipUnit)}.`,
        ].join("\n");
      }
    }
  });

  const isSoleOwnerCompany = company.company_type === "opc";
  if (resolutions.length === 0) {
    if (isSoleOwnerCompany) return `${terminology.documentTitle}:`;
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
  const heading = `${terminology.documentTitle}:`;
  return `${heading}\n${resolutions.join("\n\n")}`;
}
