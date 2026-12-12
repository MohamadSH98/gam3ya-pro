import { createClient, type SupabaseClient } from "@supabase/supabase-js";

type AdminClient = SupabaseClient<any, "public", "public", any, any>;

type ProvisionWorkspaceInput = {
  userId: string;
  email: string;
  firmName: string;
  fullName: string;
};

type DatabaseError = {
  message: string;
  details?: string | null;
  code?: string;
};

const DEFAULT_SUBSCRIPTION_PLANS = [
  {
    id: "launch_free_3m",
    name_ar: "باقة الإطلاق المجانية (3 أشهر)",
    price_egp_monthly: 0,
    price_egp_yearly: 0,
    max_companies_per_month: null,
    max_users: 20,
    ocr_enabled: true,
    features: [
      "وصول غير محدود إلى إدارة الشركات وكتابة الجمعيات العامة",
      "قراءة المستندات بالذكاء الاصطناعي دون حدود",
      "كافة خصائص المنصة مجاناً لمدة 90 يوماً",
    ],
  },
  {
    id: "trial",
    name_ar: "الباقة التجريبية (7 أيام)",
    price_egp_monthly: 0,
    price_egp_yearly: 0,
    max_companies_per_month: 2,
    max_users: 1,
    ocr_enabled: true,
    features: [
      "توليد حتى شركتين",
      "كافة الأشكال القانونية الـ 7",
      "فحص قانوني شامل (تعديلات 2026)",
      "قراءة مستندات بـ Local AI",
    ],
  },
  {
    id: "basic",
    name_ar: "الباقة الأساسية",
    price_egp_monthly: 299,
    price_egp_yearly: 2990,
    max_companies_per_month: 10,
    max_users: 2,
    ocr_enabled: true,
    features: [
      "حتى 10 جمعيات/ملفات شهرياً",
      "كافة النماذج الـ 7 + حزمة التأسيس",
      "دفع عبر إنستاباي / فودافون كاش / ميزة",
      "تشفير AES-256-GCM ومشاركة مؤقتة",
    ],
  },
  {
    id: "pro",
    name_ar: "الباقة المتقدمة",
    price_egp_monthly: 599,
    price_egp_yearly: 5990,
    max_companies_per_month: 30,
    max_users: 5,
    ocr_enabled: true,
    features: [
      "حتى 30 جمعية/ملف شهرياً",
      "حتى 5 محامين وسكرتارية",
      "Local AI OCR مفتوح بالكامل",
      "سجل أمان كامل وتقارير امتثال",
    ],
  },
  {
    id: "enterprise",
    name_ar: "باقة المكاتب الكبرى",
    price_egp_monthly: 999,
    price_egp_yearly: 9990,
    max_companies_per_month: null,
    max_users: 20,
    ocr_enabled: true,
    features: [
      "ملفات وجمعيات غير محدودة",
      "حتى 20 مستخدم بصلاحيات RBAC",
      "دعم فني وأولوية قصوى",
      "دعم استضافة Local AI خاصة",
    ],
  },
];

function logDatabaseError(stage: string, error: DatabaseError) {
  console.error(`[onboarding] ${stage} failed`, {
    message: error.message,
    details: error.details,
    code: error.code,
  });
}

function explainDatabaseError(stage: string, error: DatabaseError) {
  const details = error.details ? ` — ${error.details}` : "";
  const code = error.code ? ` (${error.code})` : "";
  return `تعذر إكمال خطوة ${stage}: ${error.message}${details}${code}`;
}

async function ensureDefaultSubscriptionPlans(admin: AdminClient) {
  const planIds = DEFAULT_SUBSCRIPTION_PLANS.map(({ id }) => id);
  const { data: existingPlans, error: lookupError } = await admin
    .from("subscription_plans")
    .select("id")
    .in("id", planIds);

  if (lookupError) {
    logDatabaseError("subscription_plans_lookup", lookupError);
    return explainDatabaseError("التحقق من باقات الاشتراك", lookupError);
  }

  const existingPlanIds = new Set((existingPlans ?? []).map(({ id }: { id: string }) => id));
  if (planIds.every((id) => existingPlanIds.has(id))) {
    return null;
  }

  const { error: upsertError } = await admin
    .from("subscription_plans")
    .upsert(DEFAULT_SUBSCRIPTION_PLANS, { onConflict: "id" });

  if (upsertError) {
    logDatabaseError("subscription_plans_upsert", upsertError);
    return explainDatabaseError("استعادة باقات الاشتراك الافتراضية", upsertError);
  }

  return null;
}

async function removeCreatedFirm(admin: AdminClient, firmId: string) {
  const { error } = await admin.from("firms").delete().eq("id", firmId);
  if (error) {
    logDatabaseError("cleanup_firm", error);
  }
}

