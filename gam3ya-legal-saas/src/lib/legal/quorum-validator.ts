import { diffDays, isForeignNationality } from "@/lib/utils";
import type { AssemblyInput, CompanyRecord, PartnerRecord, ValidationIssue } from "@/types/legal";

export function normalizeArabicDigits(value: string): string {
  return value
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)));
}

export function isValidEgyptianNationalId(value: string): boolean {
  const id = normalizeArabicDigits(value.trim());
  if (!/^[23]\d{13}$/.test(id)) return false;

  const century = id[0] === "2" ? 1900 : 2000;
  const year = century + Number(id.slice(1, 3));
  const month = Number(id.slice(3, 5));
  const day = Number(id.slice(5, 7));
  const date = new Date(Date.UTC(year, month - 1, day));

  return date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;
}

export function getRequiredInvitationNoticeDays(
  company: Pick<CompanyRecord, "company_type" | "invitation_notice_days">,
): number {
  const configuredDays = company.invitation_notice_days || 15;
  return company.company_type === "jsc" ? Math.max(21, configuredDays) : configuredDays;
}

function issue(
  code: string,
  level: ValidationIssue["level"],
  title: string,
  message: string,
  legal_reference?: string,
): ValidationIssue {
  return { code, level, title, message, legal_reference };
}

function hasFullCapitalAttendance(input: AssemblyInput, attendingPartners: PartnerRecord[]): boolean {
  const totalShares = input.old_partners.reduce((sum, partner) => sum + partner.shares, 0);
  const presentShares = attendingPartners.reduce((sum, partner) => sum + partner.shares, 0);
  return totalShares > 0 && presentShares >= totalShares;
}

