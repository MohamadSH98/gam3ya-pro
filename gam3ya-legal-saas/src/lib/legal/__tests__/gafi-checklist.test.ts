import { describe, expect, it } from "vitest";
import { getGafiChecklistItems } from "../gafi-checklist";

describe("GAFI checklist", () => {
  it("always includes core documents and adds only applicable amendment documents", () => {
    const items = getGafiChecklistItems({
      modify_address: true,
      capital_increase: false,
      modify_name: false,
      modify_purpose: true,
      modify_shares: false,
      modify_management: false,
    });

    expect(items.map((item) => item.id)).toEqual([
      "recent_commercial_register",
      "attendee_ids",
      "lawyer_authorization",
      "headquarters_proof",
      "purpose_prior_approvals",
    ]);
  });

  it("includes increase and transfer/manager requirements", () => {
    const labels = getGafiChecklistItems({
      modify_address: false,
      capital_increase: { new_capital: 200_000, new_share_count: 2_000, new_share_value: 100 },
      modify_name: true,
      modify_purpose: false,
      modify_shares: true,
      modify_management: true,
    }).map((item) => item.label);

    expect(labels.some((label) => label.includes("شهادة بنكية بقيمة الزيادة (أو شهادة مراقب حسابات بالأرصدة الدائنة) + آخر ميزانية معتمدة"))).toBe(true);
    expect(labels.some((label) => label.includes("شهادة عدم التباس"))).toBe(true);
    expect(labels.some((label) => label.includes("إقرار قبول التعيين"))).toBe(true);
  });
});
