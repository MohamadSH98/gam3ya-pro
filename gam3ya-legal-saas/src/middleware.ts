import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PUBLIC_PATHS = ["/login", "/register", "/knowledge", "/services", "/api/share", "/api/webhooks"];

function clearAuthCookies(response: NextResponse, request: NextRequest) {
  request.cookies.getAll()
    .filter(({ name }) => name.startsWith("sb-"))
    .forEach(({ name }) => response.cookies.set(name, "", { path: "/", maxAge: 0 }));
}

function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || "";
  if (!url || !key) return false;
  if (url.includes("your-project") || key.includes("your-supabase")) return false;
  return url.startsWith("https://");
}

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const isPublic = pathname === "/" || PUBLIC_PATHS.some((p) => pathname.startsWith(p));

  if (!isSupabaseConfigured()) {
    if (pathname.startsWith("/demo") || pathname.startsWith("/api/demo")) {
      return new NextResponse(null, { status: 404 });
    }
    const demoUrl = request.nextUrl.clone();
    demoUrl.pathname = "/demo";
    return NextResponse.redirect(demoUrl);
  }

  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: { name: string; value: string; options?: CookieOptions }[]) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const { data: { user }, error: authError } = await supabase.auth.getUser();

  let hasValidProfile = false;
  if (user && !authError && (pathname === "/login" || pathname === "/register")) {
    const { data: profile } = await supabase
      .from("users")
      .select("firm_id, is_active")
      .eq("id", user.id)
      .maybeSingle();

    if (profile?.is_active) {
      const { data: firm } = await supabase
        .from("firms")
        .select("id")
        .eq("id", profile.firm_id)
        .maybeSingle();
      hasValidProfile = Boolean(firm);
    }
  }

  if ((!user || authError) && !isPublic) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    const response = NextResponse.redirect(loginUrl);
    if (authError) clearAuthCookies(response, request);
    return response;
  }

  if (hasValidProfile) {
    const dashUrl = request.nextUrl.clone();
    dashUrl.pathname = "/dashboard";
    return NextResponse.redirect(dashUrl);
  }

  if (authError) clearAuthCookies(supabaseResponse, request);
  return supabaseResponse;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};