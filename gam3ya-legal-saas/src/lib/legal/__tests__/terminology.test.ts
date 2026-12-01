import { describe, expect, it } from "vitest";
import { getLegalFormTerminology } from "../terminology";

describe("Egyptian legal form terminology", () => {
  it("uses the statutory charter, equity and management terms by legal form", () => {
    expect(getLegalFormTerminology("opc")).toMatchObject({
      documentTitle: "محضر قرارات مالك الشركة (شركة شخص واحد)",
      charterTerm: "النظام الأساسي",
      equityUnitSingular: "حصة",
      equityHolderSingular: "مالك الشركة",
    });
    expect(getLegalFormTerminology("jsc")).toMatchObject({
      charterTerm: "النظام الأساسي",
      equityUnitPlural: "أسهم",
      equityHolderPlural: "المساهمين",
      managementBody: "مجلس الإدارة",
    });
    expect(getLegalFormTerminology("llc")).toMatchObject({
      charterTerm: "عقد التأسيس",
      equityUnitPlural: "حصص",
      equityHolderPlural: "الشركاء",
    });
    expect(getLegalFormTerminology("partnership_general").charterTerm).toBe("عقد الشركة");
    expect(getLegalFormTerminology("sole_to_corp", "jsc").equityUnitPlural).toBe("أسهم");
  });
});
