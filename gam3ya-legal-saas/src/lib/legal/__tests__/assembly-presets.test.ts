import { describe, expect, it } from "vitest";
import { buildAssemblyResolutionText, type AssemblyPresetValues } from "../assembly-presets";
import { DEFAULT_ARTICLE_MAPPING, type CompanyRecord, type PartnerRecord } from "@/types/legal";

const company: CompanyRecord & { partners: PartnerRecord[] } = {
  id: "company-1",
  firm_id: "firm-1",
  name_ar: "شركة النيل",
  company_type: "llc",
  law_type: "law_159_1981",
  register_number: "100",
  register_office: "القاهرة",
  address: "القاهرة",
  capital: 100000,
  total_shares: 1000,
  share_value: 100,
  purpose_text: "نشاط قائم",
  purpose_activities: [],
  article_mapping: DEFAULT_ARTICLE_MAPPING,
  invitation_notice_days: 15,
  partners: [{
    id: "partner-1",
    partner_type: "natural",
    full_name: "شريك أول",
    gender: "male",
    nationality: "مصري",
    is_foreign: false,
    id_number: "123",
    shares: 700,
    percentage: 70,
    is_manager: true,
    has_full_authority: true,
    authority_type: "sole",
  }],
};

const values: AssemblyPresetValues = {
  newAddress: "الجيزة",
  newCompanyName: "شركة النيل الجديدة",
  newPurpose: "نشاط مضاف",
  managementAction: "appoint",
  managerName: "مدير جديد",
  managerGender: "male",
  managerNationalId: "456",
  managerNationality: "مصري",
  managerIdType: "national_id",
  signingAuthority: "sole",
  newCapital: "150000",
  newShareCount: "1500",
  transferSellerId: "partner-1",
  buyerName: "شريك جديد",
  buyerId: "789",
  buyerNationality: "مصري",
  buyerGender: "male",
  transferredShares: "100",
};

describe("buildAssemblyResolutionText", () => {
  it("uses a stable preset order and includes before/after wording and delegation", () => {
    const text = buildAssemblyResolutionText(
      company,
      ["name", "headquarters"],
      values,
      "مكتب المحاماة"
    );

    expect(text.indexOf("المركز الرئيسي")).toBeLessThan(text.indexOf("اسم الشركة"));
    expect(text).toContain("بعد التعديل: يكون المركز الرئيسي للشركة في الجيزة");
    expect(text).toContain("بعد التعديل: شركة النيل الجديدة");
    expect(text).toContain("إنهاء إجراءات التوثيق");
  });

  it("calculates capital increase and transfer details from the supplied company values", () => {
    const text = buildAssemblyResolutionText(
      company,
      ["capital_increase", "share_transfer"],
      values,
      "مكتب المحاماة"
    );

    expect(text).toContain("مقدار الزيادة: ٥٠٬٠٠٠");
    expect(text).toContain("يصبح رأس المال ١٥٠٬٠٠٠");
    expect(text).toContain("عدد ١٠٠ حصة");
    expect(text).toContain("ليصبح رصيد المتنازل ٦٠٠ حصة");
  });

  it("uses feminine phrasing for a female manager", () => {
    const text = buildAssemblyResolutionText(
      company,
      ["management"],
      { ...values, managerGender: "female", managementAction: "remove" },
      "مكتب المحاماة"
    );

    expect(text).toContain("عزل السيدة/ مدير جديد");
    expect(text).toContain("إنهاء صفتها وصلاحياتها الإدارية");
  });

  it("uses the Egyptian ID gender even when the saved gender differs", () => {
    const text = buildAssemblyResolutionText(
      company,
      ["management"],
      { ...values, managerGender: "male", managerNationalId: "30201010100021" },
      "مكتب المحاماة"
    );

    expect(text).toContain("تعيين السيدة/");
  });

  it("adapts the preview heading and automatic waiver wording to the legal form", () => {
    const meetingText = buildAssemblyResolutionText(company, [], values, "مكتب المحاماة", true);
    const ownerText = buildAssemblyResolutionText(
      { ...company, company_type: "opc" },
      [],
      values,
      "مكتب المحاماة"
    );

    expect(meetingText).toContain("انعقاد الجمعية بحضور كامل رأس المال وتنازل الحاضرين عن مواعيد وإجراءات الدعوة");
    expect(ownerText).toBe("محضر قرارات مالك الشركة (شركة شخص واحد):");
  });
});
