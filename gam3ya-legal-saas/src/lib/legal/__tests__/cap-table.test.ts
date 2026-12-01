import { describe, expect, it } from "vitest";
import {
  calculateCapitalIncreaseCapTable,
  calculateShareTransferCapTable,
} from "../cap-table";

const existingPartners = [
  { id: "a", name: "الشريك أ", shares: 1 },
  { id: "b", name: "الشريك ب", shares: 1 },
  { id: "c", name: "الشريك ج", shares: 1 },
];

describe("deterministic cap table calculation", () => {
  it("uses largest remainder to allocate shares and percentages exactly", () => {
    const result = calculateCapitalIncreaseCapTable({
      partners: existingPartners,
      totalNewShares: 10,
      newCapital: 1000,
      shareValue: 100,
      allocationMode: "proportional",
    });

    expect(result.error).toBeUndefined();
    expect(result.afterCapTable.map((row) => row.shares)).toEqual([4, 3, 3]);
    expect(result.afterCapTable.reduce((sum, row) => sum + row.percentage, 0)).toBe(100);
    expect(result.afterCapTable.map((row) => row.percentage.toFixed(2))).toEqual(["40.00", "30.00", "30.00"]);
  });

  it("returns an Arabic error when capital does not match the nominal value", () => {
    const result = calculateCapitalIncreaseCapTable({
      partners: existingPartners,
      totalNewShares: 10,
      newCapital: 1001,
      shareValue: 100,
      allocationMode: "proportional",
    });
    expect(result.error).toContain("يجب أن يساوي رأس المال الجديد");
  });

  it("calculates capital using exact piaster arithmetic", () => {
    const result = calculateCapitalIncreaseCapTable({
      partners: existingPartners,
      totalNewShares: 10,
      newCapital: 12.5,
      shareValue: 1.25,
      allocationMode: "proportional",
    });

    expect(result.error).toBeUndefined();
    expect(result.totalCapital).toBe(12.5);
  });

  it("supports custom allocation to a new partner", () => {
    const result = calculateCapitalIncreaseCapTable({
      partners: existingPartners,
      totalNewShares: 10,
      newCapital: 1000,
      shareValue: 100,
      allocationMode: "custom",
      allocations: [
        { partnerId: "a", shares: 2 },
        { partnerId: "b", shares: 3 },
        { partnerId: "c", shares: 1 },
      ],
      newPartners: [{ id: "d", name: "شريك جديد", shares: 4 }],
    });

    expect(result.error).toBeUndefined();
    expect(result.afterCapTable.map((row) => row.shares)).toEqual([2, 3, 1, 4]);
    expect(result.afterCapTable.reduce((sum, row) => sum + row.percentage, 0)).toBe(100);
  });

  it("omits a seller who fully exits and rejects transfers above their balance", () => {
    const result = calculateShareTransferCapTable({
      partners: [{ id: "seller", name: "المتنازل", shares: 10 }],
      sellerId: "seller",
      buyerId: "buyer",
      buyerName: "المشتري",
      transferredShares: 10,
      shareValue: 50,
    });
    const invalid = calculateShareTransferCapTable({
      partners: [{ id: "seller", name: "المتنازل", shares: 10 }],
      sellerId: "seller",
      buyerName: "المشتري",
      transferredShares: 11,
      shareValue: 50,
    });

    expect(result.exitedPartners).toEqual(["seller"]);
    expect(result.afterCapTable.map((row) => row.id)).toEqual(["buyer"]);
    expect(result.afterCapTable[0].percentage).toBe(100);
    expect(invalid.error).toContain("يتجاوز رصيد المتنازل");
  });
});
