"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getAuthenticatedContext } from "@/lib/supabase/server";
import { recordAuditLog } from "@/lib/security/audit";
import { isForeignNationality } from "@/lib/utils";

const PartnerInputSchema = z.object({
  partner_type: z.enum(["natural", "legal"]),
  partner_role_type: z
    .enum(["partner", "owner", "shareholder", "board_chairman", "board_member", "general_partner", "limited_partner", "branch_manager"])
    .default("partner"),
  full_name: z.string().min(2, "اسم الشريك/المساهم مطلوب"),
  gender: z.enum(["male", "female"]).default("male"),
  nationality: z.string().min(2).default("مصري"),
  id_type: z.enum(["national_id", "passport"]).default("national_id"),
  id_number: z.string().optional(),
  id_expiry_date: z.string().nullable().optional(),
  address: z.string().optional(),
  commercial_register_number: z.string().optional(),
  legal_representative_name: z.string().optional(),
  legal_representative_title: z.string().optional(),
  legal_representative_id: z.string().optional(),
  legal_representative_nationality: z.string().optional(),
  shares: z.number().int().nonnegative(),
  is_manager: z.boolean().default(false),
  authority_type: z.enum(["sole", "joint", "limited"]).default("sole"),
});

const CreateCompanySchema = z.object({
  name_ar: z.string().min(2, "اسم الشركة/الكيان مطلوب"),
  name_en: z.string().optional(),
  company_type: z.enum([
    "llc",
    "opc",
    "jsc",
    "partnership_general",
    "partnership_limited",
    "sole_to_corp",
    "foreign_branch",
  ]),
  law_type: z.enum(["law_159_1981", "law_72_2017", "law_17_1999"]),
  is_public_subscription: z.boolean().optional(),
  is_holding_company: z.boolean().optional(),
  is_rep_office: z.boolean().optional(),
  target_transformed_type: z.enum(["llc", "jsc"]).optional(),
  register_number: z.string().min(1, "رقم السجل التجاري مطلوب"),
  unified_register_num: z.string().optional(),
  entity_national_num: z.string().optional(),
  register_office: z.string().min(2, "مكتب السجل مطلوب"),
  register_date: z.string().nullable().optional(),
  register_expiry_date: z.string().nullable().optional(),
  address: z.string().min(3, "المركز الرئيسي مطلوب"),
  contract_date: z.string().nullable().optional(),
  notarization_number: z.string().optional(),
  capital: z.number().nonnegative(),
  authorized_capital: z.number().nonnegative().nullable().optional(),
  total_shares: z.number().int().nonnegative(),
  current_auditor: z.string().optional(),
  purpose_text: z.string().min(3, "غرض الكيان مطلوب"),
  invitation_notice_days: z.number().int().min(1).max(60).default(15),
  article_mapping: z.object({
    name: z.number().int().positive(),
    purpose: z.number().int().positive(),
    address: z.number().int().positive(),
    duration: z.number().int().positive(),
    capital: z.number().int().positive(),
    management_appointment: z.number().int().positive(),
    management_powers: z.number().int().positive(),
    auditor: z.number().int().positive(),
  }),
  partners: z.array(PartnerInputSchema).min(1, "يجب إضافة شريك/مسؤول واحد على الأقل"),
});

