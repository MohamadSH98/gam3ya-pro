import type { Gender } from "@/types/legal";

export interface ParsedEgyptianNationalId {
  gender: Gender;
  birthDate: string;
  age: number;
  isMinor: boolean;
}

const GOVERNORATE_CODES = new Set([
  "01", "02", "03", "04", "11", "12", "13", "14", "15", "16", "17", "18",
  "19", "21", "22", "23", "24", "25", "26", "27", "28", "29", "31", "32",
  "33", "34", "35", "88",
]);

function normalizeDigits(value: string): string {
  return value
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)));
}

export function parseEgyptianNationalId(id: string): ParsedEgyptianNationalId | null {
  const normalized = normalizeDigits(id.trim());
  if (!/^[23]\d{13}$/.test(normalized)) return null;

  const year = (normalized[0] === "2" ? 1900 : 2000) + Number(normalized.slice(1, 3));
  const month = Number(normalized.slice(3, 5));
  const day = Number(normalized.slice(5, 7));
  const governorate = normalized.slice(7, 9);
  const birth = new Date(Date.UTC(year, month - 1, day));
  if (
    birth.getUTCFullYear() !== year ||
    birth.getUTCMonth() !== month - 1 ||
    birth.getUTCDate() !== day ||
    !GOVERNORATE_CODES.has(governorate)
  ) return null;

  const cairoParts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Africa/Cairo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const cairoValue = (type: string) => Number(cairoParts.find((part) => part.type === type)?.value);
  const currentYear = cairoValue("year");
  const currentMonth = cairoValue("month");
  const currentDay = cairoValue("day");
  let age = currentYear - year;
  if (currentMonth < month || (currentMonth === month && currentDay < day)) age -= 1;
  if (age < 0) return null;

  return {
    gender: Number(normalized[12]) % 2 === 1 ? "male" : "female",
    birthDate: `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
    age,
    isMinor: age < 21,
  };
}

export function formatTitle(gender: Gender): string {
  return gender === "female" ? "السيدة" : "السيد";
}

export function formatCapacity(gender: Gender, count: number): string {
  if (count === 2) return "بصفتهما";
  if (count > 2) return gender === "female" ? "بصفتهن" : "بصفتهم";
  return gender === "female" ? "بصفتها" : "بصفته";
}

export function formatSigningAuthority(
  authority: "sole" | "joint" | "limited" | string,
  gender: Gender,
  count: number,
): string {
  if (authority === "joint" || authority === "مجتمع") {
    if (count < 2) return gender === "female" ? "منفردة" : "منفرداً";
    return gender === "female" ? (count === 2 ? "مجتمعتين" : "مجتمعات") : "مجتمعين";
  }
  return gender === "female" ? "منفردة" : "منفرداً";
}

export function formatNationalityAdjective(nationality: string, gender: Gender): string {
  const adjective = nationality.trim().replace(/\s+الجنسية$/, "");
  if (!adjective) return "غير محدد الجنسية";
  const agreed = gender === "female"
    ? adjective.endsWith("ي") ? `${adjective.slice(0, -1)}ية` : adjective
    : adjective.endsWith("ية") ? `${adjective.slice(0, -2)}ي` : adjective;
  return `${agreed} الجنسية`;
}

export function formatCountedNoun(
  count: number,
  singular: string,
  dual: string,
  plural: string,
): string {
  if (count === 1) return singular;
  if (count === 2) return dual;
  return plural;
}
