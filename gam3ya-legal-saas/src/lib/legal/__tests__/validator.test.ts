import crypto from "crypto";
import { describe, it, expect } from "vitest";
import { validateAssemblyCompliance } from "../validator";
import { buildManagementGrammar } from "../grammar";
import { verifyPaymobHmac } from "@/lib/payments/paymob";
import { DEFAULT_ARTICLE_MAPPING, type AssemblyInput } from "@/types/legal";
import { isValidEgyptianNationalId } from "../quorum-validator";

function makeBaseInput(): AssemblyInput {
  return {
    company: {
      id: "comp-test-1",
      firm_id: "firm-test-1",
      name_ar: "شركة المثال التجريبية للتجارة",
      company_type: "llc",
      law_type: "law_159_1981",
      register_number: "100001",
      register_office: "استثمار القاهرة",
      address: "شارع تجريبي - القاهرة",
      capital: 100000,
      total_shares: 1000,
      share_value: 100,
      purpose_text: "التجارة العامة والتوزيع",
      purpose_activities: [],
      article_mapping: DEFAULT_ARTICLE_MAPPING,
      invitation_notice_days: 15,
    },
    firmFixedData: {
      secretary: "أمين سر تجريبي",
      teller1: "فارز أصوات أول",
      teller2: "فارز أصوات ثانٍ",
      delegates: "مفوضو المكتب التجريبي",
      default_new_auditor: "مراقب حسابات تجريبي",
      security_agent: "وكيل استعلام تجريبي",
    },
    assembly_date: "2026-11-10",
    assembly_time: "11:00 صباحاً",
    meeting_number: 1,
    invitation_date: "2026-10-22",
    is_100_percent_waiver: false,
    is_blank_template: false,
    amendments: {
      modify_name: false,
      modify_purpose: false,
      modify_address: false,
      modify_shares: true,
      modify_management: true,
      modify_auditor: false,
    },
    old_partners: [
      { id: "1", partner_type: "natural", partner_role_type: "partner", full_name: "شريك تجريبي أول", gender: "male", nationality: "مصري", is_foreign: false, id_number: "29001010000001", shares: 500, percentage: 50, is_manager: true, has_full_authority: true, authority_type: "sole" },
      { id: "2", partner_type: "natural", partner_role_type: "partner", full_name: "شريك تجريبي ثانٍ", gender: "male", nationality: "مصري", is_foreign: false, id_number: "29101010000002", shares: 500, percentage: 50, is_manager: false, has_full_authority: false, authority_type: "sole" },
    ],
    new_partners: [
      { id: "3", partner_type: "natural", partner_role_type: "partner", full_name: "شريك جديد تجريبي", gender: "male", nationality: "مصري", is_foreign: false, id_number: "29201010000003", shares: 700, percentage: 70, is_manager: true, has_full_authority: true, authority_type: "sole" },
      { id: "4", partner_type: "natural", partner_role_type: "partner", full_name: "شريكة جديدة تجريبية", gender: "female", nationality: "مصرية", is_foreign: false, id_number: "29501010000004", shares: 300, percentage: 30, is_manager: false, has_full_authority: false, authority_type: "sole" },
    ],
    voting_summary: {
      attending_partners_count: 2,
      total_partners_count: 2,
      attending_shares_percentage: 100,
      approval_shares_percentage: 100,
      quorum_met: true,
    },
  };
}