export async function createCompanyAction(payload: z.infer<typeof CreateCompanySchema>) {
  const auth = await getAuthenticatedContext();
  if (!auth) return { error: "غير مصرح. يرجى تسجيل الدخول." };

  const parsed = CreateCompanySchema.safeParse(payload);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "بيانات الكيان غير مكتملة." };
  }

  const d = parsed.data;
  if (d.company_type !== "foreign_branch") {
    const sharesSum = d.partners.reduce((acc, p) => acc + p.shares, 0);
    if (sharesSum !== d.total_shares) {
      return { error: `مجموع الحصص/الأسهم (${sharesSum}) لا يساوي الإجمالي (${d.total_shares}).` };
    }
  }

  if (d.company_type === "opc" && d.capital < 1000) {
    return { error: "الحد الأدنى لرأس مال شركة الشخص الواحد 1,000 ج.م (قرار 946 لسنة 2022)." };
  }
  if (d.company_type === "jsc" && d.capital < 250000) {
    return { error: "الحد الأدنى لرأس مال شركة المساهمة المغلقة 250,000 ج.م." };
  }

  const shareValue = d.total_shares > 0 ? Math.round((d.capital / d.total_shares) * 100) / 100 : 0;

  const { data: company, error: compErr } = await auth.supabase
    .from("companies")
    .insert({
      firm_id: auth.profile.firm_id,
      name_ar: d.name_ar,
      name_en: d.name_en || null,
      company_type: d.company_type,
      law_type: d.law_type,
      is_public_subscription: Boolean(d.is_public_subscription),
      is_holding_company: Boolean(d.is_holding_company),
      is_rep_office: Boolean(d.is_rep_office),
      target_transformed_type: d.target_transformed_type || "llc",
      register_number: d.register_number,
      unified_register_num: d.unified_register_num || null,
      entity_national_num: d.entity_national_num || null,
      register_office: d.register_office,
      register_date: d.register_date || null,
      register_expiry_date: d.register_expiry_date || null,
      address: d.address,
      contract_date: d.contract_date || null,
      notarization_number: d.notarization_number || null,
      capital: d.capital,
      authorized_capital: d.authorized_capital ?? null,
      total_shares: d.total_shares,
      share_value: shareValue,
      current_auditor: d.current_auditor || null,
      purpose_text: d.purpose_text,
      article_mapping: d.article_mapping,
      invitation_notice_days: d.invitation_notice_days,
      created_by: auth.user.id,
    })
    .select("id")
    .single();

  if (compErr || !company) {
    return { error: compErr?.message || "تعذر حفظ بيانات الشركة." };
  }

  const partnersRows = d.partners.map((p) => ({
    company_id: company.id,
    firm_id: auth.profile.firm_id,
    partner_type: p.partner_type,
    partner_role_type: p.partner_role_type,
    full_name: p.full_name,
    gender: p.gender,
    nationality: p.nationality,
    is_foreign: isForeignNationality(p.nationality),
    id_type: p.id_type,
    id_number: p.id_number || null,
    id_expiry_date: p.id_expiry_date || null,
    address: p.address || null,
    commercial_register_number: p.commercial_register_number || null,
    legal_representative_name: p.legal_representative_name || null,
    legal_representative_title: p.legal_representative_title || null,
    legal_representative_id: p.legal_representative_id || null,
    legal_representative_nationality: p.legal_representative_nationality || "مصري",
    shares: p.shares,
    percentage: d.total_shares > 0 ? Math.round((p.shares / d.total_shares) * 100000) / 1000 : 100,
    is_manager: p.is_manager,
    authority_type: p.authority_type,
    is_current: true,
  }));

  const { error: partErr } = await auth.supabase.from("partners").insert(partnersRows);
  if (partErr) return { error: partErr.message };

  await recordAuditLog({
    supabase: auth.supabase,
    firmId: auth.profile.firm_id,
    userId: auth.user.id,
    action: "COMPANY_CREATED",
    entityType: "company",
    entityId: company.id,
    details: { name_ar: d.name_ar, company_type: d.company_type },
  });

  revalidatePath("/companies");
  return { success: true, companyId: company.id };
}

export async function deleteCompanyAction(companyId: string) {
  const auth = await getAuthenticatedContext();
  if (!auth) return { error: "غير مصرح. يرجى تسجيل الدخول." };

  const { data: deletedCompanies, error } = await auth.supabase
    .from("companies")
    .delete()
    .eq("id", companyId)
    .eq("firm_id", auth.profile.firm_id)
    .select("id");

  if (error) {
    return {
      error: "تعذر حذف الشركة لوجود سجلات مرتبطة بها أو بسبب مشكلة في قاعدة البيانات. يرجى مراجعة السجلات المرتبطة والمحاولة مرة أخرى.",
    };
  }

  if (!deletedCompanies?.length) {
    return { error: "الشركة غير موجودة أو غير تابعة لمكتبك." };
  }

  revalidatePath("/companies");
  revalidatePath("/");
  return { success: true };
}
