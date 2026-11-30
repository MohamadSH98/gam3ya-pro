import type { SupabaseClient } from "@supabase/supabase-js";

export interface QuotaCheckResult {
  allowed: boolean;
  reason?: string;
  planName: string;
  usedThisMonth: number;
  maxAllowed: number | null;
  status: string;
}

export async function checkFirmAssemblyQuota(
  supabase: SupabaseClient,
  firmId: string
): Promise<QuotaCheckResult> {
  const { data: sub } = await supabase
    .from("subscriptions")
    .select("status, current_period_end, plan:subscription_plans(name_ar, max_companies_per_month)")
    .eq("firm_id", firmId)
    .single();

  if (!sub) {
    return {
      allowed: false,
      reason: "لا يوجد اشتراك نشط لهذا المكتب. يرجى تفعيل باقة اشتراك من صفحة الاشتراكات.",
      planName: "غير مشترك",
      usedThisMonth: 0,
      maxAllowed: 0,
      status: "expired",
    };
  }

  const plan = Array.isArray(sub.plan) ? sub.plan[0] : sub.plan;
  const planName = plan?.name_ar ?? "باقة المكتب";
  const maxAllowed: number | null = plan?.max_companies_per_month ?? null;
  const now = new Date();
  const periodEnd = new Date(sub.current_period_end);

  if (!["trialing", "active"].includes(sub.status) || periodEnd < now) {
    return {
      allowed: false,
      reason: "انتهت صلاحية اشتراكك الشهري. يرجى تجديد الباقة للاستمرار في توليد المستندات.",
      planName,
      usedThisMonth: 0,
      maxAllowed,
      status: "expired",
    };
  }

  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  const { count } = await supabase
    .from("assemblies")
    .select("id", { count: "exact", head: true })
    .eq("firm_id", firmId)
    .gte("created_at", monthStart);

  const usedThisMonth = count ?? 0;

  if (maxAllowed !== null && usedThisMonth >= maxAllowed) {
    return {
      allowed: false,
      reason: `وصلت للحد الأقصى الشهري في باقتك (${usedThisMonth}/${maxAllowed} جمعيات). يرجى ترقية الباقة.`,
      planName,
      usedThisMonth,
      maxAllowed,
      status: sub.status,
    };
  }

  return {
    allowed: true,
    planName,
    usedThisMonth,
    maxAllowed,
    status: sub.status,
  };
}
