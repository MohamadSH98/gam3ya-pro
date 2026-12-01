import { describe, expect, it } from "vitest";
import { normalizeEgyptianNumber } from "../arabic-numbers";

describe("normalizeEgyptianNumber", () => {
  it.each([
    ["نص مليون", "500000"],
    ["مية ألف", "100000"],
    ["مليون ونص", "1500000"],
    ["١٠٠٬٠٠٠", "100000"],
  ])("converts %s to %s", (value, expected) => {
    expect(normalizeEgyptianNumber(value)).toBe(expected);
  });
});
