import { z } from "zod";

export const ExtractedPartnerSchema = z.object({
  partner_type: z.enum(["natural", "legal"]).default("natural"),
  partner_role_type: z
    .enum(["partner", "owner", "shareholder", "board_chairman", "board_member", "general_partner", "limited_partner", "branch_manager"])
    .default("partner"),
  full_name: z.string().default(""),
  gender: z.enum(["male", "female"]).default("male"),
  nationality: z.string().default("مصري"),
  id_type: z.enum(["national_id", "passport"]).default("national_id"),
  id_number: z.string().default(""),
  id_expiry_date: z.string().nullable().optional(),
  address: z.string().default(""),
  commercial_register_number: z.string().optional(),
  legal_representative_name: z.string().optional(),
  legal_representative_nationality: z.string().optional(),
  shares: z.number().nonnegative().default(0),
  is_manager: z.boolean().default(false),
});

export const ExtractedCompanySchema = z.object({
  name_ar: z.string().default(""),
  name_en: z.string().nullable().optional(),
  company_type: z
    .enum(["llc", "opc", "jsc", "partnership_general", "partnership_limited", "sole_to_corp", "foreign_branch"])
    .default("llc"),
  law_type: z.enum(["law_159_1981", "law_72_2017", "law_17_1999"]).default("law_159_1981"),
  register_number: z.string().default(""),
  register_office: z.string().default("استثمار القاهرة"),
  register_date: z.string().nullable().optional(),
  address: z.string().default(""),
  contract_date: z.string().nullable().optional(),
  notarization_number: z.string().nullable().optional(),
  capital: z.number().nonnegative().default(0),
  total_shares: z.number().nonnegative().default(0),
  current_auditor: z.string().nullable().optional(),
  purpose_text: z.string().default(""),
  partners: z.array(ExtractedPartnerSchema).default([]),
  confidence_notes: z.array(z.string()).default([]),
});

export type ExtractedCompanyData = z.infer<typeof ExtractedCompanySchema>;
