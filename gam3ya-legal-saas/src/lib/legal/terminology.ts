import type { CompanyType } from "@/types/legal";

export interface LegalFormTerminology {
  documentTitle: string;
  charterTerm: string;
  equityUnitSingular: "حصة" | "سهم";
  equityUnitPlural: "حصص" | "أسهم";
  equityHolderSingular: string;
  equityHolderPlural: string;
  managementBody: string;
  managerSingular: string;
  managerPlural: string;
}

const LLC_TERMS: LegalFormTerminology = {
  documentTitle: "محضر اجتماع الجمعية العامة غير العادية",
  charterTerm: "عقد التأسيس",
  equityUnitSingular: "حصة",
  equityUnitPlural: "حصص",
  equityHolderSingular: "الشريك",
  equityHolderPlural: "الشركاء",
  managementBody: "المدير / المديرين",
  managerSingular: "المدير",
  managerPlural: "المديرين",
};

const OPC_TERMS: LegalFormTerminology = {
  documentTitle: "محضر قرارات مالك الشركة (شركة شخص واحد)",
  charterTerm: "النظام الأساسي",
  equityUnitSingular: "حصة",
  equityUnitPlural: "حصص",
  equityHolderSingular: "مالك الشركة",
  equityHolderPlural: "مالك الشركة",
  managementBody: "المدير / المديرين",
  managerSingular: "المدير",
  managerPlural: "المديرين",
};

const JSC_TERMS: LegalFormTerminology = {
  documentTitle: "محضر اجتماع الجمعية العامة غير العادية",
  charterTerm: "النظام الأساسي",
  equityUnitSingular: "سهم",
  equityUnitPlural: "أسهم",
  equityHolderSingular: "المساهم",
  equityHolderPlural: "المساهمين",
  managementBody: "مجلس الإدارة",
  managerSingular: "عضو مجلس الإدارة",
  managerPlural: "أعضاء مجلس الإدارة",
};

const PARTNERSHIP_TERMS: LegalFormTerminology = {
  documentTitle: "ملحق تعديل عقد شركة",
  charterTerm: "عقد الشركة",
  equityUnitSingular: "حصة",
  equityUnitPlural: "حصص",
  equityHolderSingular: "الشريك",
  equityHolderPlural: "الشركاء",
  managementBody: "المدير / المديرين",
  managerSingular: "المدير",
  managerPlural: "المديرين",
};

export const LEGAL_FORM_TERMINOLOGY: Record<CompanyType, LegalFormTerminology> = {
  llc: LLC_TERMS,
  opc: OPC_TERMS,
  jsc: JSC_TERMS,
  partnership_general: PARTNERSHIP_TERMS,
  partnership_limited: PARTNERSHIP_TERMS,
  sole_to_corp: LLC_TERMS,
  foreign_branch: {
    ...LLC_TERMS,
    documentTitle: "محضر قرارات فرع شركة أجنبية",
    charterTerm: "النظام الأساسي للشركة الأم",
    equityHolderSingular: "المساهم",
    equityHolderPlural: "المساهمين",
  },
};

export function getLegalFormTerminology(
  companyType: CompanyType,
  targetType?: "llc" | "jsc",
): LegalFormTerminology {
  if (companyType === "sole_to_corp" && targetType === "jsc") return JSC_TERMS;
  return LEGAL_FORM_TERMINOLOGY[companyType];
}
