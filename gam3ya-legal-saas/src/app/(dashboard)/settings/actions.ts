"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getAuthenticatedContext } from "@/lib/supabase/server";
import { recordAuditLog } from "@/lib/security/audit";

const FirmSettingsSchema = z.object({
  secretary: z.string().default(""),
  teller1: z.string().default(""),
  teller2: z.string().default(""),
  delegates: z.string().default(""),
  default_new_auditor: z.string().default(""),
  security_agent: z.string().default(""),
  lawyer_names: z.string().default(""),
  lawyer_bar_card_numbers: z.string().default(""),
  lawyer_addresses: z.string().default(""),
});

export async function updateFirmConstantsAction(formData: FormData) {
  const auth = await getAuthenticatedContext();
  if (!auth || auth.profile.role !== "owner") {
    return;
  }

  const parsed = FirmSettingsSchema.safeParse({
    secretary: formData.get("secretary") || "",
    teller1: formData.get("teller1") || "",
    teller2: formData.get("teller2") || "",
    delegates: formData.get("delegates") || "",
    default_new_auditor: formData.get("default_new_auditor") || "",
    security_agent: formData.get("security_agent") || "",
    lawyer_names: formData.get("lawyer_names") || "",
    lawyer_bar_card_numbers: formData.get("lawyer_bar_card_numbers") || "",
    lawyer_addresses: formData.get("lawyer_addresses") || "",
  });

  if (!parsed.success) return;

  await auth.supabase
    .from("firms")
    .update({ fixed_data: parsed.data })
    .eq("id", auth.profile.firm_id);

  await recordAuditLog({
    supabase: auth.supabase,
    firmId: auth.profile.firm_id,
    userId: auth.user.id,
    action: "FIRM_SETTINGS_UPDATED",
    entityType: "firm",
    entityId: auth.profile.firm_id,
  });

  revalidatePath("/settings");
}
