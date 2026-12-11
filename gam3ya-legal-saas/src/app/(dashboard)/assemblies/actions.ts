"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getAuthenticatedContext } from "@/lib/supabase/server";
import { checkFirmAssemblyQuota } from "@/lib/billing/quota";
import { validateAssemblyCompliance } from "@/lib/legal/validator";
import { generateAssemblyDocumentsBundle } from "@/lib/docx/generator";
import { encryptBuffer, generateSecureShareToken } from "@/lib/security/encryption";
import { uploadEncryptedObject } from "@/lib/security/r2";
import { recordAuditLog } from "@/lib/security/audit";
import { sendSecureDownloadLinkEmail } from "@/lib/email/resend";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { isPhase2MigrationMissing, PHASE2_MIGRATION_MESSAGE } from "@/lib/legal/phase2-schema";
import type { AssemblyInput, CompanyRecord, FirmFixedData, PartnerRecord } from "@/types/legal";

const GenerateAssemblySchema = z.object({
  company_id: z.string().uuid(),
  assembly_type: z.enum(["extraordinary", "ordinary"]).default("extraordinary"),
  fiscal_year: z.string().max(20).optional(),
  user_confirmed: z.boolean().default(false),
  assembly_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  assembly_time: z.string().min(2).default("11:00 صباحاً"),
  assembly_location: z.string().max(500).optional(),
  calling_manager_id: z.string().uuid().optional(),
  assembly_roles: z.object({
    secretary: z.string().max(200).optional(),
    teller1: z.string().max(200).optional(),
    teller2: z.string().max(200).optional(),
  }).optional(),
  meeting_number: z.union([z.literal(1), z.literal(2)]).default(1),
  invitation_date: z.string().optional(),
  is_100_percent_waiver: z.boolean().default(false),
  is_blank_template: z.boolean().default(false),
  include_incorporation_pack: z.boolean().default(false),
  amendments: z.object({
    modify_name: z.boolean().default(false),
    new_name_ar: z.string().optional(),
    modify_purpose: z.boolean().default(false),
    new_purpose_text: z.string().optional(),
    modify_address: z.boolean().default(false),
    new_address: z.string().optional(),
    modify_shares: z.boolean().default(false),
    modify_management: z.boolean().default(false),
    modify_auditor: z.boolean().default(false),
    new_auditor: z.string().optional(),
    resolution_text: z.string().max(20000).optional(),
    capital_modification: z.boolean().optional(),
    capital_increase: z.object({
      new_capital: z.number().positive(),
      new_share_count: z.number().int().positive(),
      new_share_value: z.number().positive(),
    }).optional(),
    change_nationality: z.boolean().optional(),
    increase_obligations: z.boolean().optional(),
    dissolution_or_merger: z.boolean().optional(),
    legal_form_transformation: z.boolean().optional(),
    has_in_kind_shares: z.boolean().optional(),
    custom_clauses: z.record(z.object({
      before: z.string().optional(),
      after: z.string().optional(),
    })).optional(),
  }),
  new_partners: z.array(z.any()).optional(),
  custom_transfers: z.array(z.object({
    seller_name: z.string(),
    seller_nationality: z.string(),
    seller_id_number: z.string(),
    seller_type: z.enum(["natural", "legal"]),
    seller_legal_rep: z.string().optional(),
    buyer_name: z.string(),
    buyer_nationality: z.string(),
    buyer_id_number: z.string(),
    buyer_address: z.string(),
    buyer_type: z.enum(["natural", "legal"]),
    buyer_legal_rep: z.string().optional(),
    shares: z.number().int().positive(),
    nominal_value: z.number().nonnegative(),
    actual_price: z.number().nonnegative(),
    is_to_third_party: z.boolean(),
  })).optional(),
  attending_partner_ids: z.array(z.string().uuid()).optional(),
  approving_partner_ids: z.array(z.string()).optional(),
  attending_shares_percentage: z.number().min(0).max(100).default(100),
  approval_shares_percentage: z.number().min(0).max(100).default(100),
});

