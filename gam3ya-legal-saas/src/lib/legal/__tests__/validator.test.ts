import crypto from "crypto";
import { describe, it, expect } from "vitest";
import { validateAssemblyCompliance } from "../validator";
import { buildManagementGrammar } from "../grammar";
import { verifyPaymobHmac } from "@/lib/payments/paymob";
import { DEFAULT_ARTICLE_MAPPING, type AssemblyInput } from "@/types/legal";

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

  it("requires a 75% vote and consistent share value for capital increases", () => {
    const input = makeBaseInput();
    input.amendments.capital_modification = true;
    input.amendments.capital_increase = {
      new_capital: 150000,
      new_share_count: 1500,
      new_share_value: 100,
    };
    input.voting_summary.approval_shares_percentage = 70;

    const report = validateAssemblyCompliance(input);
    expect(report.issues.some((issue) => issue.code === "SUPERMAJORITY_75_REQUIRED")).toBe(true);
    expect(report.issues.some((issue) => issue.code === "CAPITAL_SHARE_VALUE_MISMATCH")).toBe(false);

    input.amendments.capital_increase.new_share_value = 120;
    const invalidReport = validateAssemblyCompliance(input);
    expect(invalidReport.issues.some((issue) => issue.code === "CAPITAL_SHARE_VALUE_MISMATCH")).toBe(true);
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
});
