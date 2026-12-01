import { describe, expect, it } from "vitest";
import {
  getIncorporationGafiChecklist,
  validateIncorporation,
  type IncorporationData,
} from "@/lib/legal/incorporation-validator";

const founder = (id: string, shares: number, extra: Record<string, unknown> = {}) => ({
  id,
  fullName: `شريك ${id}`,
  nationality: "مصري",
  nationalIdOrPassport: "",
  shares,
  ...extra,
});

describe("incorporation statutory validation", () => {
  it("blocks LLC share-capital mismatches and requires a named manager", () => {
    const data: IncorporationData = {
      entityType: "llc",
      lawType: "law_159",
      proposedNameAr: "النور",
      capital: 100000,
      totalShares: 1000,
      shareValue: 100,
      founders: [founder("a", 500), founder("b", 400)],
      managers: [],
    };
    const result = validateIncorporation(data);
    expect(result.blockingErrors).toContain("مجموع حصص الشركاء لا يساوي إجمالي الحصص المحدد.");
    expect(result.blockingErrors).toContain("يجب تعيين مدير واحد على الأقل وإدخال اسمه للشركة ذات المسؤولية المحدودة.");
  });

  it("enforces one-person company paid capital and restricted activity warnings", () => {
    const data: IncorporationData = {
      entityType: "one_person",
      lawType: "law_159",
      proposedNameAr: "شركة فردية",
      capital: 999,
      paidPercentage: 99,
      purpose: "تلقي أموال واكتتاب عام",
      founders: [founder("owner", 1)],
    };
    const result = validateIncorporation(data);
    expect(result.blockingErrors).toContain("رأس المال المصدر يجب ألا يقل عن 1,000 جنيه مصري.");
    expect(result.blockingErrors).toContain("يجب سداد 100% من رأس المال عند التأسيس.");
    expect(result.legalViolations).toContain("رأس المال المصدر يجب ألا يقل عن 1,000 جنيه مصري.");
    expect(result.legalWarnings.some((warning) => warning.includes("نشاطاً مقيداً"))).toBe(true);
    expect(result.contractSectionsEnabled).toBe(true);
    expect(result.boardSectionEnabled).toBe(false);
  });

  it("blocks limited partners from management and from appearing in either name", () => {
    const data: IncorporationData = {
      entityType: "limited_partnership",
      lawType: "commercial_law",
      proposedNameAr: "شركة شريك موصي للتجارة",
      tradeNameAr: "شركة شريك موصي وشركاه",
      founders: [
        founder("general", 10, { partnerRole: "general_partner" }),
        founder("limited", 10, { fullName: "شريك موصي", partnerRole: "limited_partner", signingAuthority: true }),
      ],
    };
    const result = validateIncorporation(data);
    expect(result.blockingErrors.some((error) => error.includes("سلطة إدارة أو توقيع"))).toBe(true);
    expect(result.blockingErrors.some((error) => error.includes("اسم الشريك الموصي"))).toBe(true);
    expect(result.legalViolations.some((error) => error.includes("سلطة إدارة أو توقيع"))).toBe(true);
  });

  it("reports an incomplete initial LLC as required fields rather than a legal violation", () => {
    const result = validateIncorporation({
      entityType: "llc",
      lawType: "law_159",
      proposedNameAr: "",
      hqAddress: "",
      purpose: "",
      capital: 100000,
      totalShares: 1000,
      shareValue: 100,
      founders: [founder("a", 500, { fullName: "" }), founder("b", 500, { fullName: "" })],
      managers: [{ fullName: "" }],
    });

    expect(result.hasOnlyMissingRequiredFields).toBe(true);
    expect(result.missingRequiredFields).toHaveLength(6);
    expect(result.legalViolations).toHaveLength(0);
  });

  it("requires JSC board roles and auditor registry details and scopes bank certificate to JSC", () => {
    const data: IncorporationData = {
      entityType: "jsc",
      lawType: "law_159",
      proposedNameAr: "شركة مساهمة",
      capital: 250000,
      issuedCapital: 250000,
      totalShares: 250,
      shareValue: 1000,
      paidPercentage: 10,
      founders: [founder("a", 80), founder("b", 80), founder("c", 90)],
      board: [
        { fullName: "رئيس المجلس" },
        { fullName: "العضو المنتدب" },
        { fullName: "عضو" },
      ],
      auditor: { name: "", registryNumber: "" },
    };
    expect(validateIncorporation(data).blockingErrors.some((error) => error.includes("مراقب الحسابات"))).toBe(true);
    expect(getIncorporationGafiChecklist(data).some((item) => item.includes("شهادة بنكية"))).toBe(true);
    expect(getIncorporationGafiChecklist({ ...data, entityType: "llc" }).some((item) => item.includes("شهادة بنكية"))).toBe(false);
  });

  it("flags invalid Egyptian IDs and warns for minors and foreign founders", () => {
    const data: IncorporationData = {
      entityType: "sole_proprietorship",
      lawType: "commercial_law",
      proposedNameAr: "منشأة فردية",
      owners: [
        { fullName: "مالك مصري", nationality: "مصري", nationalIdOrPassport: "123", idType: "national_id" },
        { fullName: "مؤسس قاصر", nationality: "مصري", nationalIdOrPassport: "30601011201001", idType: "national_id" },
        { fullName: "شريك أجنبي", nationality: "فرنسي", nationalIdOrPassport: "P123", idType: "passport" },
      ],
    };
    const result = validateIncorporation(data);
    expect(result.blockingErrors.some((error) => error.includes("رقم بطاقة الرقم القومي"))).toBe(true);
    expect(result.legalWarnings.some((warning) => warning.includes("دون 21 عاماً"))).toBe(true);
    expect(result.requiresSecurityClearance).toBe(true);
    expect(result.contractSectionsEnabled).toBe(false);
  });
});