const PartnerSnapshotSchema = z.object({
  id: z.string().min(1),
  partner_type: z.enum(["natural", "legal"]),
  partner_role_type: z.enum([
    "partner", "owner", "shareholder", "board_chairman", "board_member",
    "general_partner", "limited_partner", "branch_manager",
  ]).optional(),
  full_name: z.string().trim().min(1),
  gender: z.enum(["male", "female"]).optional(),
  nationality: z.string().optional(),
  is_foreign: z.boolean().optional(),
  id_type: z.enum(["national_id", "passport"]).optional(),
  id_number: z.string().nullable().optional(),
  id_expiry_date: z.string().nullable().optional(),
  birth_date: z.string().nullable().optional(),
  address: z.string().nullable().optional(),
  commercial_register_number: z.string().nullable().optional(),
  legal_representative_name: z.string().nullable().optional(),
  legal_representative_title: z.string().nullable().optional(),
  legal_representative_id: z.string().nullable().optional(),
  legal_representative_nationality: z.string().nullable().optional(),
  is_beneficial_owner: z.boolean().optional(),
  beneficial_owner_name: z.string().nullable().optional(),
  beneficial_owner_id: z.string().nullable().optional(),
  shares: z.number().int().nonnegative(),
  percentage: z.number().optional(),
  is_manager: z.boolean().optional(),
  has_full_authority: z.boolean().optional(),
  authority_type: z.enum(["sole", "joint", "limited"]).optional(),
  authority_details: z.string().nullable().optional(),
}).passthrough();

const StoredAmendmentsSchema = z.object({
  modify_name: z.boolean().optional(),
  new_name_ar: z.string().optional(),
  modify_purpose: z.boolean().optional(),
  new_purpose_text: z.string().optional(),
  modify_address: z.boolean().optional(),
  new_address: z.string().optional(),
  modify_shares: z.boolean().optional(),
  modify_management: z.boolean().optional(),
  modify_auditor: z.boolean().optional(),
  new_auditor: z.string().optional(),
  capital_modification: z.boolean().optional(),
  capital_increase: z.object({
    new_capital: z.number().positive(),
    new_share_count: z.number().int().positive(),
    new_share_value: z.number().positive(),
  }).optional(),
  legal_form_transformation: z.boolean().optional(),
  change_nationality: z.boolean().optional(),
  increase_obligations: z.boolean().optional(),
  dissolution_or_merger: z.boolean().optional(),
  has_in_kind_shares: z.boolean().optional(),
}).passthrough();

const ANNOTATION_LABELS: Array<[keyof z.infer<typeof StoredAmendmentsSchema>, string]> = [
  ["modify_name", "تعديل اسم الشركة"],
  ["modify_purpose", "تعديل غرض الشركة"],
  ["modify_address", "تعديل المركز الرئيسي"],
  ["modify_shares", "تعديل هيكل الشركاء/المساهمين"],
  ["modify_management", "تعديل الإدارة والتوقيع"],
  ["modify_auditor", "تعديل مراقب الحسابات"],
  ["capital_modification", "تعديل رأس المال"],
  ["legal_form_transformation", "تحول الشكل القانوني"],
  ["change_nationality", "تعديل جنسية الشركاء"],
  ["increase_obligations", "زيادة التزامات الشركاء"],
  ["dissolution_or_merger", "حل أو اندماج"],
  ["has_in_kind_shares", "تقديم حصة عينية"],
];

