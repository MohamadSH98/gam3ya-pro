import { afterEach, describe, expect, it, vi } from "vitest";
import {
  formatCapacity,
  formatCountedNoun,
  formatNationalityAdjective,
  formatSigningAuthority,
  formatTitle,
  parseEgyptianNationalId,
} from "../arabic-grammar";

describe("Egyptian national ID parsing", () => {
  afterEach(() => vi.useRealTimers());

  it("extracts date, gender and adult status from a valid ID", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-02T00:00:00Z"));

    expect(parseEgyptianNationalId("30201010100011")).toEqual({
      gender: "male",
      birthDate: "2002-01-01",
      age: 24,
      isMinor: false,
    });
  });

  it("marks people under 21 as minors and treats missing IDs as absent", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-02T00:00:00Z"));

    expect(parseEgyptianNationalId("30601010100011")?.isMinor).toBe(true);
    expect(parseEgyptianNationalId("")).toBeNull();
  });

  it("accepts Arabic digits and rejects impossible dates, centuries and governorate codes", () => {
    expect(parseEgyptianNationalId("٣٠٢٠١٠١٠١٠٠٠٢١")?.gender).toBe("female");
    expect(parseEgyptianNationalId("30202290100011")).toBeNull();
    expect(parseEgyptianNationalId("10201010100011")).toBeNull();
    expect(parseEgyptianNationalId("30201019900011")).toBeNull();
  });

  it("formats gender and counted nouns with legal agreement", () => {
    expect(formatTitle("female")).toBe("السيدة");
    expect(formatCapacity("male", 2)).toBe("بصفتهما");
    expect(formatCapacity("female", 3)).toBe("بصفتهن");
    expect(formatSigningAuthority("joint", "female", 2)).toBe("مجتمعتين");
    expect(formatSigningAuthority("sole", "female", 1)).toBe("منفردة");
    expect(formatNationalityAdjective("سعودي", "female")).toBe("سعودية الجنسية");
    expect(formatCountedNoun(1, "شريك", "شريكان", "شركاء")).toBe("شريك");
    expect(formatCountedNoun(2, "شريك", "شريكان", "شركاء")).toBe("شريكان");
    expect(formatCountedNoun(7, "شريك", "شريكان", "شركاء")).toBe("شركاء");
  });
});
