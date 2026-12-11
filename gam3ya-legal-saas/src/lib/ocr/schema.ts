import { z } from "zod";

/**
 * Tolerant OCR schema.
 *
 * LLMs (especially newer "thinking" Gemini models) frequently return values that are
 * semantically correct but do not match a strict schema: numbers as strings with Arabic
 * digits and separators ("١٠٠٬٠٠٠ جنيه"), `null` for missing strings, Arabic enum values
 * ("ذكر", "ش.ذ.م.م"), or confidence notes as objects. Previously any of these made the
 * whole extraction fail with "invalid JSON output or schema". Every field below now
 * normalizes such values instead of rejecting the entire document.
 */

const ARABIC_DIGITS: Record<string, string> = {
  "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4",
  "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9",
  "۰": "0", "۱": "1", "۲": "2", "۳": "3", "۴": "4",
  "۵": "5", "۶": "6", "۷": "7", "۸": "8", "۹": "9",
};

export function normalizeDigits(value: string): string {
  return value.replace(/[٠-٩۰-۹]/g, (digit) => ARABIC_DIGITS[digit] ?? digit);
}

function toCleanString(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return normalizeDigits(value).trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) return value.map(toCleanString).filter(Boolean).join("، ");
  if (typeof value === "object") {
    return Object.values(value as Record<string, unknown>).map(toCleanString).filter(Boolean).join(" — ");
  }
  return "";
}

