"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { DEFAULT_ARTICLE_MAPPING } from "@/types/legal";
import { isForeignNationality } from "@/lib/utils";
import { validateIncorporation } from "@/lib/legal/incorporation-validator";
import { IncorporationPayloadSchema } from "@/lib/legal/incorporation-schema";
import { isIncorporationsMigrationMissing, INCORPORATION_MIGRATION_MESSAGE } from "@/lib/legal/incorporation-schema-status";
import { getAuthenticatedContext } from "@/lib/supabase/server";

const SaveSchema = z.object({
  id: z.string().uuid().optional(),
  payload: IncorporationPayloadSchema,
});
const DeleteSchema = z.object({ id: z.string().uuid() });
const ConvertSchema = z.object({
  id: z.string().uuid(),
  registerNumber: z.string().min(1, "رقم السجل التجاري مطلوب").max(100),
  registerOffice: z.string().min(2, "مكتب السجل التجاري مطلوب").max(200),
  registerDate: z.string().date(),
});

function getActionError(error: unknown) {
  const details = typeof error === "object" && error !== null && "message" in error
    ? {
      code: "code" in error && typeof error.code === "string" ? error.code : undefined,
      message: typeof error.message === "string" ? error.message : undefined,
      details: "details" in error && typeof error.details === "string" ? error.details : undefined,
    }
    : null;
  if (isIncorporationsMigrationMissing(details)) return INCORPORATION_MIGRATION_MESSAGE;
  return details?.message || "تعذر تنفيذ العملية. يرجى المحاولة مرة أخرى.";
}

export async function saveIncorporationAction(input: unknown) {
  const auth = await getAuthenticatedContext();
  if (!auth) return { error: "غير مصرح. يرجى تسجيل الدخول." };
  const parsed = SaveSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message || "بيانات التأسيس غير مكتملة." };

  const { id, payload } = parsed.data;
  if (id) {
    const { data: existing, error } = await auth.supabase.from("incorporations")
      .select("id, status").eq("id", id).eq("firm_id", auth.profile.firm_id).maybeSingle();
    if (error) return { error: getActionError(error) };
    if (!existing) return { error: "مسودة التأسيس غير موجودة أو غير تابعة لمكتبك." };
    if (existing.status === "converted_to_company") return { error: "لا يمكن تعديل ملف تأسيس تم نقله إلى قائمة الشركات." };
  }
  const validation = validateIncorporation(payload);
  const savedPayload = {
    ...payload,
    validation: {
      blockingErrors: validation.blockingErrors,
      legalWarnings: validation.legalWarnings,
      requiresSecurityClearance: validation.requiresSecurityClearance,
    },
  };
  const row = {
    entity_type: payload.entityType,
    law_type: payload.lawType,
    proposed_name_ar: payload.proposedNameAr,
    trade_name_ar: payload.tradeNameAr || "",
    payload: savedPayload,
    status: "draft",
    zip_storage_path: null,
    zip_encryption_iv: null,
    zip_encryption_auth_tag: null,
  };
  try {
    const result = id
      ? await auth.supabase.from("incorporations").update({ ...row, status: "draft" }).eq("id", id)
        .eq("firm_id", auth.profile.firm_id).neq("status", "converted_to_company").select("id").maybeSingle()
      : await auth.supabase.from("incorporations").insert({
        ...row,
        firm_id: auth.profile.firm_id,
        created_by: auth.user.id,
        status: "draft",
      }).select("id").single();
    if (result.error) return { error: getActionError(result.error) };
    if (!result.data) return { error: "مسودة التأسيس غير موجودة أو غير تابعة لمكتبك." };
    revalidatePath("/incorporations");
    return { success: true, id: result.data.id, blockingErrors: validation.blockingErrors };
  } catch (error) {
    return { error: getActionError(error) };
  }
}