export async function generateAssemblyAction(rawInput: z.infer<typeof GenerateAssemblySchema>) {
  const auth = await getAuthenticatedContext();
  if (!auth) return { error: "غير مصرح." };

  const parsed = GenerateAssemblySchema.safeParse(rawInput);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "بيانات الجمعية غير صالحة." };
  }

  if (!parsed.data.user_confirmed) {
    return { error: "يجب الإقرار بمراجعة البيانات والصياغات القانونية وتحمل مسئوليتها قبل توليد المستندات." };
  }

  const quota = await checkFirmAssemblyQuota(auth.supabase, auth.profile.firm_id);
  if (!quota.allowed) {
    return { error: quota.reason || "تجاوزت حد الباقة الشهرية." };
  }

  const d = parsed.data;

  const [companyRes, partnersRes, firmRes, holidaysRes, chambersRes] = await Promise.all([
    auth.supabase.from("companies").select("*").eq("id", d.company_id).single(),
    auth.supabase.from("partners").select("*").eq("company_id", d.company_id).eq("is_current", true),
    auth.supabase.from("firms").select("fixed_data, name, address").eq("id", auth.profile.firm_id).single(),
    auth.supabase.from("egypt_holidays").select("holiday_date, name_ar"),
    auth.supabase.from("industrial_chambers").select("chamber_name_ar, keywords"),
  ]);

  if (companyRes.error || !companyRes.data) {
    return { error: "الشركة غير موجودة أو غير تابعة لمكتبك." };
  }

  const company = companyRes.data as unknown as CompanyRecord;
  const oldPartners = (partnersRes.data || []) as unknown as PartnerRecord[];
  if (d.calling_manager_id && !oldPartners.some((partner) => partner.id === d.calling_manager_id)) {
    return { error: "رئيس الاجتماع غير تابع للشركة المختارة." };
  }
  const newPartners = (
    (d.amendments.modify_shares || d.amendments.modify_management || d.amendments.capital_increase) && d.new_partners?.length
      ? d.new_partners
      : oldPartners
  ) as PartnerRecord[];
  const storedFirmFixedData = (firmRes.data?.fixed_data || {}) as FirmFixedData;
  const firmFixedData: FirmFixedData = {
    ...storedFirmFixedData,
    firm_name: firmRes.data?.name || "",
    firm_address: firmRes.data?.address || "",
    secretary: d.assembly_roles?.secretary !== undefined ? d.assembly_roles.secretary.trim() : storedFirmFixedData.secretary,
    teller1: d.assembly_roles?.teller1 !== undefined ? d.assembly_roles.teller1.trim() : storedFirmFixedData.teller1,
    teller2: d.assembly_roles?.teller2 !== undefined ? d.assembly_roles.teller2.trim() : storedFirmFixedData.teller2,
  };
  const attendingIds = new Set(d.attending_partner_ids ?? oldPartners.map((partner) => partner.id));
  const attendingPartners = oldPartners.filter((partner) => attendingIds.has(partner.id));
  const totalShares = oldPartners.reduce((sum, partner) => sum + partner.shares, 0);
  const attendingShares = attendingPartners.reduce((sum, partner) => sum + partner.shares, 0);
  const attendingSharesPercentage = d.attending_partner_ids
    ? totalShares > 0
      ? Math.round((attendingShares / totalShares) * 10000) / 100
      : oldPartners.length > 0
        ? Math.round((attendingPartners.length / oldPartners.length) * 10000) / 100
        : 0
    : d.attending_shares_percentage;
  const fullCapitalAttendance = totalShares > 0 && attendingShares >= totalShares;
  const meetingCompany = company.company_type === "llc" || company.company_type === "jsc";
  if (d.is_100_percent_waiver && !fullCapitalAttendance) {
    return { error: "لا يمكن التنازل عن مواعيد الدعوة دون حضور كامل رأس المال." };
  }
  const waiverApplied = meetingCompany && fullCapitalAttendance;
  const approvingIds = new Set(d.approving_partner_ids ?? (
    d.approval_shares_percentage >= 100 ? attendingPartners.map((partner) => partner.id) : []
  ));
  if (d.approving_partner_ids?.some((id) => !oldPartners.some((partner) => partner.id === id))) {
    return { error: "أحد الشركاء الموافقين غير تابع للشركة المختارة." };
  }
  if ([...approvingIds].some((id) => !attendingIds.has(id))) {
    return { error: "لا يمكن احتساب موافقة شريك غير حاضر في الجمعية." };
  }
  const approvingPartners = oldPartners.filter((partner) => approvingIds.has(partner.id));
  const approvingShares = approvingPartners.reduce((sum, partner) => sum + partner.shares, 0);
  const approvalShareDenominator = company.company_type === "jsc" ? attendingShares : totalShares;
  const approvalSharesPercentage = d.approving_partner_ids
    ? approvalShareDenominator > 0
      ? Math.round((approvingShares / approvalShareDenominator) * 10000) / 100
      : (company.company_type === "jsc" ? attendingPartners.length : oldPartners.length) > 0
        ? Math.round((approvingPartners.length / (company.company_type === "jsc" ? attendingPartners.length : oldPartners.length)) * 10000) / 100
        : 0
    : d.approval_shares_percentage;

  const assemblyInput: AssemblyInput = {
    company,
    firmFixedData,
    assembly_type: d.assembly_type,
    fiscal_year: d.fiscal_year,
    user_confirmed: d.user_confirmed,
    assembly_date: d.assembly_date,
    assembly_time: d.assembly_time,
    assembly_location: d.assembly_location,
    meeting_number: d.meeting_number,
    invitation_date: d.invitation_date || undefined,
    is_100_percent_waiver: waiverApplied,
    is_blank_template: d.is_blank_template,
    include_incorporation_pack: d.include_incorporation_pack,
    amendments: d.amendments,
    old_partners: oldPartners,
    new_partners: newPartners,
    custom_transfers: d.custom_transfers,
    attending_partners: attendingPartners,
    calling_manager_id: d.calling_manager_id,
    voting_summary: {
      attending_partners_count: attendingPartners.length,
      total_partners_count: oldPartners.length,
      attending_shares_percentage: attendingSharesPercentage,
      approval_shares_percentage: approvalSharesPercentage,
      quorum_met: company.company_type === "opc" || (company.company_type === "llc"
        ? attendingPartners.length > oldPartners.length / 2 && attendingSharesPercentage >= 75
        : attendingSharesPercentage >= (d.meeting_number === 1 ? 50 : 25)),
    },
  };

  const report = validateAssemblyCompliance(assemblyInput, {
    holidays: (holidaysRes.data || []).map((h) => ({ date: h.holiday_date, name_ar: h.name_ar })),
    chambers: (chambersRes.data || []).map((c) => ({ chamber_name_ar: c.chamber_name_ar, keywords: c.keywords as string[] })),
    approvingPartners,
  });

  if (!report.isValid) {
    return { error: "توجد أخطاء قانونية مانعة في البيانات. يرجى تصحيحها أولاً.", report };
  }

  const { data: assemblyRow, error: asmErr } = await auth.supabase
    .from("assemblies")
    .insert({
      company_id: company.id,
      firm_id: auth.profile.firm_id,
      created_by: auth.user.id,
      assembly_type: d.assembly_type,
      user_confirmed: d.user_confirmed,
      assembly_date: d.assembly_date,
      assembly_time: d.assembly_time,
      assembly_location: d.assembly_location || null,
      calling_manager_id: d.calling_manager_id || null,
      meeting_number: d.meeting_number,
      invitation_date: d.invitation_date || null,
      is_100_percent_waiver: waiverApplied,
      is_blank_template: d.is_blank_template,
      include_incorporation_pack: d.include_incorporation_pack,
      amendments: d.amendments,
      old_partners_snapshot: oldPartners,
      new_partners_snapshot: newPartners,
      voting_summary: assemblyInput.voting_summary,
      validation_warnings: report.issues,
      status: "generated",
    })
    .select("id")
    .single();

  if (asmErr || !assemblyRow) {
    return { error: asmErr?.message || "تعذر حفظ سجل الجمعية." };
  }

  const { zipBuffer, zipFileName, files } = await generateAssemblyDocumentsBundle(assemblyInput, report);
  const encrypted = encryptBuffer(zipBuffer);
  const r2Key = `${auth.profile.firm_id}/${assemblyRow.id}/${Date.now()}_bundle.enc`;

  await uploadEncryptedObject(r2Key, encrypted.ciphertext);

  const { data: docRow, error: docErr } = await auth.supabase
    .from("documents")
    .insert({
      assembly_id: assemblyRow.id,
      firm_id: auth.profile.firm_id,
      doc_type: "zip_bundle",
      file_name: zipFileName,
      r2_object_key: r2Key,
      encryption_iv: encrypted.ivBase64,
      encryption_auth_tag: encrypted.authTagBase64,
      file_size_bytes: zipBuffer.length,
      generated_by: auth.user.id,
    })
    .select("id")
    .single();

  if (docErr || !docRow) {
    return { error: docErr?.message || "تعذر تسجيل المستند المشفر." };
  }

  await recordAuditLog({
    supabase: auth.supabase,
    firmId: auth.profile.firm_id,
    userId: auth.user.id,
    action: "GENERATE_DOCS",
    entityType: "assembly",
    entityId: assemblyRow.id,
    details: { docs_count: files.length, document_id: docRow.id, company_type: company.company_type },
  });

  revalidatePath("/assemblies");
  return { success: true, documentId: docRow.id, docsCount: files.length, report };
}

