import { z } from "zod";
import type { IncorporationData } from "@/lib/legal/incorporation-validator";

const PersonSchema = z.object({
  id: z.string().optional(),
  fullName: z.string().default(""),
  nationality: z.string().default("مصري"),
  nationalIdOrPassport: z.string().optional(),
  idType: z.enum(["national_id", "passport"]).default("national_id"),
  personType: z.enum(["natural", "legal"]).default("natural"),
  address: z.string().max(1000).optional(),
  partnerRole: z.enum(["owner", "founder", "partner", "general_partner", "limited_partner", "shareholder"]).optional(),
  shares: z.number().int().nonnegative().optional(),
  percentage: z.number().min(0).max(100).optional(),
  isManager: z.boolean().optional(),
  signingAuthority: z.boolean().optional(),
  authorityType: z.enum(["sole", "joint", "limited"]).optional(),
  gender: z.enum(["male", "female"]).optional(),
  role: z.string().optional(),
  isChairman: z.boolean().optional(),
  isManagingDirector: z.boolean().optional(),
});

export const IncorporationPayloadSchema = z.object({
  entityType: z.enum([
    "sole_proprietorship", "one_person", "llc", "jsc", "general_partnership", "limited_partnership",
  ]),
  lawType: z.enum(["law_159", "law_72", "commercial_law"]),
  proposedNameAr: z.string().min(1).max(300),
  tradeNameAr: z.string().max(300).default(""),
  hqAddress: z.string().max(1000).default(""),
  durationYears: z.number().int().positive().nullable().optional(),
  purpose: z.string().max(5000).default(""),
  capital: z.number().nonnegative().default(0),
  issuedCapital: z.number().nonnegative().optional(),
  authorizedCapital: z.number().nonnegative().nullable().optional(),
  paidPercentage: z.number().min(0).max(100).optional(),
  totalShares: z.number().int().nonnegative().optional(),
  shareValue: z.number().nonnegative().optional(),
  founders: z.array(PersonSchema).default([]),
  owners: z.array(PersonSchema).default([]),
  managers: z.array(PersonSchema).default([]),
  board: z.array(PersonSchema).default([]),
  auditor: z.object({
    name: z.string().optional(),
    registryNumber: z.string().optional(),
    address: z.string().max(1000).optional(),
  }).optional(),
  fiscalYear: z.string().max(100).optional(),
}).passthrough();

export type IncorporationPayload = z.infer<typeof IncorporationPayloadSchema> & IncorporationData;