export function validateAssemblyQuorum(
  input: AssemblyInput,
  approvingPartners?: PartnerRecord[],
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const { company, amendments, old_partners, new_partners, voting_summary } = input;
  const attendees = input.attending_partners ?? (
    voting_summary.attending_shares_percentage >= 100 ? old_partners : []
  );
  const activePartners = amendments.modify_shares || amendments.modify_management || amendments.capital_increase
    ? new_partners
    : old_partners;
  const ownersWithShares = old_partners.filter((partner) => partner.shares > 0);
  const attendingOwners = attendees.filter((partner) => partner.shares > 0);
  const totalPartnerCount = ownersWithShares.length;
  const attendingSharePercentage = voting_summary.attending_shares_percentage;
  const approvalSharePercentage = voting_summary.approval_shares_percentage;
  const isMeetingCompany = company.company_type === "llc" || company.company_type === "jsc";
  const fullCapitalPresent = hasFullCapitalAttendance(input, attendees);

  if (isMeetingCompany && !fullCapitalPresent) {
    const requiredNoticeDays = getRequiredInvitationNoticeDays(company);
    if (input.invitation_date) {
      const actualNoticeDays = diffDays(input.invitation_date, input.assembly_date);
      if (actualNoticeDays < requiredNoticeDays) {
        issues.push(issue(
          "INVITATION_NOTICE_WARNING",
          "warning",
          "مهلة الدعوة قد لا تكون مستوفاة",
          `الفاصل بين الدعوة والانعقاد ${actualNoticeDays} يوماً، والمطلوب ${requiredNoticeDays} يوماً على الأقل. راجع عقد الشركة وأي مدة أطول واجبة التطبيق.`,
          company.company_type === "jsc"
            ? "قانون 159 لسنة 1981 والنظام الأساسي للشركة"
            : "قانون 159 لسنة 1981 وعقد الشركة",
        ));
      }
    }
  }

  if (company.company_type === "llc") {
    const approvalOwners = approvingPartners
      ? approvingPartners.filter((partner) => partner.shares > 0)
      : approvalSharePercentage >= 100
        ? attendingOwners
        : undefined;
    const attendanceCountMet = attendingOwners.length > totalPartnerCount / 2;
    const attendanceCapitalMet = attendingSharePercentage >= 75;
    if (!attendanceCountMet || !attendanceCapitalMet) {
      issues.push(issue(
        "LLC_ATTENDANCE_THRESHOLD_WARNING",
        "warning",
        "نصاب الشركاء لتعديل عقد الشركة قد لا يكون مستوفى",
        `حضور ${attendingOwners.length} من ${totalPartnerCount} شريكاً يمثلون ${attendingSharePercentage}% من رأس المال؛ يلزم تحقق الأغلبية العددية للشركاء وأن يمثل الحاضرون 75% على الأقل من رأس المال. راجع عقد الشركة إذا اشترط نسبة أعلى.`,
        "قانون الشركات رقم 159 لسنة 1981 وتعديلاته وعقد الشركة",
      ));
    }

    const approvalCountKnown = approvalOwners !== undefined;
    const approvalCountMet = approvalCountKnown && approvalOwners.length > totalPartnerCount / 2;
    const approvalCapitalMet = approvalSharePercentage >= 75;
    if ((amendments.change_nationality || amendments.increase_obligations) && approvalSharePercentage < 100) {
      issues.push(issue(
        "UNANIMITY_REQUIRED",
        "error",
        "يتطلب هذا القرار موافقة جميع الشركاء",
        `الموافقة ${approvalSharePercentage}%، والمطلوب 100% من رأس المال.`,
        "قانون الشركات رقم 159 لسنة 1981 وعقد الشركة",
      ));
    }
    if (!approvalCountMet || !approvalCapitalMet) {
      issues.push(issue(
        "LLC_APPROVAL_THRESHOLD_WARNING",
        "warning",
        "موافقة الشركاء على تعديل عقد الشركة قد لا تحقق الأغلبية المطلوبة",
        `الموافقة المسجلة ${approvalSharePercentage}% من رأس المال${approvalCountKnown
          ? ` وعدد الموافقين ${approvalOwners.length} من ${totalPartnerCount}`
          : "، ولم يتم تحديد الشركاء الموافقين عددياً"}؛ يلزم تحقق الأغلبية العددية للشركاء و75% على الأقل من رأس المال. تطبق أي نسبة أعلى يقررها عقد الشركة.`,
        "قانون الشركات رقم 159 لسنة 1981 وتعديلاته وعقد الشركة",
      ));
    }
  }

  if (company.company_type === "jsc") {
    const requiredAttendance = input.meeting_number === 1 ? 50 : 25;
    if (attendingSharePercentage < requiredAttendance) {
      issues.push(issue(
        "QUORUM_NOT_MET",
        "error",
        "النصاب القانوني للجمعية غير مكتمل",
        `الحضور ${attendingSharePercentage}%، بينما الحد المطلوب للاجتماع ${input.meeting_number === 1 ? "الأول 50%" : "الثاني 25%"} من الأسهم.`,
        "قانون الشركات رقم 159 لسنة 1981 وتعديلاته",
      ));
    }

    if (amendments.change_nationality || amendments.increase_obligations) {
      if (approvalSharePercentage < 100) {
        issues.push(issue(
          "UNANIMITY_REQUIRED",
          "error",
          "يتطلب القرار موافقة جميع المساهمين",
          `الموافقة ${approvalSharePercentage}%، والمطلوب 100%.`,
          "قانون الشركات رقم 159 لسنة 1981 وتعديلاته",
        ));
      }
    } else {
      const requiresThreeQuarters = Boolean(
        amendments.capital_increase ||
        amendments.capital_modification ||
        amendments.modify_purpose ||
        amendments.dissolution_or_merger ||
        amendments.legal_form_transformation
      );
      const requiredApproval = requiresThreeQuarters ? 75 : 66.67;
      if (approvalSharePercentage < requiredApproval) {
        issues.push(issue(
          requiresThreeQuarters ? "SUPERMAJORITY_75_REQUIRED" : "MAJORITY_TWO_THIRDS_REQUIRED",
          "error",
          requiresThreeQuarters ? "الموافقة أقل من ثلاثة أرباع الأسهم" : "الموافقة أقل من ثلثي الأسهم",
          `الموافقة ${approvalSharePercentage}%، والحد المطلوب ${requiredApproval === 75 ? "75%" : "66.67% (الثلثان)"} من الأسهم.`,
          "قانون الشركات رقم 159 لسنة 1981 وتعديلاته",
        ));
      }
    }
  }

  const egyptianNationalIds = activePartners.flatMap((partner) => {
    const checks: Array<{ name: string; id?: string }> = [];
    if (partner.partner_type === "natural" &&
      !isForeignNationality(partner.nationality) &&
      partner.id_type !== "passport"
    ) {
      checks.push({ name: partner.full_name, id: partner.id_number });
    }
    if (partner.partner_type === "legal" &&
      partner.legal_representative_name &&
      !isForeignNationality(partner.legal_representative_nationality)
    ) {
      checks.push({
        name: partner.legal_representative_name,
        id: partner.legal_representative_id,
      });
    }
    return checks;
  });
  for (const person of egyptianNationalIds) {
    if (!person.id?.trim()) {
      issues.push(issue(
        "EGYPTIAN_NATIONAL_ID_MISSING",
        "warning",
        "الرقم القومي المصري غير مدخل",
        `أدخل الرقم القومي المكون من 14 رقماً للشريك/المدير ${person.name || "غير المحدد"}.`,
      ));
    } else if (!isValidEgyptianNationalId(person.id)) {
      issues.push(issue(
        "EGYPTIAN_NATIONAL_ID_INVALID",
        "error",
        "الرقم القومي المصري غير صالح",
        `تحقق من أن رقم هوية ${person.name || "الشريك/المدير"} مكون من 14 رقماً وأن تاريخ الميلاد والقرن صحيحان.`,
      ));
    }
  }

  if (activePartners.some((partner) =>
    isForeignNationality(partner.nationality) ||
    (partner.partner_type === "legal" && isForeignNationality(partner.legal_representative_nationality))
  )) {
    issues.push(issue(
      "FOREIGN_PARTNER_SECURITY_CLEARANCE",
      "warning",
      "تنبيه الشركاء أو المديرين غير المصريين",
      "تنبيه: يلزم استيفاء نموذج الاستعلام الأمني للشركاء/المديرين غير المصريين.",
      "إجراءات الهيئة العامة للاستثمار (GAFI)",
    ));
  }

  return issues;
}