async function ensureLaunchSubscription(
  admin: AdminClient,
  firmId: string,
) {
  const { data: subscription, error: subscriptionError } = await admin
    .from("subscriptions")
    .select("id")
    .eq("firm_id", firmId)
    .maybeSingle();

  if (subscriptionError) {
    logDatabaseError("subscription_lookup", subscriptionError);
    return explainDatabaseError("التحقق من الاشتراك", subscriptionError);
  }
  if (subscription) {
    return null;
  }

  const planSeedError = await ensureDefaultSubscriptionPlans(admin);
  if (planSeedError) {
    return planSeedError;
  }

  const { data: launchPlan, error: launchPlanError } = await admin
    .from("subscription_plans")
    .select("id")
    .eq("id", "launch_free_3m")
    .maybeSingle();

  if (launchPlanError) {
    logDatabaseError("launch_plan_lookup", launchPlanError);
    return explainDatabaseError("التحقق من باقة الإطلاق المجانية", launchPlanError);
  }

  const planId = launchPlan ? "launch_free_3m" : "trial";
  const now = new Date();
  const periodEnd = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);
  const { error: insertError } = await admin.from("subscriptions").insert({
    firm_id: firmId,
    plan_id: planId,
    status: "trialing",
    current_period_start: now.toISOString(),
    current_period_end: periodEnd.toISOString(),
  });

  if (!insertError) {
    return null;
  }

  logDatabaseError("subscription_insert", insertError);
  if (insertError.code === "23505") {
    const { data: concurrentSubscription, error: lookupError } = await admin
      .from("subscriptions")
      .select("id")
      .eq("firm_id", firmId)
      .maybeSingle();
    if (!lookupError && concurrentSubscription) {
      return null;
    }
    if (lookupError) {
      logDatabaseError("subscription_retry_lookup", lookupError);
    }
  }

  return explainDatabaseError("إنشاء اشتراك الإطلاق المجاني", insertError);
}

export async function provisionWorkspace(input: ProvisionWorkspaceInput): Promise<string | null> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!serviceRoleKey) {
    return "إعداد الخادم ناقص: متغير البيئة SUPABASE_SERVICE_ROLE_KEY غير موجود.";
  }
  if (!supabaseUrl) {
    return "إعداد الخادم ناقص: متغير البيئة NEXT_PUBLIC_SUPABASE_URL غير موجود.";
  }
  if (!input.email) {
    return "لا يوجد بريد إلكتروني مرتبط بحسابك، ولا يمكن إنشاء ملف المستخدم المطلوب.";
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: existingUser, error: userLookupError } = await admin
    .from("users")
    .select("id, firm_id, is_active")
    .eq("id", input.userId)
    .maybeSingle();

  if (userLookupError) {
    logDatabaseError("user_lookup", userLookupError);
    return explainDatabaseError("التحقق من ملف المستخدم", userLookupError);
  }

  if (existingUser) {
    if (!existingUser.is_active) {
      return "ملف هذا الحساب غير نشط. يرجى التواصل مع الدعم لإعادة تفعيله.";
    }

    const { data: existingFirm, error: firmLookupError } = await admin
      .from("firms")
      .select("id")
      .eq("id", existingUser.firm_id)
      .maybeSingle();

    if (firmLookupError) {
      logDatabaseError("firm_lookup", firmLookupError);
      return explainDatabaseError("التحقق من المكتب القانوني", firmLookupError);
    }

    if (!existingFirm) {
      return "ملف المستخدم مرتبط بمكتب غير موجود. يمنع مخطط قاعدة البيانات تعديل ارتباط المكتب تلقائياً؛ يرجى إصلاح العلاقة في قاعدة البيانات ثم إعادة المحاولة.";
    }

    return ensureLaunchSubscription(admin, existingFirm.id);
  }

  const { data: firm, error: firmInsertError } = await admin
    .from("firms")
    .insert({ name: input.firmName, email: input.email })
    .select("id")
    .single();

  if (firmInsertError) {
    logDatabaseError("firm_insert", firmInsertError);
    return explainDatabaseError("إنشاء المكتب القانوني", firmInsertError);
  }

  const subscriptionError = await ensureLaunchSubscription(admin, firm.id);
  if (subscriptionError) {
    await removeCreatedFirm(admin, firm.id);
    return subscriptionError;
  }

  const { error: userInsertError } = await admin.from("users").insert({
    id: input.userId,
    firm_id: firm.id,
    full_name: input.fullName,
    email: input.email,
    role: "owner",
    is_active: true,
  });

  if (userInsertError) {
    logDatabaseError("user_insert", userInsertError);
    await removeCreatedFirm(admin, firm.id);

    if (userInsertError.code === "23505") {
      const { data: concurrentUser, error: retryLookupError } = await admin
        .from("users")
        .select("id, firm_id, is_active")
        .eq("id", input.userId)
        .maybeSingle();
      if (retryLookupError) {
        logDatabaseError("user_retry_lookup", retryLookupError);
        return explainDatabaseError("إعادة التحقق من ملف المستخدم", retryLookupError);
      }
      if (concurrentUser?.is_active) {
        return ensureLaunchSubscription(admin, concurrentUser.firm_id);
      }
    }

    return explainDatabaseError("إنشاء ملف المستخدم", userInsertError);
  }

  return null;
}
