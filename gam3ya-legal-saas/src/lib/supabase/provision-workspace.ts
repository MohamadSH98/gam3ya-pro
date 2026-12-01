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

async function removeCreatedFirm(admin: AdminClient, firmId: string) {
  const { error } = await admin.from("firms").delete().eq("id", firmId);
  if (error) {
    logDatabaseError("cleanup_firm", error);
  }
}

async function ensureTrialSubscription(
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

  const { data: trialPlan, error: planError } = await admin
    .from("subscription_plans")
    .select("id")
    .eq("id", "trial")
    .maybeSingle();

  if (planError) {
    logDatabaseError("trial_plan_lookup", planError);
    return explainDatabaseError("التحقق من الباقة التجريبية", planError);
  }
  if (!trialPlan) {
    return "تعذر إنشاء الاشتراك: لم يتم العثور على باقة trial في جدول subscription_plans. تحقق من تشغيل بيانات الباقات الأولية في schema.sql.";
  }

  const { error: insertError } = await admin.from("subscriptions").insert({
    firm_id: firmId,
    plan_id: trialPlan.id,
    status: "trialing",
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

  return explainDatabaseError("إنشاء الاشتراك التجريبي", insertError);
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

    return ensureTrialSubscription(admin, existingFirm.id);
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

  const subscriptionError = await ensureTrialSubscription(admin, firm.id);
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
        return ensureTrialSubscription(admin, concurrentUser.firm_id);
      }
    }

    return explainDatabaseError("إنشاء ملف المستخدم", userInsertError);
  }

  return null;
}