export function toNumber(value: unknown): number {
  if (typeof value === "number") return Number.isFinite(value) && value >= 0 ? value : 0;
  if (typeof value !== "string") return 0;
  const cleaned = normalizeDigits(value)
    .replace(/[٬,،\s]/g, "")
    .replace(/٫/g, ".")
    .replace(/[^0-9.]/g, "");
  const firstNumber = cleaned.match(/\d+(?:\.\d+)?/)?.[0];
  const parsed = firstNumber ? Number(firstNumber) : 0;
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

function toBoolean(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  if (typeof value === "string") {
    const v = value.trim().toLowerCase();
    return ["true", "yes", "1", "نعم", "مدير", "مديرة", "صح"].includes(v);
  }
  return false;
}

/** Normalizes dates like 02/05/2024 or ٢٠٢٤/٥/٢ to YYYY-MM-DD; returns null when unreadable. */
export function toIsoDateOrNull(value: unknown): string | null {
  const text = toCleanString(value);
  if (!text || /^null$/i.test(text)) return null;
  const iso = text.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (iso) return `${iso[1]}-${iso[2].padStart(2, "0")}-${iso[3].padStart(2, "0")}`;
  const dmy = text.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
  if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, "0")}-${dmy[1].padStart(2, "0")}`;
  return null;
}

function enumWithAliases<const T extends string>(
  values: readonly [T, ...T[]],
  aliases: Record<string, T>,
  fallback: T,
) {
  return z.preprocess((value) => {
    const text = toCleanString(value).toLowerCase();
    if (!text) return fallback;
    if ((values as readonly string[]).includes(text)) return text;
    for (const [needle, mapped] of Object.entries(aliases)) {
      if (text.includes(needle.toLowerCase())) return mapped;
    }
    return fallback;
  }, z.enum(values));
}

const looseString = (fallback = "") =>
  z.preprocess((value) => toCleanString(value) || fallback, z.string());

const looseNullableString = z.preprocess((value) => {
  const text = toCleanString(value);
  return text && !/^null$/i.test(text) ? text : null;
}, z.string().nullable().optional());

const looseDate = z.preprocess((value) => toIsoDateOrNull(value), z.string().nullable().optional());
const looseNumber = z.preprocess((value) => toNumber(value), z.number().nonnegative());
const looseBoolean = z.preprocess((value) => toBoolean(value), z.boolean());

const looseNotes = z.preprocess((value) => {
  if (value === null || value === undefined) return [];
  const list = Array.isArray(value) ? value : [value];
  return list.map(toCleanString).filter(Boolean);
}, z.array(z.string()));

export const ExtractedPartnerSchema = z.object({
  partner_type: enumWithAliases(["natural", "legal"], {
    "legal": "legal", "شركة": "legal", "اعتباري": "legal", "company": "legal",
    "طبيعي": "natural", "person": "natural",
  }, "natural"),
  partner_role_type: enumWithAliases(
    ["partner", "owner", "shareholder", "board_chairman", "board_member", "general_partner", "limited_partner", "branch_manager"],
    {
      "chairman": "board_chairman", "رئيس": "board_chairman",
      "board": "board_member", "عضو": "board_member",
      "general": "general_partner", "متضامن": "general_partner",
      "limited": "limited_partner", "موصي": "limited_partner",
      "branch": "branch_manager", "مدير فرع": "branch_manager",
      "owner": "owner", "مالك": "owner",
      "share": "shareholder", "مساهم": "shareholder",
    },
    "partner",
  ),
  full_name: looseString(),
  gender: enumWithAliases(["male", "female"], {
    "female": "female", "أنثى": "female", "انثى": "female", "السيدة": "female",
    "male": "male", "ذكر": "male",
  }, "male"),
  nationality: looseString("مصري"),
  id_type: enumWithAliases(["national_id", "passport"], {
    "passport": "passport", "جواز": "passport", "باسبور": "passport",
    "national": "national_id", "قومي": "national_id", "بطاقة": "national_id",
  }, "national_id"),
  id_number: looseString(),
  id_expiry_date: looseDate,
  address: looseString(),
  commercial_register_number: looseNullableString.transform((v) => v ?? undefined),
  legal_representative_name: looseNullableString.transform((v) => v ?? undefined),
  legal_representative_nationality: looseNullableString.transform((v) => v ?? undefined),
  shares: looseNumber.default(0),
  is_manager: looseBoolean.default(false),
});

export const ExtractedCompanySchema = z.object({
  name_ar: looseString(),
  name_en: looseNullableString,
  company_type: enumWithAliases(
    ["llc", "opc", "jsc", "partnership_general", "partnership_limited", "sole_to_corp", "foreign_branch"],
    {
      "opc": "opc", "شخص واحد": "opc", "الشخص الواحد": "opc", "one person": "opc", "single": "opc",
      "jsc": "jsc", "مساهمة": "jsc", "joint stock": "jsc",
      "توصية": "partnership_limited", "limited partnership": "partnership_limited",
      "تضامن": "partnership_general", "general partnership": "partnership_general",
      "فرع": "foreign_branch", "branch": "foreign_branch",
      "llc": "llc", "ذات مسئولية": "llc", "ذات مسؤولية": "llc", "ذ.م.م": "llc", "limited liability": "llc",
    },
    "llc",
  ),
  law_type: enumWithAliases(["law_159_1981", "law_72_2017", "law_17_1999"], {
    "72": "law_72_2017", "استثمار": "law_72_2017",
    "17": "law_17_1999", "تجارة": "law_17_1999",
    "159": "law_159_1981",
  }, "law_159_1981"),
  register_number: looseString(),
  unified_register_num: looseNullableString,
  entity_national_num: looseNullableString,
  register_office: looseString("استثمار القاهرة"),
  register_date: looseDate,
  register_expiry_date: looseDate,
  address: looseString(),
  branches: looseNotes.default([]),
  contract_date: looseDate,
  notarization_number: looseNullableString,
  capital: looseNumber.default(0),
  total_shares: looseNumber.default(0),
  current_auditor: looseNullableString,
  purpose_text: looseString(),
  partners: z.preprocess(
    (value) => (Array.isArray(value) ? value.filter((p) => p && typeof p === "object") : []),
    z.array(ExtractedPartnerSchema),
  ).default([]),
  confidence_notes: looseNotes.default([]),
});

export type ExtractedCompanyData = z.infer<typeof ExtractedCompanySchema>;

/**
 * Gemini structured-output schema (OpenAPI subset) mirroring ExtractedCompanySchema.
 * Passing it as `responseSchema` forces the model to return a well-formed object.
 */
export const GEMINI_COMPANY_RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    name_ar: { type: "STRING" },
    name_en: { type: "STRING", nullable: true },
    company_type: {
      type: "STRING",
      enum: ["llc", "opc", "jsc", "partnership_general", "partnership_limited", "sole_to_corp", "foreign_branch"],
    },
    law_type: { type: "STRING", enum: ["law_159_1981", "law_72_2017", "law_17_1999"] },
    register_number: { type: "STRING" },
    unified_register_num: { type: "STRING", nullable: true },
    entity_national_num: { type: "STRING", nullable: true },
    register_office: { type: "STRING" },
    register_date: { type: "STRING", nullable: true, description: "YYYY-MM-DD" },
    register_expiry_date: { type: "STRING", nullable: true, description: "YYYY-MM-DD" },
    address: { type: "STRING" },
    branches: { type: "ARRAY", items: { type: "STRING" } },
    contract_date: { type: "STRING", nullable: true, description: "YYYY-MM-DD" },
    notarization_number: { type: "STRING", nullable: true },
    capital: { type: "NUMBER" },
    total_shares: { type: "NUMBER" },
    current_auditor: { type: "STRING", nullable: true },
    purpose_text: { type: "STRING" },
    partners: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          partner_type: { type: "STRING", enum: ["natural", "legal"] },
          partner_role_type: {
            type: "STRING",
            enum: ["partner", "owner", "shareholder", "board_chairman", "board_member", "general_partner", "limited_partner", "branch_manager"],
          },
          full_name: { type: "STRING" },
          gender: { type: "STRING", enum: ["male", "female"] },
          nationality: { type: "STRING" },
          id_type: { type: "STRING", enum: ["national_id", "passport"] },
          id_number: { type: "STRING" },
          id_expiry_date: { type: "STRING", nullable: true, description: "YYYY-MM-DD" },
          address: { type: "STRING" },
          shares: { type: "NUMBER" },
          is_manager: { type: "BOOLEAN" },
        },
        required: ["full_name", "shares", "is_manager"],
      },
    },
    confidence_notes: { type: "ARRAY", items: { type: "STRING" } },
  },
  required: ["name_ar", "company_type", "law_type", "register_number", "capital", "total_shares", "partners", "confidence_notes"],
} as const;
