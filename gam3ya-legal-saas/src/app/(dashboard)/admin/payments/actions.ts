"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getAuthenticatedContext, createServiceRoleClient } from "@/lib/supabase/server";

const TxIdSchema = z.string().uuid();

export async function approveDirectPaymentAction(formData: FormData) {
  const auth = await getAuthenticatedContext();
  if (!auth) redirect("/login");
  if (!auth.isAdmin) redirect("/dashboard");

  const parsed = TxIdSchema.safeParse(formData.get("tx_id"));
  if (!parsed.success) return;

  const adminClient = createServiceRoleClient();
  await adminClient.rpc("activate_subscription_for_tx", {
    p_tx_id: parsed.data,
    p_external_tx_id: null,
    p_reviewer_id: auth.user.id,
  });

  revalidatePath("/admin/payments");
}

export async function rejectDirectPaymentAction(formData: FormData) {
  const auth = await getAuthenticatedContext();
  if (!auth) redirect("/login");
  if (!auth.isAdmin) redirect("/dashboard");

  const parsed = TxIdSchema.safeParse(formData.get("tx_id"));
  if (!parsed.success) return;

  await auth.supabase
    .from("payment_transactions")
    .update({ status: "rejected", reviewed_by: auth.user.id, reviewed_at: new Date().toISOString() })
    .eq("id", parsed.data);

  revalidatePath("/admin/payments");
}
