import type { AssemblyInput, ValidationIssue, ValidationReport } from "@/types/legal";
import { formatDateDMY, getArabicDayName, isForeignNationality } from "@/lib/utils";
import {
  DEFAULT_EGYPT_HOLIDAYS_2026_2027,
  INDUSTRIAL_CHAMBERS_19,
  PRIOR_APPROVAL_ACTIVITIES,
  PROHIBITED_LLC_OPC_ACTIVITIES,
  type IndustrialChamberRule,
} from "./constants";
import { computeShareTransfers } from "./transfers";
import { validateAssemblyQuorum } from "./quorum-validator";

export interface ValidatorContext {
  holidays?: Array<{ date: string; name_ar: string }>;
  chambers?: IndustrialChamberRule[];
  approvingPartners?: AssemblyInput["old_partners"];
}

function isWeekendInEgypt(isoDate: string): { isWeekend: boolean; dayName: string } {
  const d = new Date(`${isoDate.split("T")[0]}T12:00:00Z`);
  const day = d.getUTCDay();
  return { isWeekend: day === 5 || day === 6, dayName: getArabicDayName(isoDate) };
}

/**
 * المحرك القانوني الشامل للتحقق من تأسيس وتعديل كافة أشكال الشركات في مصر:
 * ش.ذ.م.م | شركة الشخص الواحد | شركة المساهمة (مغلقة واكتتاب عام) | التضامن | التوصية البسيطة |
 * تحول المنشأة الفردية إلى شركة أموال (تعديلات نوفمبر 2026) | فرع شركة أجنبية ومكتب التمثيل.
 */