export async function deleteIncorporationAction(input: unknown) {
  const auth = await getAuthenticatedContext();
  if (!auth) return { error: "غير مصرح. يرجى تسجيل الدخول." };
  const parsed = DeleteSchema.safeParse(input);
  if (!parsed.success) return { error: "معرّف ملف التأسيس غير صالح." };
  try {
    const { data, error } = await auth.supabase.from("incorporations").delete()
      .eq("id", parsed.data.id).eq("firm_id", auth.profile.firm_id).select("id");
    if (error) return { error: getActionError(error) };
    if (!data?.length) return { error: "الملف غير موجود أو غير تابع لمكتبك." };
    revalidatePath("/incorporations");
    return { success: true };
  } catch (error) {
    return { error: getActionError(error) };
  }
}

export async function convertIncorporationToCompanyAction(input: unknown) {
  const auth = await getAuthenticatedContext();
  if (!auth) return { error: "غير مصرح. يرجى تسجيل الدخول." };
  const parsed = ConvertSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message || "بيانات السجل التجاري غير مكتملة." };

  const { data: incorporation, error: loadError } = await auth.supabase.from("incorporations")
    .select("id, firm_id, entity_type, law_type, proposed_name_ar, trade_name_ar, payload, converted_company_id")
    .eq("id", parsed.data.id).eq("firm_id", auth.profile.firm_id).maybeSingle();
  if (loadError) return { error: getActionError(loadError) };
  if (!incorporation) return { error: "ملف التأسيس غير موجود أو غير تابع لمكتبك." };
  if (incorporation.converted_company_id) {
    return { success: true, companyId: incorporation.converted_company_id };
  }

  const payloadResult = IncorporationPayloadSchema.safeParse(incorporation.payload);
  if (!payloadResult.success) return { error: "بيانات المسودة المحفوظة غير مكتملة؛ افتحها وصحح البيانات قبل النقل." };
  const payload = payloadResult.data;
  const validation = validateIncorporation(payload);
  if (validation.blockingErrors.length) {
    return { error: `لا يمكن النقل قبل معالجة الملاحظات الإلزامية: ${validation.blockingErrors[0]}` };
  }
  const typeMap = {
    sole_proprietorship: "sole_to_corp",
    one_person: "opc",
    llc: "llc",
    jsc: "jsc",
    general_partnership: "partnership_general",
    limited_partnership: "partnership_limited",
  } as const;
  const lawMap = { law_159: "law_159_1981", law_72: "law_72_2017", commercial_law: "law_17_1999" } as const;
  const founders = payload.entityType === "sole_proprietorship"
    ? (payload.owners.length ? payload.owners : payload.founders)
    : payload.founders;
  const totalShares = payload.totalShares ?? founders.reduce((sum, person) => sum + (person.shares || 0), 0);
  const companyType = typeMap[payload.entityType];
  const { data: company, error: companyError } = await auth.supabase.from("companies").insert({
    firm_id: auth.profile.firm_id,
    name_ar: payload.tradeNameAr || payload.proposedNameAr,
    company_type: companyType,
    law_type: lawMap[payload.lawType],
    register_number: parsed.data.registerNumber,
    register_office: parsed.data.registerOffice,
    register_date: parsed.data.registerDate,
    address: payload.hqAddress,
    capital: payload.issuedCapital ?? payload.capital,
    authorized_capital: payload.authorizedCapital ?? null,
    paid_up_percentage: payload.paidPercentage ?? 100,
    total_shares: totalShares,
    share_value: payload.shareValue ?? 0,
    current_auditor: payload.auditor?.name || null,
    purpose_text: payload.purpose,
    purpose_activities: payload.purpose ? [payload.purpose] : [],
    article_mapping: DEFAULT_ARTICLE_MAPPING,
    created_by: auth.user.id,
  }).select("id").single();
  if (companyError || !company) return { error: getActionError(companyError) };

  const persons = new Map<string, (typeof founders)[number]>();
  for (const person of [...founders, ...payload.managers, ...payload.board]) {
    const key = person.nationalIdOrPassport?.trim() || person.fullName.trim();
    if (!key) continue;
    const previous = persons.get(key);
    persons.set(key, {
      ...previous,
      ...person,
      isManager: Boolean(person.isManager || previous?.isManager ||
        payload.managers.some((manager) => manager.fullName === person.fullName) ||
        payload.board.some((member) => member.fullName === person.fullName && member.isManagingDirector)),
    });
  }
  const partnerRows = [...persons.values()].map((person) => {
    const isBoardMember = payload.board.some((member) => member.fullName === person.fullName);
    const role = payload.entityType === "sole_proprietorship" || payload.entityType === "one_person" ? "owner"
        : person.partnerRole === "general_partner" ? "general_partner"
      : person.partnerRole === "limited_partner" ? "limited_partner"
        : person.partnerRole === "owner" ? "owner"
          : payload.entityType === "jsc" ? (payload.board.find((member) => member.fullName === person.fullName)?.isChairman
              ? "board_chairman" : isBoardMember ? "board_member" : "shareholder")
            : person.partnerRole === "shareholder" ? "shareholder" : "partner";
    return {
      company_id: company.id,
      firm_id: auth.profile.firm_id,
      partner_type: "natural",
      partner_role_type: role,
      full_name: person.fullName,
      gender: person.gender || "male",
      nationality: person.nationality || "مصري",
      is_foreign: isForeignNationality(person.nationality),
      id_type: person.idType || "national_id",
      id_number: person.nationalIdOrPassport || null,
      address: person.address || null,
      shares: person.shares || 0,
      percentage: person.percentage ?? (totalShares ? Math.round(((person.shares || 0) / totalShares) * 100000) / 1000 : 0),
      is_manager: Boolean(person.isManager),
      authority_type: person.authorityType || "sole",
      has_full_authority: Boolean(person.signingAuthority),
      is_current: true,
    };
  });
  if (partnerRows.length) {
    const { error: partnersError } = await auth.supabase.from("partners").insert(partnerRows);
    if (partnersError) {
      const { error: cleanupError } = await auth.supabase.from("companies").delete()
        .eq("id", company.id).eq("firm_id", auth.profile.firm_id).select("id").maybeSingle();
      return {
        error: cleanupError
          ? `تعذر حفظ الشركاء ولم ينجح التراجع التلقائي عن الشركة المنشأة (${company.id}). يرجى مراجعة مسؤول النظام.`
          : getActionError(partnersError),
      };
    }
  }

  const { data: linked, error: updateError } = await auth.supabase.from("incorporations")
    .update({ status: "converted_to_company", converted_company_id: company.id })
    .eq("id", incorporation.id).eq("firm_id", auth.profile.firm_id)
    .is("converted_company_id", null).select("id").maybeSingle();
  if (updateError) {
    const { error: cleanupError } = await auth.supabase.from("companies").delete()
      .eq("id", company.id).eq("firm_id", auth.profile.firm_id).select("id").maybeSingle();
    return {
      error: cleanupError
        ? `تعذر ربط ملف التأسيس ولم ينجح التراجع عن الشركة المنشأة (${company.id}). يرجى مراجعة مسؤول النظام.`
        : getActionError(updateError),
    };
  }
  if (!linked) {
    const { data: latest } = await auth.supabase.from("incorporations").select("converted_company_id")
      .eq("id", incorporation.id).eq("firm_id", auth.profile.firm_id).maybeSingle();
    const { error: cleanupError } = await auth.supabase.from("companies").delete()
      .eq("id", company.id).eq("firm_id", auth.profile.firm_id).select("id").maybeSingle();
    if (latest?.converted_company_id) return { success: true, companyId: latest.converted_company_id };
    return { error: cleanupError ? `حدث تعارض أثناء النقل ولم ينجح التراجع عن الشركة المؤقتة ${company.id}. يرجى مراجعة مسؤول النظام.` : "تغيرت حالة ملف التأسيس أثناء النقل؛ أعد المحاولة." };
  }

  revalidatePath("/companies");
  revalidatePath("/incorporations");
  return { success: true, companyId: company.id };
}