describe("Egyptian Corporate Legal Engine (All 7 Legal Forms + Nov 2026 Amendments)", () => {
  it("validates compliant LLC cleanly", () => {
    const report = validateAssemblyCompliance(makeBaseInput());
    expect(report.isValid).toBe(true);
    expect(report.requiresBeneficialOwnershipUpdate).toBe(true);
  });

  it("enforces JSC minimum 3 founders, 250k EGP capital, 3 board members, and share value 0.10-1000 EGP", () => {
    const input = makeBaseInput();
    input.company.company_type = "jsc";
    input.company.capital = 100000;
    const report = validateAssemblyCompliance(input);
    expect(report.issues.some((i) => i.code === "JSC_MIN_FOUNDERS_VIOLATION")).toBe(true);
    expect(report.issues.some((i) => i.code === "JSC_MIN_CAPITAL_VIOLATION")).toBe(true);
    expect(report.issues.some((i) => i.code === "JSC_BOARD_MIN_3")).toBe(true);
  });

  it("enforces Art. 41 ban on limited partner managing a Limited Partnership", () => {
    const input = makeBaseInput();
    input.company.company_type = "partnership_limited";
    input.company.law_type = "law_17_1999";
    input.new_partners[0].partner_role_type = "general_partner";
    input.new_partners[1].partner_role_type = "limited_partner";
    input.new_partners[1].is_manager = true;
    const report = validateAssemblyCompliance(input);
    expect(report.isValid).toBe(false);
    expect(report.issues.some((i) => i.code === "LIMITED_PARTNER_MANAGEMENT_BAN")).toBe(true);
  });

  it("warns when an LLC capital-change vote is below 75% and checks share value", () => {
    const input = makeBaseInput();
    input.amendments.capital_modification = true;
    input.amendments.capital_increase = {
      new_capital: 150000,
      new_share_count: 1500,
      new_share_value: 100,
    };
    input.new_partners = [
      { ...input.new_partners[0], shares: 1050 },
      { ...input.new_partners[1], shares: 450 },
    ];
    input.voting_summary.approval_shares_percentage = 70;

    const report = validateAssemblyCompliance(input);
    expect(report.issues.some((issue) => issue.code === "LLC_APPROVAL_THRESHOLD_WARNING" && issue.level === "warning")).toBe(true);
    expect(report.issues.find((issue) => issue.code === "LLC_APPROVAL_THRESHOLD_WARNING")?.message).toContain("تطبق أي نسبة أعلى يقررها عقد الشركة");
    expect(report.issues.some((issue) => issue.code === "CAPITAL_SHARE_VALUE_MISMATCH")).toBe(false);

    input.amendments.capital_increase.new_share_value = 120;
    const invalidReport = validateAssemblyCompliance(input);
    expect(invalidReport.issues.some((issue) => issue.code === "CAPITAL_SHARE_VALUE_MISMATCH")).toBe(true);
  });

  it("enforces JSC quorum and the 75% capital-change vote", () => {
    const input = makeBaseInput();
    input.company.company_type = "jsc";
    input.meeting_number = 1;
    input.voting_summary.attending_shares_percentage = 40;
    input.voting_summary.approval_shares_percentage = 70;
    input.amendments.capital_modification = true;

    const report = validateAssemblyCompliance(input);
    expect(report.issues.some((issue) => issue.code === "QUORUM_NOT_MET" && issue.level === "error")).toBe(true);
    expect(report.issues.some((issue) => issue.code === "SUPERMAJORITY_75_REQUIRED" && issue.level === "error")).toBe(true);
  });

  it("requires 21 days' notice for JSC meetings and validates Egyptian National ID dates", () => {
    const input = makeBaseInput();
    input.company.company_type = "jsc";
    input.invitation_date = "2026-10-25";
    input.voting_summary.attending_shares_percentage = 60;

    const report = validateAssemblyCompliance(input);
    expect(report.issues.some((issue) => issue.code === "INVITATION_NOTICE_WARNING")).toBe(true);
    expect(isValidEgyptianNationalId("29001010000001")).toBe(true);
    expect(isValidEgyptianNationalId("29002310000001")).toBe(false);
    expect(isValidEgyptianNationalId("٢٩٠٠١٠١٠٠٠٠٠٠١")).toBe(true);
  });

  it("does not apply meeting quorum or invitation rules to a sole-owner company", () => {
    const input = makeBaseInput();
    input.company.company_type = "opc";
    input.old_partners = [{ ...input.old_partners[0], shares: 1000 }];
    input.new_partners = input.old_partners;
    input.amendments.modify_shares = false;
    input.amendments.modify_management = false;
    input.invitation_date = undefined;
    input.is_100_percent_waiver = false;

    const report = validateAssemblyCompliance(input);
    expect(report.issues.some((issue) => issue.code === "QUORUM_NOT_MET")).toBe(false);
    expect(report.issues.some((issue) => issue.code === "MISSING_INVITATION_DATE")).toBe(false);
  });

  it("automatically waives invitation requirements when the full capital is present", () => {
    const input = makeBaseInput();
    input.invitation_date = undefined;
    input.is_100_percent_waiver = false;

    const report = validateAssemblyCompliance(input);
    expect(report.issues.some((issue) => issue.code === "MISSING_INVITATION_DATE")).toBe(false);
    expect(report.issues.some((issue) => issue.code === "INVITATION_NOTICE_WARNING")).toBe(false);
  });

  it("blocks malformed Egyptian IDs and warns for non-Egyptian partners", () => {
    const input = makeBaseInput();
    input.new_partners[0].id_number = "123";
    input.new_partners[1].nationality = "أمريكي";

    const report = validateAssemblyCompliance(input);
    expect(report.issues.some((issue) => issue.code === "EGYPTIAN_NATIONAL_ID_INVALID" && issue.level === "error")).toBe(true);
    expect(report.issues.some((issue) =>
      issue.code === "FOREIGN_PARTNER_SECURITY_CLEARANCE" &&
      issue.level === "warning" &&
      issue.message.includes("يلزم استيفاء نموذج الاستعلام الأمني")
    )).toBe(true);
  });

  it("enforces Foreign Branch minimum 5,000 EGP capital under Arts. 165-173", () => {
    const input = makeBaseInput();
    input.company.company_type = "foreign_branch";
    input.company.capital = 2000;
    const report = validateAssemblyCompliance(input);
    expect(report.issues.some((i) => i.code === "BRANCH_MIN_CAPITAL")).toBe(true);
  });

  it("validates Sole Proprietorship to LLC Transformation under Nov 2026 amendments", () => {
    const input = makeBaseInput();
    input.company.company_type = "sole_to_corp";
    input.company.target_transformed_type = "llc";
    const report = validateAssemblyCompliance(input);
    expect(report.isValid).toBe(true);
    expect(report.issues.some((i) => i.code === "SOLE_TO_CORP_CONTINUITY_2026")).toBe(true);
  });

  it("handles Arabic singular female and dual grammar accurately", () => {
    const base = makeBaseInput();
    expect(buildManagementGrammar([base.new_partners[1]]).appointmentClause).toContain("مديرةً للشركة منفردةً");
    expect(buildManagementGrammar(base.new_partners).powersClause).toContain("لهما");
  });

  it("verifies Paymob HMAC-SHA512 signatures strictly and rejects tampered payloads", () => {
    process.env.PAYMOB_HMAC_SECRET = "test_secret_key_123";
    const obj = {
      amount_cents: 29900,
      created_at: "2026-11-30T10:00:00",
      currency: "EGP",
      error_occured: false,
      has_parent_transaction: false,
      id: 998877,
      integration_id: 12345,
      is_3d_secure: true,
      is_auth: false,
      is_capture: false,
      is_refunded: false,
      is_standalone_payment: true,
      is_voided: false,
      order: { id: 555 },
      owner: 111,
      pending: false,
      source_data: { pan: "2346", sub_type: "Meeza", type: "card" },
      success: true,
    };
    const concat = "299002026-11-30T10:00:00EGPfalsefalse99887712345truefalsefalsefalsetruefalse555111false2346Meezacardtrue";
    const validHmac = crypto.createHmac("sha512", "test_secret_key_123").update(concat).digest("hex");
    expect(verifyPaymobHmac(obj, validHmac)).toBe(true);
    expect(verifyPaymobHmac({ ...obj, amount_cents: 100 }, validHmac)).toBe(false);
  });

  it("enforces 21-day notice for Ordinary General Assemblies unless 100% waived", () => {
    const input = makeBaseInput();
    input.assembly_type = "ordinary";
    input.assembly_date = "2026-11-10";
    input.invitation_date = "2026-11-01";
    input.attending_partners = [input.old_partners[0]];
    input.voting_summary.attending_shares_percentage = 50;
    const report = validateAssemblyCompliance(input);
    expect(report.issues.some((i) => i.code === "ORDINARY_NOTICE_PERIOD_UNDER_21")).toBe(true);
  });

  it("flags mandatory Share Ledger (Dec 8, 2026), Decree 664/2026, Decree 457/2026, Decree 2928/2022 OPC limit, and GAFI ICT wording", () => {
    const input = makeBaseInput();
    input.amendments.has_in_kind_shares = true;
    input.company.purpose_text = "أعمال تصميم وإنتاج البرامج والتطبيقات";
    const llcReport = validateAssemblyCompliance(input);
    expect(llcReport.issues.some((i) => i.code === "MANDATORY_SHARE_LEDGER_DEC_2026")).toBe(true);
    expect(llcReport.issues.some((i) => i.code === "DECREE_664_2026_MANAGER_ACCEPTANCE")).toBe(true);
    expect(llcReport.issues.some((i) => i.code === "IN_KIND_VALUATION_DECREE_457_567_2026")).toBe(true);
    expect(llcReport.detectedChambers).toContain("غرفة صناعة تكنولوجيا المعلومات والاتصالات");

    const opcInput = makeBaseInput();
    opcInput.company.company_type = "opc";
    opcInput.company.capital = 500;
    const opcReport = validateAssemblyCompliance(opcInput);
    const opcCapIssue = opcReport.issues.find((i) => i.code === "OPC_MIN_CAPITAL_VIOLATION");
    expect(opcCapIssue).toBeDefined();
    expect(opcCapIssue?.legal_reference).toContain("2928");
  });
});
