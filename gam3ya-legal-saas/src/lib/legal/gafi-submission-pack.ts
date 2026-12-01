import type { CompanyType, PartnerRecord } from "@/types/legal";
import { isForeignNationality, sanitizeFileName } from "@/lib/utils";

export interface ForeignGafiIndividual {
  key: string;
  name: string;
  nationality: string;
  passportNumber: string;
  birthDate: string;
  companyRole: string;
  shares: number;
  percentage: number;
}

export interface GafiSupplementalFile {
  fileName: string;
  label: string;
}

function appointmentRoles(partner: PartnerRecord): string[] {
  const roles: string[] = [];
  if (partner.is_manager) roles.push("manager");
  if (partner.partner_role_type === "board_member") roles.push("board_member");
  if (partner.partner_role_type === "board_chairman") roles.push("board_chairman");
  if (partner.partner_role_type === "branch_manager") roles.push("branch_manager");
  return roles;
}

function personKey(partner: PartnerRecord): string {
  const idNumber = partner.id_number?.trim().toLowerCase();
  return idNumber ? `id:${idNumber}` : `name:${partner.full_name.trim().toLowerCase()}`;
}

export function getNewlyAppointedManagers(
  oldPartners: PartnerRecord[],
  activePartners: PartnerRecord[],
): PartnerRecord[] {
  const previousRoles = new Map<string, Set<string>>();
  for (const partner of oldPartners) {
    const roles = previousRoles.get(personKey(partner)) || new Set<string>();
    appointmentRoles(partner).forEach((role) => roles.add(role));
    previousRoles.set(personKey(partner), roles);
  }

  const seen = new Set<string>();
  return activePartners.filter((partner) => {
    if (partner.partner_type !== "natural") return false;
    const key = personKey(partner);
    if (seen.has(key)) return false;
    seen.add(key);
    const previous = previousRoles.get(key) || new Set<string>();
    return appointmentRoles(partner).some((role) => !previous.has(role));
  });
}

function managerOrBoardRole(partner: PartnerRecord, companyType: CompanyType): string {
  const roles: string[] = [];
  if (partner.partner_role_type === "board_chairman") roles.push("رئيس مجلس الإدارة");
  else if (partner.partner_role_type === "board_member") roles.push("عضو مجلس الإدارة");
  else if (partner.partner_role_type === "branch_manager") roles.push("مدير الفرع");
  else if (partner.is_manager) roles.push(companyType === "jsc" ? "عضو مجلس الإدارة" : "مدير");
  if (!roles.length) roles.push(companyType === "jsc" ? "مساهم" : "شريك");
  return roles.join(" و");
}

function isForeign(partner: PartnerRecord, nationality: string): boolean {
  return partner.is_foreign || isForeignNationality(nationality);
}

export function getForeignGafiIndividuals(
  oldPartners: PartnerRecord[],
  activePartners: PartnerRecord[],
  companyType: CompanyType,
): ForeignGafiIndividual[] {
  const oldTotalShares = oldPartners.reduce((sum, partner) => sum + partner.shares, 0);
  const activeTotalShares = activePartners.reduce((sum, partner) => sum + partner.shares, 0);
  const people = new Map<string, ForeignGafiIndividual & { active: boolean }>();

  const add = (
    partner: PartnerRecord,
    person: Omit<ForeignGafiIndividual, "shares" | "percentage">,
    isActive: boolean,
  ) => {
    const existing = people.get(person.key);
    if (existing?.active && !isActive) return;
    const shares = partner.shares;
    const totalShares = isActive ? activeTotalShares : oldTotalShares;
    people.set(person.key, {
      ...person,
      shares,
      percentage: totalShares > 0 ? Math.round((shares / totalShares) * 10000) / 100 : 0,
      active: isActive,
    });
  };

  const collect = (partners: PartnerRecord[], isActive: boolean) => {
    for (const partner of partners) {
      if (partner.partner_type === "natural" && isForeign(partner, partner.nationality)) {
        const key = personKey(partner);
        add(partner, {
          key,
          name: partner.full_name,
          nationality: partner.nationality,
          passportNumber: partner.id_number || "",
          birthDate: partner.birth_date || "",
          companyRole: managerOrBoardRole(partner, companyType),
        }, isActive);
      }

      const representativeNationality = partner.legal_representative_nationality || "";
      if (
        partner.partner_type === "legal" &&
        partner.legal_representative_name &&
        isForeignNationality(representativeNationality)
      ) {
        const representativeId = partner.legal_representative_id?.trim().toLowerCase();
        const key = representativeId
          ? `id:${representativeId}`
          : `name:${partner.legal_representative_name.trim().toLowerCase()}`;
        add(partner, {
          key,
          name: partner.legal_representative_name,
          nationality: representativeNationality,
          passportNumber: partner.legal_representative_id || "",
          birthDate: "",
          companyRole: `ممثل قانوني عن ${partner.full_name}`,
        }, isActive);
      }
    }
  };

  collect(oldPartners, false);
  collect(activePartners, true);
  return Array.from(people.values()).map(({ active: _active, ...person }) => person);
}

export function getGafiSupplementalFiles(
  oldPartners: PartnerRecord[],
  activePartners: PartnerRecord[],
  companyType: CompanyType,
): GafiSupplementalFile[] {
  const appointments = getNewlyAppointedManagers(oldPartners, activePartners);
  const filenames = new Set<string>();
  const files = appointments.map((person) => {
    const safeName = sanitizeFileName(person.full_name);
    let fileName = `04_اقرار_قبول_التعيين_${safeName}.docx`;
    let suffix = 2;
    while (filenames.has(fileName)) {
      fileName = `04_اقرار_قبول_التعيين_${safeName}_${suffix}.docx`;
      suffix += 1;
    }
    filenames.add(fileName);
    return { fileName, label: `إقرار قبول تعيين ${person.full_name}` };
  });

  files.push({ fileName: "05_اقرار_صحة_البيانات_والتفويض.docx", label: "إقرار صحة البيانات والتفويض" });
  if (getForeignGafiIndividuals(oldPartners, activePartners, companyType).length > 0) {
    files.push({ fileName: "06_بيانات_الاستعلام_الامني_للاجانب.docx", label: "بيانات الاستعلام الأمني للأجانب" });
  }
  files.push({ fileName: "07_قائمة_مستندات_الشباك_GAFI.docx", label: "قائمة مستندات الشباك GAFI" });
  return files;
}
