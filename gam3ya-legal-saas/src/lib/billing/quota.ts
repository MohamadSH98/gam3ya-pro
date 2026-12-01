import type { SupabaseClient } from "@supabase/supabase-js";
import { ENABLE_BILLING_UI } from "@/lib/config/features";

export interface QuotaCheckResult {
  allowed: boolean;
  reason?: string;
  planName: string;
  planId: string | null;
  usedThisMonth: number;
  maxAllowed: number | null;
  status: string;
  currentPeriodEnd: string | null;
  remainingDays: number;
}

export async function checkFirmAssemblyQuota(
  supabase: SupabaseClient,
  firmId: string
): Promise<QuotaCheckResult> {
  if (!ENABLE_BILLING_UI) {
    return {
      allowed: true,
      planName: "غير محدود",
      planId: null,
      usedThisMonth: 0,
      maxAllowed: null,
      status: "active",
      currentPeriodEnd: null,
      remainingDays: 0,
    };
  }

  const { data: sub } = await supabase
    .from("subscriptions")
    .select("plan_id, status, current_period_end, plan:subscription_plans(name_ar, max_companies_per_month)")
    .eq("firm_id", firmId)
    .single();

  if (!sub) {
    return {
      allowed: false,
      reason: "لا يوجد اشتراك نشط لهذا المكتب. يرجى تفعيل باقة اشتراك من صفحة الاشتراكات.",
      planName: "غير مشترك",
      planId: null,
      usedThisMonth: 0,
      maxAllowed: 0,
      status: "expired",
      currentPeriodEnd: null,
      remainingDays: 0,
    };
  }

  const plan = Array.isArray(sub.plan) ? sub.plan[0] : sub.plan;
  const planName = sub.plan_id === "launch_free_3m"
    ? "باقة الإطلاق المجانية (3 أشهر)"
    : plan?.name_ar ?? "باقة المكتب";
  const planId = sub.plan_id ?? null;
  const maxAllowed: number | null = plan?.max_companies_per_month ?? null;
  const now = new Date();
  const periodEnd = new Date(sub.current_period_end);
  const remainingDays = Number.isFinite(periodEnd.getTime())
    ? Math.max(0, Math.ceil((periodEnd.getTime() - now.getTime()) / (24 * 60 * 60 * 1000)))
    : 0;

  if (!["trialing", "active"].includes(sub.status) || periodEnd < now) {
    return {
      allowed: false,
      reason: "انتهت صلاحية اشتراكك الشهري. يرجى تجديد الباقة للاستمرار في توليد المستندات.",
      planName,
      planId,
      usedThisMonth: 0,
      maxAllowed,
      status: "expired",
      currentPeriodEnd: sub.current_period_end,
      remainingDays,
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
      planId,
      usedThisMonth,
      maxAllowed,
      status: sub.status,
      currentPeriodEnd: sub.current_period_end,
      remainingDays,
    };
  }

  return {
    allowed: true,
    planName,
    planId,
    usedThisMonth,
    maxAllowed,
    status: sub.status,
    currentPeriodEnd: sub.current_period_end,
    remainingDays,
  };
}