export function validateAssemblyCompliance(
  input: AssemblyInput,
  ctx: ValidatorContext = {}
): ValidationReport {
  const issues: ValidationIssue[] = [];
  const holidays = ctx.holidays ?? DEFAULT_EGYPT_HOLIDAYS_2026_2027;
  const chambers = ctx.chambers ?? INDUSTRIAL_CHAMBERS_19;
  const holidayMap = new Map(holidays.map((h) => [h.date, h.name_ar]));

  const { company, amendments, old_partners, new_partners, voting_summary } = input;
  const activePartners = amendments.modify_shares || amendments.modify_management || amendments.capital_increase
    ? new_partners
    : old_partners;
  const partnersWithShares = activePartners.filter((p) => p.shares > 0);
  const ctype = company.company_type;

  if (amendments.capital_increase) {
    const { new_capital, new_share_count, new_share_value } = amendments.capital_increase;
    if (new_capital <= company.capital || new_share_count <= company.total_shares) {
      issues.push({
        code: "INVALID_CAPITAL_INCREASE",
        level: "error",
        title: "بيانات زيادة رأس المال غير صحيحة",
        message: "يجب أن يتجاوز رأس المال وعدد الحصص/الأسهم الجديدان القيم الحالية للشركة.",
      });
    }
    if (Math.abs(new_capital - new_share_count * new_share_value) > 0.01) {
      issues.push({
        code: "CAPITAL_SHARE_VALUE_MISMATCH",
        level: "error",
        title: "عدم تطابق قيمة رأس المال مع عدد الحصص/الأسهم",
        message: "يجب أن يساوي رأس المال الجديد حاصل ضرب عدد الحصص/الأسهم في القيمة الاسمية للحصة/السهم.",
      });
    }
    const newPartnersShareCount = new_partners.reduce((sum, partner) => sum + partner.shares, 0);
    if (newPartnersShareCount !== new_share_count) {
      issues.push({
        code: "CAP_TABLE_SHARE_COUNT_MISMATCH",
        level: "error",
        title: "توزيع رأس المال الجديد غير مكتمل",
        message: `مجموع الحصص/الأسهم الموزعة (${newPartnersShareCount}) لا يساوي الإجمالي الجديد (${new_share_count}).`,
      });
    }
  }

  // 1. فحص التواريخ والعطلات المصرية (مشترك)
  if (!input.assembly_date) {
    issues.push({
      code: "MISSING_ASSEMBLY_DATE",
      level: "error",
      title: "تاريخ القرار / الجمعية غير محدد",
      message: "يجب إدخال تاريخ صحيح لانعقاد الجمعية أو تحرير القرار.",
    });
  } else {
    const wk = isWeekendInEgypt(input.assembly_date);
    if (wk.isWeekend) {
      issues.push({
        code: "ASSEMBLY_DATE_WEEKEND",
        level: "error",
        title: `تاريخ الجمعية/القرار يوافق عطلة أسبوعية (${wk.dayName})`,
        message: `التاريخ ${formatDateDMY(input.assembly_date)} يوافق يوم ${wk.dayName}، ولا يجوز انعقاد الجمعية في عطلة أسبوعية.`,
      });
    }
    const holidayName = holidayMap.get(input.assembly_date);
    if (holidayName) {
      issues.push({
        code: "ASSEMBLY_DATE_HOLIDAY",
        level: "error",
        title: `التاريخ يوافق عطلة رسمية (${holidayName})`,
        message: `التاريخ ${formatDateDMY(input.assembly_date)} يوافق إجازة "${holidayName}" الرسمية في مصر.`,
      });
    }
  }

  // 2. فحص مهلة الدعوات للجمعيات غير العادية في ش.ذ.م.م وشركات المساهمة
  if (ctype === "llc" || ctype === "jsc") {
    const totalAttendanceShares = old_partners.reduce((sum, partner) => sum + partner.shares, 0);
    const actualAttendees = input.attending_partners ?? (
      voting_summary.attending_shares_percentage >= 100 ? old_partners : []
    );
    const actualPresentShares = actualAttendees.reduce((sum, partner) => sum + partner.shares, 0);
    const fullCapitalAttendance = totalAttendanceShares > 0 && actualPresentShares >= totalAttendanceShares;
    if (input.is_100_percent_waiver) {
      if (!fullCapitalAttendance || voting_summary.attending_shares_percentage < 100) {
        issues.push({
          code: "INVALID_WAIVER_NOT_100",
          level: "error",
          title: "لا يصح التنازل عن مهلة الدعوة بدون حضور 100%",
          message: "تم تفعيل التنازل عن مهلة الدعوة، لكن نسبة الحضور المسجلة أقل من 100% من رأس المال.",
          legal_reference: "قانون 159 لسنة 1981 ولائحته التنفيذية",
        });
      }
    } else if (fullCapitalAttendance) {
      // Full-capital attendance waives the notice requirement automatically.
    } else if (!input.invitation_date) {
      issues.push({
        code: "MISSING_INVITATION_DATE",
        level: "error",
        title: "تاريخ توجيه الدعوات مفقود",
        message: "يجب تحديد تاريخ إرسال الدعوات أو تفعيل خيار الحضور 100% والتنازل عن المهلة.",
      });
    } else {
      const invWk = isWeekendInEgypt(input.invitation_date);
      if (invWk.isWeekend) {
        issues.push({
          code: "INVITATION_DATE_WEEKEND",
          level: "error",
          title: `تاريخ استلام الدعوات يوافق عطلة أسبوعية (${invWk.dayName})`,
          message: `تاريخ الدعوة (${formatDateDMY(input.invitation_date)}) يوافق يوم ${invWk.dayName}.`,
        });
      }
      const invHoliday = holidayMap.get(input.invitation_date);
      if (invHoliday) {
        issues.push({
          code: "INVITATION_DATE_HOLIDAY",
          level: "error",
          title: `تاريخ الدعوات يوافق عطلة رسمية (${invHoliday})`,
          message: `تاريخ الدعوة (${formatDateDMY(input.invitation_date)}) يوافق "${invHoliday}".`,
        });
      }
      if (input.assembly_type === "ordinary" && input.assembly_date) {
        const diffMs =
          new Date(`${input.assembly_date.split("T")[0]}T12:00:00Z`).getTime() -
          new Date(`${input.invitation_date.split("T")[0]}T12:00:00Z`).getTime();
        const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));
        if (diffDays < 21) {
          issues.push({
            code: "ORDINARY_NOTICE_PERIOD_UNDER_21",
            level: "error",
            title: "مهلة دعوة الجمعية العامة العادية أقل من 21 يوماً",
            message: `الفرق بين تاريخ الدعوة وتاريخ الجمعية العادية هو ${diffDays} يوماً؛ يشترط القانون إرسال الدعوات قبل الاجتماع بـ 21 يوماً على الأقل (أو حضور 100% وتنازل الحاضرين).`,
            legal_reference: "المادة 203 من اللائحة التنفيذية للقانون 159 لسنة 1981",
          });
        }
      }
    }
  }

  // 3. قواعد الأشكال القانونية الـ 7 (القانون 159/1981 + 72/2017 + 17/1999 + تعديلات نوفمبر 2026)
  if (ctype === "llc") {
    if (partnersWithShares.length < 2) {
      issues.push({
        code: "LLC_MIN_PARTNERS_VIOLATION",
        level: "error",
        title: "الحد الأدنى لعدد الشركاء في ش.ذ.م.م هو شريكان",
        message: `عدد الشركاء (${partnersWithShares.length}). لا يجوز استمرار ش.ذ.م.م بأقل من شريكين؛ يجب إدخال شريك ثانٍ أو التحول لشركة شخص واحد.`,
        legal_reference: "المادة 116 من القانون 159 لسنة 1981",
      });
    } else if (partnersWithShares.length > 50) {
      issues.push({
        code: "LLC_MAX_PARTNERS_VIOLATION",
        level: "error",
        title: "تجاوز الحد الأقصى للشركاء (50 شريكاً)",
        message: `عدد الشركاء (${partnersWithShares.length}) يتجاوز الحد الأقصى القانوني للشركة ذات المسئولية المحدودة (50 شريكاً).`,
        legal_reference: "المادة 116 من القانون 159 لسنة 1981",
      });
    }
    if (partnersWithShares.length > 10) {
      issues.push({
        code: "LLC_SUPERVISORY_BOARD_REQUIRED",
        level: "warning",
        title: "إلزامية تشكيل مجلس رقابة (أكثر من 10 شركاء)",
        message: `عدد الشركاء (${partnersWithShares.length}) يزيد على 10 شركاء؛ يوجب القانون تعيين مجلس رقابة من 3 شركاء على الأقل.`,
        legal_reference: "المادة 123 من القانون 159 لسنة 1981",
      });
    }
  } else if (ctype === "opc") {
    if (partnersWithShares.length > 1) {
      issues.push({
        code: "OPC_PARTIAL_TRANSFER_MUST_TRANSFORM",
        level: "error",
        title: "تعدد الملاك في شركة الشخص الواحد يستوجب التحول خلال 90 يوماً",
        message: "عند التصرف في جزء من رأس مال شركة الشخص الواحد لآخر، يجب توفيق الأوضاع والتحول إلى ش.ذ.م.م أو ش.م.م خلال 90 يوماً.",
        legal_reference: "المادة 129 مكرراً (6) من القانون 159 لسنة 1981",
      });
    } else if (partnersWithShares.length === 0) {
      issues.push({ code: "OPC_MISSING_OWNER", level: "error", title: "بيانات مالك شركة الشخص الواحد مفقودة", message: "يجب تحديد مالك واحد يمتلك 100% من رأس المال." });
    }
    if (company.capital < 1000) {
      issues.push({
        code: "OPC_MIN_CAPITAL_VIOLATION",
        level: "error",
        title: "رأس المال أقل من الحد الأدنى لشركة الشخص الواحد (1,000 ج.م)",
        message: `رأس المال المسجل (${company.capital} ج.م) يقل عن الحد الأدنى القانوني البالغ 1,000 جنيه مصري مدفوعة بالكامل عند التأسيس.`,
        legal_reference: "المادة 287 مكرر (2) المعدلة بقرار رئيس مجلس الوزراء رقم 2928 لسنة 2022",
      });
    }
    if (amendments.modify_shares) {
      issues.push({
        code: "OPC_90_DAY_REGISTRY_DEADLINE",
        level: "warning",
        title: "مهلة 90 يوماً للتأشير بنقل ملكية شركة الشخص الواحد",
        message: "يجب التأشير بنقل كامل الملكية في السجل التجاري خلال 90 يوماً من تاريخ التصرف.",
        legal_reference: "المادة 129 مكرراً (6) من القانون 159 لسنة 1981",
      });
    }
  } else if (ctype === "jsc") {
    // شركة المساهمة المصرية (المواد 2 إلى 102 + تعديلات نوفمبر 2026)
    if (partnersWithShares.length < 3) {
      issues.push({
        code: "JSC_MIN_FOUNDERS_VIOLATION",
        level: "error",
        title: "الحد الأدنى للمؤسسين/المساهمين في شركة المساهمة هو 3",
        message: `عدد المساهمين الحالي (${partnersWithShares.length}) أقل من الحد الأدنى القانوني (3 مؤسسين على الأقل).`,
        legal_reference: "المادة 8 من القانون 159 لسنة 1981",
      });
    }
    const minJscCapital = company.is_holding_company
      ? 20_000_000
      : company.is_public_subscription
      ? 500_000
      : 250_000;
    if (company.capital < minJscCapital) {
      issues.push({
        code: "JSC_MIN_CAPITAL_VIOLATION",
        level: "error",
        title: `رأس المال المصدر أقل من الحد الأدنى القانوني (${minJscCapital.toLocaleString("ar-EG")} ج.م)`,
        message: `الحد الأدنى لرأس مال شركة المساهمة هو 250,000 ج.م للمغلقة و 500,000 ج.م للاكتتاب العام و 20 مليون للشركات القابضة.`,
        legal_reference: "القانون 159 لسنة 1981 وقانون 95 لسنة 1992",
      });
    }
    if (company.authorized_capital && company.authorized_capital > company.capital * 10) {
      issues.push({
        code: "JSC_AUTHORIZED_CAPITAL_EXCEEDED",
        level: "error",
        title: "رأس المال المرخص به يتجاوز 10 أمثال رأس المال المصدر",
        message: "لا يجوز أن يجاوز رأس المال المرخص به عشرة أمثال رأس المال المصدر.",
        legal_reference: "المادة 31 من القانون 159 لسنة 1981",
      });
    }
    const shareVal = company.total_shares > 0 ? company.capital / company.total_shares : 0;
    if (shareVal < 0.1 || shareVal > 1000) {
      issues.push({
        code: "JSC_SHARE_VALUE_OUT_OF_RANGE",
        level: "error",
        title: "القيمة الاسمية للسهم خارج النطاق القانوني",
        message: `القيمة الاسمية للسهم (${shareVal.toFixed(2)} ج.م) يجب ألا تقل عن 10 قروش (0.10 ج.م) ولا تزيد على 1,000 جنيه مصري.`,
        legal_reference: "المادة 32 المعدلة بالقانون 4 لسنة 2018",
      });
    }
    const boardMembers = activePartners.filter((p) => p.is_manager || p.partner_role_type === "board_member" || p.partner_role_type === "board_chairman");
    if (boardMembers.length < 3) {
      issues.push({
        code: "JSC_BOARD_MIN_3",
        level: "error",
        title: "مجلس إدارة شركة المساهمة يجب ألا يقل عن 3 أعضاء",
        message: `عدد أعضاء مجلس الإدارة المحددين (${boardMembers.length}). يشترط القانون ألا يقل المجلس عن 3 أعضاء منتخبين.`,
        legal_reference: "المادة 77 من القانون 159 لسنة 1981",
      });
    }
    if (amendments.has_in_kind_shares) {
      issues.push({
        code: "JSC_IN_KIND_VALUATION_NOV_2026",
        level: "info",
        title: "تقييم الحصص العينية (تعديلات لائحة نوفمبر 2026)",
        message: "بموجب تعديلات نوفمبر 2026، يُعتد بتقارير خبراء التقييم المقيدين بسجلات الهيئة العامة للرقابة المالية أو البنك المركزي المصري مع احتفاظ الهيئة بحق الفحص.",
        legal_reference: "المادة 25 وتعديلات اللائحة التنفيذية نوفمبر 2026",
      });
    }
  } else if (ctype === "partnership_general") {
    // شركة التضامن (قانون التجارة 17 لسنة 1999 المواد 19-34)
    if (partnersWithShares.length < 2) {
      issues.push({
        code: "PARTNERSHIP_MIN_2",
        level: "error",
        title: "شركة التضامن تتطلب شريكين متضامنين على الأقل",
        message: "يجب أن تضم شركة التضامن شريكين على الأقل يسألان بالتضامن في جميع أموالهما عن التزامات الشركة.",
        legal_reference: "المادة 19 من قانون التجارة رقم 17 لسنة 1999",
      });
    }
    if (amendments.modify_shares && voting_summary.approval_shares_percentage < 100) {
      issues.push({
        code: "PARTNERSHIP_UNANIMITY_ASSIGNMENT",
        level: "error",
        title: "التنازل عن الحصة في شركة التضامن يتطلب موافقة جميع الشركاء",
        message: "لا يجوز للشريك في شركة التضامن التنازل عن حصته للغير إلا بموافقة جميع الشركاء (100%) ما لم ينص العقد على خلاف ذلك.",
        legal_reference: "المادة 23 من قانون التجارة رقم 17 لسنة 1999",
      });
    }
  } else if (ctype === "partnership_limited") {
    // شركة التوصية البسيطة (المواد 35-47 من قانون التجارة)
    const generalPartners = activePartners.filter((p) => p.partner_role_type === "general_partner" || p.is_manager);
    const limitedPartners = activePartners.filter((p) => p.partner_role_type === "limited_partner");
    if (generalPartners.length < 1 || limitedPartners.length < 1) {
      issues.push({
        code: "LIMITED_PARTNERSHIP_ROLES",
        level: "error",
        title: "شركة التوصية البسيطة تتطلب شريكاً متضامناً وشريكاً موصياً على الأقل",
        message: "يجب تحديد صفة كل شريك (متضامن / موصي) بوجود شريك واحد على الأقل من كل فئة.",
        legal_reference: "المادة 35 من قانون التجارة رقم 17 لسنة 1999",
      });
    }
    const limitedManaging = limitedPartners.some((p) => p.is_manager);
    if (limitedManaging) {
      issues.push({
        code: "LIMITED_PARTNER_MANAGEMENT_BAN",
        level: "error",
        title: "حظر تدخل الشريك الموصي في الإدارة (المادة 41)",
        message: "يحظر على الشريك الموصي تولي الإدارة أو التدخل فيها ولو بتوكيل، وإلا أصبح مسؤولاً بالتضامن في جميع أمواله. قم بإزالة صفة المدير عن الشريك الموصي.",
        legal_reference: "المادة 41 من قانون التجارة رقم 17 لسنة 1999",
      });
    }
  } else if (ctype === "sole_to_corp") {
    // تحول منشأة فردية لشركة أموال (حزمة تعديلات اللائحة التنفيذية نوفمبر 2026)
    const targetType = company.target_transformed_type || "llc";
    if (targetType === "llc" && partnersWithShares.length < 2) {
      issues.push({
        code: "TRANSFORM_LLC_MIN_2",
        level: "error",
        title: "التحول إلى ش.ذ.م.م يتطلب وجود شريكين على الأقل",
        message: "لتحويل المنشأة الفردية إلى ش.ذ.م.م، يجب إدخال شريك ثانٍ على الأقل في الشركة الناتجة عن التحول.",
        legal_reference: "تعديلات اللائحة التنفيذية للقانون 159/1981 (نوفمبر 2026)",
      });
    }
    if (targetType === "jsc" && (partnersWithShares.length < 3 || company.capital < 250_000)) {
      issues.push({
        code: "TRANSFORM_JSC_REQ",
        level: "error",
        title: "شروط التحول إلى شركة مساهمة غير مستوفاة",
        message: "التحول إلى شركة مساهمة يتطلب 3 مساهمين على الأقل ورأس مال لا يقل عن 250,000 جنيه مصري وتقييم صافي الأصول.",
        legal_reference: "المادة 136 وتعديلات نوفمبر 2026",
      });
    }
    issues.push({
      code: "SOLE_TO_CORP_CONTINUITY_2026",
      level: "info",
      title: "الاحتفاظ برقم السجل التجاري واستمرارية العقود والتراخيص (نوفمبر 2026)",
      message: "بموجب تعديلات نوفمبر 2026، تحتفظ الشركة الناتجة عن التحول برقم السجل التجاري ذاته وسجلها الضريبي وتراخيصها دون الحاجة للتصفية؛ مع إرفاق تقرير تقييم صافي الأصول.",
      legal_reference: "حزمة تعديلات اللائحة التنفيذية المعلنة في 25 نوفمبر 2026",
    });
  } else if (ctype === "foreign_branch") {
    // فرع شركة أجنبية / مكتب تمثيل (المواد 165-177 من القانون 159/1981)
    if (!company.is_rep_office && company.capital < 5000) {
      issues.push({
        code: "BRANCH_MIN_CAPITAL",
        level: "error",
        title: "الحد الأدنى لرأس مال فرع الشركة الأجنبية 5,000 جنيه",
        message: "يشترط ألا يقل رأس المال المخصص لفرع الشركة الأجنبية عن 5,000 جنيه مصري أو ما يعادلها بالعملة الأجنبية، ووجود عقد مشروع في مصر.",
        legal_reference: "المواد 165-173 من القانون 159 لسنة 1981",
      });
    }
    if (company.is_rep_office) {
      issues.push({
        code: "REP_OFFICE_NON_COMMERCIAL",
        level: "info",
        title: "ضوابط مكتب التمثيل العلمي/الفني (المواد 174-177)",
        message: "يقتصر دور مكتب التمثيل على دراسة السوق فقط ويُحظر عليه إبرام عقود تجارية أو تحقيق أرباح، وتُجدد الموافقة سنوياً بتقرير نشاط.",
        legal_reference: "المواد 174-177 من القانون 159 لسنة 1981",
      });
    }
  }

  // 4. فحص توازن الحصص (للشركات ذات الحصص/الأسهم)
  if (ctype !== "foreign_branch") {
    const oldSum = old_partners.reduce((s, p) => s + p.shares, 0);
    if (oldSum !== company.total_shares) {
      issues.push({
        code: "OLD_SHARES_MISMATCH",
        level: "error",
        title: "عدم تطابق مجموع الحصص/الأسهم الحالية",
        message: `مجموع حصص الشركاء الحاليين (${oldSum}) لا يساوي إجمالي حصص الشركة (${company.total_shares}).`,
      });
    }
    if (amendments.modify_shares) {
      const newSum = new_partners.reduce((s, p) => s + p.shares, 0);
      if (newSum !== company.total_shares) {
        issues.push({
          code: "NEW_SHARES_MISMATCH",
          level: "error",
          title: "عدم تطابق مجموع الحصص/الأسهم بعد التعديل",
          message: `مجموع حصص الشركاء الجدد (${newSum}) لا يساوي إجمالي حصص الشركة (${company.total_shares}).`,
        });
      }
    }
  }

  issues.push(...validateAssemblyQuorum(input, ctx.approvingPartners));

  // 6. فحص وجود مدير / ممثل إداري واحد على الأقل
  const effectiveManagers = activePartners.filter((p) => p.is_manager || p.partner_role_type === "branch_manager" || p.partner_role_type === "board_chairman");
  if (effectiveManagers.length === 0) {
    issues.push({
      code: "NO_MANAGER_ASSIGNED",
      level: "error",
      title: "لا يوجد مدير أو مسؤول إداري معين",
      message: "يجب تعيين مدير / رئيس مجلس إدارة / مدير فرع واحد على الأقل لتمثيل الكيان قانوناً.",
    });
  }

  // 7. فحص حق الاسترداد في ش.ذ.م.م (المادتان 118 و 119)
  const transfers = amendments.modify_shares
    ? (input.custom_transfers ?? computeShareTransfers(old_partners, new_partners, company.share_value))
    : [];
  if (ctype === "llc" && transfers.some((t) => t.is_to_third_party) && voting_summary.attending_shares_percentage < 100) {
    issues.push({
      code: "PREEMPTION_RIGHT_WARNING",
      level: "warning",
      title: "تنبيه حق الاسترداد (المادتان 118 و 119) لبيع حصص للغير",
      message: "يوجد بيع حصص لشركاء جدد دون حضور 100%؛ يلزم إثبات إخطار الشركاء ومضي مهلة شهر أو تقديم تنازل كتابي عن حق الاسترداد.",
      legal_reference: "المادتان 118 و 119 من القانون 159 لسنة 1981",
    });
  }

  // 8. فحص الأنشطة المحظورة (ش.ذ.م.م وش.ش.و) + الموافقات المسبقة + الغرف الصناعية الـ 19 + سيناء
  const effectivePurpose = amendments.modify_purpose && amendments.new_purpose_text ? amendments.new_purpose_text : company.purpose_text;
  if (ctype === "llc" || ctype === "opc") {
    for (const prohibited of PROHIBITED_LLC_OPC_ACTIVITIES) {
      if (effectivePurpose.includes(prohibited.keyword)) {
        issues.push({
          code: "PROHIBITED_ACTIVITY",
          level: "error",
          title: `نشاط محظور قانوناً على هذا الشكل القانوني: ${prohibited.label}`,
          message: `يحظر على ش.ذ.م.م وش.ش.و مزاولة نشاط "${prohibited.label}". يجب حذفه أو التأسيس كشركة مساهمة.`,
          legal_reference: "المادة 117 من القانون 159 لسنة 1981",
        });
      }
    }
  }

  for (const prior of PRIOR_APPROVAL_ACTIVITIES) {
    if (effectivePurpose.includes(prior.keyword)) {
      issues.push({
        code: "PRIOR_APPROVAL_REQUIRED",
        level: "warning",
        title: `نشاط يتطلب موافقة مسبقة من ${prior.authority}`,
        message: `الغرض يتضمن "${prior.keyword}"؛ قد تطلب هيئة الاستثمار موافقة مسبقة من ${prior.authority}.`,
      });
    }
  }

  const detectedChambers: string[] = [];
  for (const chamber of chambers) {
    const matchedKeyword = chamber.keywords.find((kw) => effectivePurpose.includes(kw));
    if (matchedKeyword) {
      detectedChambers.push(chamber.chamber_name_ar);
      issues.push({
        code: "INDUSTRIAL_CHAMBER_CHECK",
        level: "warning",
        title: `تنبيه غرفة صناعية: ${chamber.chamber_name_ar}`,
        message: `الغرض يتضمن نشاط "${matchedKeyword}"؛ قد تطلب الهيئة شهادة اشتراك من ${chamber.chamber_name_ar}.`,
      });
    }
  }

  const effectiveAddress = amendments.modify_address && amendments.new_address ? amendments.new_address : company.address;
  if (effectivePurpose.includes("سيناء") || effectiveAddress.includes("سيناء")) {
    issues.push({
      code: "SINAI_LAW_14_ALERT",
      level: "warning",
      title: "ضوابط قانون التنمية المتكاملة بشبه جزيرة سيناء (14 لسنة 2012)",
      message: "ورد ذكر شبه جزيرة سيناء في المقر أو الغرض؛ يلزم استيفاء موافقات الجهاز الوطني لتنمية شبه جزيرة سيناء.",
      legal_reference: "القانون رقم 14 لسنة 2012",
    });
  }

  // 9. انتهاء الهوية + رصد الأجانب + سجل المستفيدين الحقيقيين (قرار 41/2020)
  for (const p of activePartners) {
    if (p.id_expiry_date && input.assembly_date && p.id_expiry_date <= input.assembly_date) {
      issues.push({
        code: "EXPIRED_ID_DOCUMENT",
        level: "warning",
        title: `انتهاء صلاحية إثبات شخصية: ${p.full_name}`,
        message: `تاريخ الانتهاء (${formatDateDMY(p.id_expiry_date)}) يسبق أو يساوي تاريخ الجمعية.`,
      });
    }
  }

  const foreignClearanceTargets: ValidationReport["foreignClearanceTargets"] = [];
  for (const p of activePartners) {
    if (p.partner_type === "natural" && (p.is_foreign || isForeignNationality(p.nationality))) {
      foreignClearanceTargets.push({
        name: p.full_name,
        role: p.is_manager ? "شريك/مسؤول أجنبي" : "شريك/مساهم أجنبي",
        nationality: p.nationality,
        passport_number: p.id_number || "***",
        shares_percentage: company.total_shares > 0 ? Math.round((p.shares / company.total_shares) * 10000) / 100 : 0,
        shares_count: p.shares,
      });
    } else if (p.partner_type === "legal" && p.legal_representative_name && isForeignNationality(p.legal_representative_nationality)) {
      foreignClearanceTargets.push({
        name: p.legal_representative_name,
        role: `ممثل قانوني أجنبي لـ (${p.full_name})`,
        nationality: p.legal_representative_nationality || "أجنبي",
        passport_number: p.legal_representative_id || "***",
        shares_percentage: company.total_shares > 0 ? Math.round((p.shares / company.total_shares) * 10000) / 100 : 0,
        shares_count: p.shares,
      });
    }
  }

  if (foreignClearanceTargets.length > 0) {
    issues.push({
      code: "FOREIGN_SECURITY_CLEARANCE",
      level: "info",
      title: `سيتم توليد ${foreignClearanceTargets.length} نموذج استعلام أمني تلقائياً`,
      message: "تم رصد أجانب بالملف؛ سيتم توليد نموذج استعلام أمني مستقل لكل شخص مع كتابة العنوان بالدولة فقط.",
    });
  }

  if (amendments.has_in_kind_shares && (ctype === "jsc" || ctype === "llc" || ctype === "opc")) {
    issues.push({
      code: "IN_KIND_VALUATION_DECREE_457_567_2026",
      level: "info",
      title: "ضوابط الحصة العينية بعد قرار 457 لسنة 2026 وسجل الخبراء 567/2026",
      message:
        ctype === "jsc"
          ? "يلزم تقييم الحصة العينية من خبير مقيد بسجل الهيئة (567/2026 — القسم المالي للأشخاص الاعتبارية فقط) والتحقق عبر لجنة الهيئة خلال 30 يوماً (الملحق 6، صلاحية 6 شهور، إقرار موثق، مهل توفيق الأوضاع 26 فبراير و26 نوفمبر 2027)."
          : "يلزم تقييم الحصة العينية من خبير مقيد بسجل الهيئة (567/2026) والتحقق عبر الإدارة المختصة خلال شهر بحد أقصى (الملحق 6، الفصل الخامس) مع إقرار عدم ترتيب حقوق عينية بصحة توقيع بنكي (تُراجع نصوص قرار 567 الرسمية عند التقديم).",
      legal_reference: "قرار 457 لسنة 2026 (ساري 26 نوفمبر 2026) والملحق 6 وقرار 567 لسنة 2026",
    });
  }

  if (amendments.modify_shares) {
    issues.push({
      code: "MANDATORY_SHARE_LEDGER_DEC_2026",
      level: "warning",
      title: "دفتر الحصص إجباري في التنازل ونقل الحصص (تحديث 8 ديسمبر 2026)",
      message: "يلزم تقديم دفتر الحصص المثبت به التنازل أمام الهيئة العامة للاستثمار بجانب عقود بيع الحصص الموقعة على كل صفحة.",
      legal_reference: "ضوابط تقديم ملفات نقل الحصص بهيئة الاستثمار (GAFI)",
    });
  }

  if (amendments.modify_management) {
    issues.push({
      code: "DECREE_664_2026_MANAGER_ACCEPTANCE",
      level: "info",
      title: "إثبات قبول تعيين المدير الجديد (قرار الهيئة 664 لسنة 2026)",
      message: "يُراعى استيفاء أحد البدائل الأربعة لإثبات قبول التعيين وفق قرار الهيئة رقم 664 لسنة 2026 مع مراجعة النص الرسمي وأصل إثبات الشخصية الساري.",
      legal_reference: "قرار الهيئة العامة للاستثمار رقم 664 لسنة 2026",
    });
  }

  const requiresBeneficialOwnershipUpdate = amendments.modify_shares || amendments.modify_management ||
    Boolean(amendments.capital_increase) || ctype === "sole_to_corp";
  if (requiresBeneficialOwnershipUpdate) {
    issues.push({
      code: "BENEFICIAL_OWNERSHIP_UPDATE",
      level: "info",
      title: "تحديث سجل المستفيدين الحقيقيين (قرار وزير التموين 41 لسنة 2020)",
      message: "سيتم تلقائياً إدراج كشف تحديث سجل المستفيدين الحقيقيين داخل حزمة المستندات.",
      legal_reference: "قرار وزير التموين رقم 41 لسنة 2020",
    });
  }

  const errorsCount = issues.filter((i) => i.level === "error").length;
  const warningsCount = issues.filter((i) => i.level === "warning").length;

  return {
    isValid: errorsCount === 0,
    errorsCount,
    warningsCount,
    issues,
    foreignClearanceTargets,
    detectedChambers,
    requiresBeneficialOwnershipUpdate,
  };
}
