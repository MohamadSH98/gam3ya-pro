"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { provisionWorkspace } from "@/lib/supabase/provision-workspace";

const SetupSchema = z.object({
  firm_name: z.string().trim().min(2, "يرجى إدخال اسم المكتب القانوني").max(200),
  full_name: z.string().trim().min(2, "يرجى إدخال الاسم الكامل").max(200),
});

export async function createWorkspaceAction(
  _previousState: { error?: string } | null,
  formData: FormData,
) {
  const parsed = SetupSchema.safeParse({
    firm_name: formData.get("firm_name"),
    full_name: formData.get("full_name"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "يرجى التحقق من البيانات المدخلة." };
  }

  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return { error: "انتهت جلسة تسجيل الدخول. يرجى تسجيل الدخول مرة أخرى ثم المحاولة." };
  }

  let provisionError: string | null;
  try {
    provisionError = await provisionWorkspace({
      userId: user.id,
      email: user.email ?? "",
      firmName: parsed.data.firm_name,
      fullName: parsed.data.full_name,
    });
  } catch (error) {
    console.error("[onboarding] Provisioning threw", {
      message: error instanceof Error ? error.message : String(error),
      details: error && typeof error === "object" && "details" in error ? error.details : undefined,
      code: error && typeof error === "object" && "code" in error ? error.code : undefined,
    });
    return {
      error: `حدث خطأ غير متوقع أثناء إعداد مساحة المكتب: ${error instanceof Error ? error.message : String(error)}`,
    };
  }

  if (provisionError) {
    return { error: provisionError };
  }

  redirect("/dashboard");
}
