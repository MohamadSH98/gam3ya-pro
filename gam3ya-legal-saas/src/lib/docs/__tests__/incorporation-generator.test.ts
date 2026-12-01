import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import { generateIncorporationDocumentsBundle } from "../incorporation-generator";
import { IncorporationPayloadSchema } from "@/lib/legal/incorporation-schema";

const firm = {
  name: "مكتب الاختبار",
  address: "القاهرة",
  fixedData: { lawyer_names: "المحامي أحمد" },
};

function llcPayload() {
  return IncorporationPayloadSchema.parse({
    entityType: "llc",
    lawType: "law_159",
    proposedNameAr: "النور",
    tradeNameAr: "النور للتجارة",
    hqAddress: "القاهرة",
    durationYears: 25,
    purpose: "نشاط تجاري",
    capital: 100000,
    issuedCapital: 100000,
    totalShares: 1000,
    shareValue: 100,
    paidPercentage: 100,
    founders: [
      { fullName: "أحمد علي", nationality: "مصري", shares: 500, address: "القاهرة" },
      { fullName: "منى حسن", nationality: "مصرية", shares: 500, address: "الجيزة", gender: "female" },
    ],
    owners: [],
    managers: [{ fullName: "أحمد علي", nationality: "مصري", authorityType: "sole" }],
    board: [],
    auditor: { name: "", registryNumber: "", address: "" },
    fiscalYear: "من 1 يناير إلى 31 ديسمبر",
  });
}

describe("generateIncorporationDocumentsBundle", () => {
  it("creates an RTL LLC contract with exact filenames, cap table, tafqeet, and no bank certificate", async () => {
    const generated = await generateIncorporationDocumentsBundle(llcPayload(), firm);
    const zip = await JSZip.loadAsync(generated.zipBuffer);
    const expected = [
      "01_عقد_تأسيس_شركة_ذات_مسئولية_محدودة.docx",
      "03_اقرار_قبول_التعيين_أحمد علي.docx",
      "05_اقرار_صحة_البيانات_وتفويض_التأسيس.docx",
      "07_قائمة_مستندات_شباك_التأسيس_GAFI.docx",
    ];
    for (const fileName of expected) expect(zip.file(fileName)).not.toBeNull();
    expect(generated.files.some((file) => file.fileName === "04_قبول_مراقب_الحسابات.docx")).toBe(false);
    expect(generated.files.some((file) => file.fileName === "06_بيانات_الاستعلام_الامني_للاجانب.docx")).toBe(false);

    const contract = zip.file(expected[0]);
    const contractZip = await JSZip.loadAsync(await contract!.async("nodebuffer"));
    const xml = await contractZip.file("word/document.xml")!.async("string");
    expect(xml).toContain("مائة ألف جنيه مصري");
    expect(xml).toContain("النسبة المئوية");
    expect(xml).toContain("w:bidi");
    expect(xml).toContain("100.00%");
    expect(generated.zipFileName).toContain(".zip");
  });

  it("includes JSC auditor and foreign-clearance documents only for applicable parties", async () => {
    const payload = IncorporationPayloadSchema.parse({
      ...llcPayload(),
      entityType: "jsc",
      totalShares: 2500,
      shareValue: 100,
      capital: 250000,
      issuedCapital: 250000,
      authorizedCapital: 500000,
      paidPercentage: 10,
      founders: [
        { fullName: "أحمد علي", nationality: "مصري", shares: 1000 },
        { fullName: "منى حسن", nationality: "مصرية", shares: 1000, gender: "female" },
        { fullName: "John Smith", nationality: "بريطاني", idType: "passport", shares: 500 },
      ],
      managers: [],
      board: [
        { fullName: "أحمد علي", nationality: "مصري", isChairman: true },
        { fullName: "منى حسن", nationality: "مصرية", isManagingDirector: true },
        { fullName: "John Smith", nationality: "بريطاني", idType: "passport" },
      ],
      auditor: { name: "مراقب الحسابات", registryNumber: "12345", address: "القاهرة" },
    });
    const generated = await generateIncorporationDocumentsBundle(payload, firm);
    const names = generated.files.map((file) => file.fileName);
    expect(names).toContain("04_قبول_مراقب_الحسابات.docx");
    expect(names).toContain("06_بيانات_الاستعلام_الامني_للاجانب.docx");
    const zip = await JSZip.loadAsync(generated.zipBuffer);
    const checklist = await JSZip.loadAsync(zip.file("07_قائمة_مستندات_شباك_التأسيس_GAFI.docx")!.async("nodebuffer"));
    const checklistXml = await checklist.file("word/document.xml")!.async("string");
    expect(checklistXml).toContain("شركة مصر للمقاصة");
    expect(checklistXml).toContain("شهادة بنكية");
  });
});