export async function approveAndSyncAssemblyAction(assemblyId: string) {
  const auth = await getAuthenticatedContext();
  if (!auth) return { error: "غير مصرح. يرجى تسجيل الدخول." };

  const parsedId = z.string().uuid().safeParse(assemblyId);
  if (!parsedId.success) return { error: "رقم الجمعية غير صالح." };

  const { data: assembly, error: assemblyError } = await auth.supabase
    .from("assemblies")
    .select("id, company_id, firm_id, amendments, new_partners_snapshot, synced_to_company_at")
    .eq("id", parsedId.data)
    .eq("firm_id", auth.profile.firm_id)
    .maybeSingle();

  if (assemblyError) {
    return { error: isPhase2MigrationMissing(assemblyError) ? PHASE2_MIGRATION_MESSAGE : assemblyError.message };
  }
  if (!assembly) return { error: "الجمعية غير موجودة أو غير تابعة لمكتبك." };
  if (assembly.synced_to_company_at) {
    return { error: "تم ترحيل وتحديث بيانات الشركة من هذه الجمعية مسبقاً." };
  }

  const { data: company, error: companyError } = await auth.supabase
    .from("companies")
    .select("id, name_ar, address, capital, total_shares, share_value, purpose_text, current_auditor")
    .eq("id", assembly.company_id)
    .eq("firm_id", auth.profile.firm_id)
    .maybeSingle();

  if (companyError) return { error: companyError.message };
  if (!company) return { error: "الشركة المرتبطة بالجمعية غير موجودة أو غير تابعة لمكتبك." };

  const amendmentsResult = StoredAmendmentsSchema.safeParse(assembly.amendments || {});
  if (!amendmentsResult.success) return { error: "بيانات التعديلات المحفوظة في الجمعية غير صالحة." };
  const amendments = amendmentsResult.data;
  const amendmentTypes: Array<{ type: string; label: string }> = [];
  const addAmendment = (type: string, label: string) => amendmentTypes.push({ type, label });
  if (
    amendments.legal_form_transformation ||
    amendments.change_nationality ||
    amendments.increase_obligations ||
    amendments.dissolution_or_merger
  ) {
    return { error: "تتضمن الجمعية تعديلاً لا يمكن ترحيله آلياً إلى أعمدة سجل الشركة الحالية." };
  }
  if (amendments.has_in_kind_shares && !amendments.capital_increase) {
    return { error: "لا توجد بيانات زيادة رأس مال مرتبطة بالحصة العينية لترحيلها." };
  }

  if (amendments.modify_name) {
    const name = amendments.new_name_ar?.trim();
    if (!name) return { error: "تعذر ترحيل تعديل اسم الشركة لعدم وجود الاسم الجديد." };
  }
  if (amendments.modify_address) {
    const address = amendments.new_address?.trim();
    if (!address) return { error: "تعذر ترحيل تعديل المركز الرئيسي لعدم وجود العنوان الجديد." };
  }
  if (amendments.modify_purpose) {
    const purpose = amendments.new_purpose_text?.trim();
    if (!purpose) return { error: "تعذر ترحيل تعديل غرض الشركة لعدم وجود الغرض الجديد." };
  }
  if (amendments.modify_auditor) {
    const auditor = amendments.new_auditor?.trim();
    if (!auditor) return { error: "تعذر ترحيل تعديل مراقب الحسابات لعدم وجود الاسم الجديد." };
  }
  if (!amendments.capital_increase && amendments.capital_modification) {
    return { error: "لا توجد بيانات زيادة/تخفيض رأس المال المعتمدة لترحيلها إلى سجل الشركة." };
  }

  for (const [type, label] of ANNOTATION_LABELS) {
    if (amendments[type] === true) addAmendment(String(type), label);
  }
  if (amendments.capital_increase && !amendments.capital_modification) {
    addAmendment("capital_increase", "زيادة رأس المال");
  }
  if (amendments.legal_form_transformation) {
    return { error: "يلزم تحديد الشكل القانوني الناتج قبل ترحيل التحول إلى سجل الشركة." };
  }

  const syncPartners = Boolean(
    amendments.modify_shares || amendments.modify_management || amendments.capital_increase
  );
  if (syncPartners) {
    const snapshotResult = z.array(PartnerSnapshotSchema).safeParse(assembly.new_partners_snapshot || []);
    if (!snapshotResult.success || snapshotResult.data.length === 0) {
      return { error: "تعذر ترحيل هيكل الشركاء؛ لقطة الشركاء بعد التعديل غير مكتملة." };
    }

    const newPartners = snapshotResult.data;
    const totalSnapshotShares = newPartners.reduce((sum, partner) => sum + partner.shares, 0);
    const expectedShares = amendments.capital_increase?.new_share_count ?? Number(company.total_shares);
    if (!Number.isSafeInteger(totalSnapshotShares) || totalSnapshotShares !== expectedShares) {
      return { error: "مجموع حصص الشركاء بعد التعديل لا يساوي إجمالي الحصص/الأسهم المعتمد." };
    }

    if (amendments.capital_increase) {
      const { new_capital: capital, new_share_count: shares, new_share_value: shareValue } = amendments.capital_increase;
      const capitalPiasters = Math.round(capital * 100);
      const shareValuePiasters = Math.round(shareValue * 100);
      if (
        !Number.isSafeInteger(totalSnapshotShares) ||
        totalSnapshotShares !== shares ||
        Math.abs(capital * 100 - capitalPiasters) > 1e-8 ||
        Math.abs(shareValue * 100 - shareValuePiasters) > 1e-8 ||
        !Number.isSafeInteger(capitalPiasters) ||
        !Number.isSafeInteger(shareValuePiasters) ||
        BigInt(shares) * BigInt(shareValuePiasters) !== BigInt(capitalPiasters)
      ) {
        return { error: "بيانات زيادة رأس المال أو توزيع الحصص لا تتطابق؛ لم يتم تحديث الشركة." };
      }
    }
  }

  if (amendmentTypes.length === 0) {
    return { error: "لا توجد تعديلات مسجلة قابلة للاعتماد والترحيل من هذه الجمعية." };
  }

  const { data: syncResult, error: syncError } = await auth.supabase.rpc("approve_and_sync_assembly", {
    p_assembly_id: parsedId.data,
  });

  if (syncError) {
    return { error: isPhase2MigrationMissing(syncError) ? PHASE2_MIGRATION_MESSAGE : syncError.message };
  }

  const result = syncResult as { already_synced?: boolean; annotation_id?: string } | null;
  if (result?.already_synced) {
    return { error: "تم ترحيل وتحديث بيانات الشركة من هذه الجمعية مسبقاً." };
  }
  if (!result?.annotation_id) return { error: "لم يُرجع النظام رقم التأشيرة بعد الترحيل." };

  await recordAuditLog({
    supabase: auth.supabase,
    firmId: auth.profile.firm_id,
    userId: auth.user.id,
    action: "ASSEMBLY_APPROVED_AND_SYNCED",
    entityType: "assembly",
    entityId: parsedId.data,
    details: { company_id: assembly.company_id, annotation_id: result.annotation_id },
  });

  revalidatePath("/companies");
  revalidatePath("/assemblies");
  return { success: true, annotationId: result.annotation_id };
}

