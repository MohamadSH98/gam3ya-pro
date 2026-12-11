import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { createClient as createSupabaseJsClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { ENABLE_BILLING_UI } from "@/lib/config/features";

export function createServiceRoleClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("SUPABASE_SERVICE_ROLE_MISSING");
  }
  return createSupabaseJsClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet: { name: string; value: string; options?: CookieOptions }[]) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Safe to ignore when called from Server Component
          }
        },
      },
    }
  );
}

export async function getAuthenticatedContext() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) {
    return null;
  }

  const { data: adminEntry, error: adminLookupError } = await supabase
    .from("platform_admins")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (adminLookupError) {
    console.error("[auth] Platform admin membership lookup failed", adminLookupError);
  }

  const { data: profile } = await supabase
    .from("users")
    .select("id, firm_id, full_name, email, role, is_active")
    .eq("id", user.id)
    .single();

  if (!profile || !profile.is_active) {
    return null;
  }

  const { data: firm } = await supabase
    .from("firms")
    .select("id")
    .eq("id", profile.firm_id)
    .maybeSingle();

  if (!firm) {
    return null;
  }

  if (ENABLE_BILLING_UI) {
    const { data: subscription } = await supabase
      .from("subscriptions")
      .select("id")
      .eq("firm_id", profile.firm_id)
      .maybeSingle();

    if (!subscription) {
      return null;
    }
  }

  return { supabase, user, profile, isAdmin: Boolean(adminEntry && !adminLookupError) };
}