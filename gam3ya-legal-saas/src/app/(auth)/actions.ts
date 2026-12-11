"use server";

import { redirect } from "next/navigation";
import { cookies, headers } from "next/headers";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/security/rate-limit";

const LoginSchema = z.object({
  email: z.string().email("يرجى إدخال بريد إلكتروني صحيح"),
  password: z.string().min(8, "كلمة المرور يجب ألا تقل عن 8 أحرف"),
});

const RegisterSchema = z.object({
  firm_name: z.string().min(3, "يرجى إدخال اسم المكتب القانوني"),
  owner_name: z.string().min(3, "يرجى إدخال اسم المحامي المسؤول"),
  phone: z.string().min(8, "رقم الموبايل مطلوب (8 أرقام على الأقل)"),
  governorate: z.string().min(2, "اختيار المحافظة مطلوب"),
  office_address: z.string().optional(),
  email: z.string().email("يرجى إدخال بريد إلكتروني صحيح"),
  password: z.string().min(10, "كلمة المرور يجب ألا تقل عن 10 أحرف لحماية بيانات المكتب"),
  confirm_password: z.string().optional(),
});

export async function loginAction(_prev: { error?: string } | null, formData: FormData) {
  const hdrs = await headers();
  const ip = hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const rl = await checkRateLimit("auth", `login:${ip}`);
  if (!rl.success) {
    return { error: "تم تجاوز محاولات تسجيل الدخول المسموحة. يرجى الانتظار 15 دقيقة." };
  }

  const parsed = LoginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "بيانات الدخول غير صالحة" };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    return { error: "البريد الإلكتروني أو كلمة المرور غير صحيحة." };
  }

  redirect("/dashboard");
}

export async function registerFirmAction(_prev: { error?: string } | null, formData: FormData) {
  const hdrs = await headers();
  const ip = hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const rl = await checkRateLimit("auth", `register:${ip}`);
  if (!rl.success) {
    return { error: "محاولات تسجيل كثيرة. يرجى المحاولة لاحقاً." };
  }

  const parsed = RegisterSchema.safeParse({
    firm_name: formData.get("firm_name"),
    owner_name: formData.get("owner_name"),
    phone: formData.get("phone"),
    governorate: formData.get("governorate"),
    office_address: formData.get("office_address") || undefined,
    email: formData.get("email"),
    password: formData.get("password"),
    confirm_password: formData.get("confirm_password") || undefined,
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "يرجى استيفاء البيانات المطلوبة" };
  }
  if (parsed.data.confirm_password !== undefined && parsed.data.confirm_password !== parsed.data.password) {
    return { error: "كلمة المرور وتأكيد كلمة المرور غير متطابقين." };
  }

  const supabase = await createClient();
  const { error: signUpErr } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (signUpErr) {
    return { error: signUpErr.message };
  }

  const { data: newFirmId, error: rpcErr } = await supabase.rpc("register_new_firm", {
    p_firm_name: parsed.data.firm_name,
    p_owner_name: parsed.data.owner_name,
    p_phone: parsed.data.phone ?? null,
  });

  if (rpcErr) {
    return { error: "تم إنشاء الحساب ولكن تعذر ربط المكتب. تأكد من تعطيل تأكيد البريد أو تأكيد بريدك ثم سجل الدخول." };
  }

  if (newFirmId) {
    await supabase
      .from("firms")
      .update({
        governorate: parsed.data.governorate,
        address: parsed.data.office_address || null,
      })
      .eq("id", newFirmId);
  }

  redirect("/dashboard");
}

export async function logoutAction() {
  const supabase = await createClient();
  const cookieStore = await cookies();
  const authCookieNames = cookieStore
    .getAll()
    .filter(({ name }) => name.startsWith("sb-"))
    .map(({ name }) => name);

  try {
    const { error } = await supabase.auth.signOut();
    if (error) {
      console.error("[auth.logout] Supabase sign-out failed", {
        message: error.message,
        details: "details" in error ? error.details : undefined,
        code: "code" in error ? error.code : undefined,
      });
    }
  } catch (error) {
    console.error("[auth.logout] Supabase sign-out threw", {
      message: error instanceof Error ? error.message : String(error),
    });
  } finally {
    authCookieNames.forEach((name) => cookieStore.delete(name));
  }

  redirect("/login");
}