export async function shareDocumentByEmailAction(documentId: string, recipientEmail: string) {
  const auth = await getAuthenticatedContext();
  if (!auth) return { error: "غير مصرح." };

  const rl = await checkRateLimit("email", `${auth.profile.firm_id}:${auth.user.id}`);
  if (!rl.success) return { error: "تجاوزت الحد المسموح لإرسال الإيميلات." };

  const emailCheck = z.string().email().safeParse(recipientEmail);
  if (!emailCheck.success) return { error: "البريد الإلكتروني غير صحيح." };

  const { data: doc } = await auth.supabase
    .from("documents")
    .select("id, file_name")
    .eq("id", documentId)
    .single();

  if (!doc) return { error: "المستند غير موجود." };

  const { data: firm } = await auth.supabase.from("firms").select("name").eq("id", auth.profile.firm_id).single();

  const { rawToken, tokenHash } = generateSecureShareToken();
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();

  const { error: tokErr } = await auth.supabase.from("download_tokens").insert({
    document_id: doc.id,
    firm_id: auth.profile.firm_id,
    token_hash: tokenHash,
    recipient_email: emailCheck.data,
    expires_at: expiresAt,
    max_downloads: 3,
    created_by: auth.user.id,
  });

  if (tokErr) return { error: "تعذر إنشاء رابط التحميل المؤقت." };

  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/+$/, "");
  const downloadUrl = `${appUrl}/api/share/${rawToken}`;

  const mailRes = await sendSecureDownloadLinkEmail({
    to: emailCheck.data,
    firmName: firm?.name || "مكتب المحاماة",
    companyName: doc.file_name,
    downloadUrl,
    expiresInMinutes: 30,
  });

  if (!mailRes.ok) return { error: mailRes.error || "فشل إرسال الإيميل." };

  await recordAuditLog({
    supabase: auth.supabase,
    firmId: auth.profile.firm_id,
    userId: auth.user.id,
    action: "SHARE_LINK_CREATED",
    entityType: "document",
    entityId: doc.id,
    details: { recipient_email: emailCheck.data, expires_at: expiresAt },
  });

  return { success: true };
}
