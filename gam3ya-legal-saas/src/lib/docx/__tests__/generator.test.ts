import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import { DEFAULT_ARTICLE_MAPPING, type AssemblyInput, type ValidationReport } from "@/types/legal";
import { generateAssemblyDocumentsBundle } from "../generator";

const partner = {
  id: "partner-1",
  partner_type: "natural" as const,
  partner_role_type: "partner" as const,
  full_name: "شريك تجريبي",
  gender: "male" as const,
  nationality: "مصري",
  is_foreign: false,
  id_number: "29001010000001",
  shares: 100,
  percentage: 100,
  is_manager: true,
  has_full_authority: true,
  authority_type: "sole" as const,
};

const assembly: AssemblyInput = {
  company: {
    id: "company-1",
    firm_id: "firm-1",
    name_ar: "شركة تجريبية",
    company_type: "llc",
    law_type: "law_159_1981",
    register_number: "100001",
    register_office: "القاهرة",
    address: "القاهرة",
    capital: 100000,
    total_shares: 100,
    share_value: 1000,
    purpose_text: "نشاط تجاري",
    purpose_activities: [],
    article_mapping: DEFAULT_ARTICLE_MAPPING,
    invitation_notice_days: 15,
  },
  firmFixedData: {
    secretary: "أمين السر",
    teller1: "فارز أول",
    teller2: "فارز ثان",
    delegates: "مكتب المحاماة",
    default_new_auditor: "",
    security_agent: "",
  },
  assembly_date: "2026-11-10",
  assembly_time: "12:00",
  assembly_location: "مقر الشركة",
  meeting_number: 1,
  invitation_date: "2026-10-22",
  is_100_percent_waiver: false,
  is_blank_template: false,
  amendments: {
    modify_name: false,
    modify_purpose: false,
    modify_address: false,
    modify_shares: false,
    modify_management: true,
    modify_auditor: false,
    resolution_text: "قرارات الجمعية العامة غير العادية:\nتعديل المادة (4).",
  },
  old_partners: [partner],
  new_partners: [partner],
  attending_partners: [partner],
  voting_summary: {
    attending_partners_count: 1,
    total_partners_count: 1,
    attending_shares_percentage: 100,
    approval_shares_percentage: 100,
    quorum_met: true,
  },
};

const report: ValidationReport = {
  isValid: true,
  errorsCount: 0,
  warningsCount: 0,
  issues: [],
  foreignClearanceTargets: [],
  detectedChambers: [],
  requiresBeneficialOwnershipUpdate: false,
};

describe("generateAssemblyDocumentsBundle", () => {
  it("adds the editable preset resolution DOCX without breaking ZIP output", async () => {
    const result = await generateAssemblyDocumentsBundle(assembly, report);
    const resolutionFile = result.files.find((file) => file.docType === "preset_resolutions");

    expect(resolutionFile?.fileName).toContain(".docx");
    expect(resolutionFile?.buffer.length).toBeGreaterThan(0);
    expect(result.zipBuffer.length).toBeGreaterThan(0);
  });

  it("includes amount tafqeet and a dynamic GAFI checklist in generated Word documents", async () => {
    const result = await generateAssemblyDocumentsBundle({
      ...assembly,
      amendments: {
        ...assembly.amendments,
        capital_modification: true,
        capital_increase: {
          new_capital: 150_000,
          new_share_count: 150,
          new_share_value: 1000,
        },
      },
    }, report);
    const minutes = result.files.find((file) => file.docType === "minutes");
    const checklist = result.files.find((file) => file.docType === "gafi_checklist");
    const minutesZip = await JSZip.loadAsync(minutes!.buffer);
    const checklistZip = await JSZip.loadAsync(checklist!.buffer);
    const minutesXml = await minutesZip.file("word/document.xml")!.async("string");
    const checklistXml = await checklistZip.file("word/document.xml")!.async("string");

    expect(minutesXml).toContain("فقط وقدره مائة ألف جنيه مصري لا غير");
    expect(minutesXml).toContain("فقط وقدره مائة حصة لا غير");
    expect(checklistXml).toContain("أصل السجل التجاري الحديث");
    expect(checklistXml).toContain("شهادة بنكية بقيمة الزيادة");
  });

  it("uses the owner-decision heading and omits meeting attendance formalities for OPC", async () => {
    const result = await generateAssemblyDocumentsBundle({
      ...assembly,
      company: { ...assembly.company, company_type: "opc" },
      amendments: { ...assembly.amendments, modify_management: false },
    }, report);
    const ownerDecision = result.files.find((file) => file.docType === "owner_decision");
    const ownerZip = await JSZip.loadAsync(ownerDecision!.buffer);
    const ownerXml = await ownerZip.file("word/document.xml")!.async("string");

    expect(ownerXml).toContain("محضر قرارات مالك الشركة (شركة شخص واحد)");
    expect(result.files.some((file) => file.docType === "attendance_sheet")).toBe(false);
  });

  it("automatically adds the full-capital invitation waiver clause", async () => {
    const result = await generateAssemblyDocumentsBundle({
      ...assembly,
      invitation_date: undefined,
      is_100_percent_waiver: false,
    }, report);
    const minutes = result.files.find((file) => file.docType === "minutes");
    const minutesZip = await JSZip.loadAsync(minutes!.buffer);
    const minutesXml = await minutesZip.file("word/document.xml")!.async("string");

    expect(minutesXml).toContain("انعقاد الجمعية بحضور كامل رأس المال وتنازل الحاضرين عن مواعيد وإجراءات الدعوة");
    expect(result.files.some((file) => file.docType === "invitation_receipt")).toBe(false);
  });
});
