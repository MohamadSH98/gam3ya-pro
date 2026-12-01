import { describe, expect, it } from "vitest";
import { arabicNumberToWords, tafqeetEGP, tafqeetShares } from "../tafqeet";

describe("Arabic legal number wording", () => {
  it("writes Egyptian pound amounts through billions", () => {
    expect(tafqeetEGP(100_000)).toBe("فقط وقدره مائة ألف جنيه مصري لا غير");
    expect(arabicNumberToWords(1_234_567_890)).toBe("مليار ومائتان وأربعة وثلاثون مليون وخمسمائة وسبعة وستون ألف وثمانمائة وتسعون");
  });

  it("includes piasters and rejects non-finite amounts", () => {
    expect(tafqeetEGP(1000.5)).toContain("وخمسون قرشاً");
    expect(() => tafqeetEGP(Number.NaN)).toThrow(RangeError);
  });

  it("uses the requested share unit and validates integer counts", () => {
    expect(tafqeetShares(3, "حصة")).toBe("فقط وقدره ثلاث حصص لا غير");
    expect(tafqeetShares(21, "سهم")).toContain("واحد وعشرون سهم");
    expect(() => tafqeetShares(1.5)).toThrow(RangeError);
  });
});
