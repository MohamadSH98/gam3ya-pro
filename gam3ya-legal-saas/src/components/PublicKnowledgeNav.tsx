"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Briefcase,
  Building2,
  ChevronDown,
  CreditCard,
  Factory,
  FilePlus2,
  FileStack,
  FlaskConical,
  Home,
  Landmark,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  PlusCircle,
  Scale,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import { logoutAction } from "@/app/(auth)/actions";
import { ENABLE_BILLING_UI } from "@/lib/config/features";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

export interface NavUserInfo {
  firmName: string;
  userName: string;
  role: string;
  isAdmin: boolean;
}

const NAV_ITEMS = [
  { href: "/knowledge/incorporation", label: "تأسيس" },
  { href: "/knowledge/assemblies", label: "جمعيات" },
  { href: "/knowledge/activities", label: "الأنشطة والغرف" },
  { href: "/assemblies/new", label: "كتابة الجمعيات", requiresAuthHint: true },
  { href: "/services", label: "خدماتي", badge: "قريباً" },
];

const BILLING_NAV_ITEM = { href: "/billing", label: "الباقة والاشتراك", icon: CreditCard };

const WORKSPACE_QUICK_LINKS = [
  { href: "/dashboard", label: "لوحة التحكم", icon: LayoutDashboard },
  { href: "/companies", label: "شركاتي", icon: Building2 },
  { href: "/assemblies/new", label: "كتابة الجمعيات", icon: PlusCircle },
  { href: "/assemblies", label: "سجل الجمعيات", icon: FileStack },
  { href: "/incorporations", label: "ملفات التأسيس", icon: FilePlus2 },
  BILLING_NAV_ITEM,
  { href: "/settings", label: "ثوابت المكتب والأمان", icon: ShieldCheck },
];

const KB_DRAWER_ITEMS = [
  { href: "/knowledge/incorporation", label: "دليل التأسيس", icon: Scale },
  { href: "/knowledge/assemblies", label: "دليل الجمعيات", icon: BookOpen },
  { href: "/knowledge/activities", label: "الأنشطة والغرف", icon: Factory },
  { href: "/services", label: "خدماتي", badge: "قريباً", icon: Briefcase },
];

const ADMIN_DRAWER_ITEMS = [
  { href: "/admin/payments", label: "مراجعة التحويلات", icon: Landmark },
  { href: "/audit-logs", label: "سجل الأمان", icon: ShieldAlert },
  { href: "/demo", label: "معمل التجربة", icon: FlaskConical },
];

function isWorkspaceLinkActive(pathname: string, href: string) {
  if (href === "/dashboard") return pathname === "/dashboard";
  if (href === "/assemblies") {
    return (
      pathname === "/assemblies" ||
      (pathname.startsWith("/assemblies/") && !pathname.startsWith("/assemblies/new"))
    );
  }
  return pathname === href || pathname.startsWith(href + "/");
}

function formatRoleAr(role?: string) {
  if (!role || role === "owner") return "صاحب المكتب";
  if (role === "lawyer") return "محامٍ";
  return role;
}

export function PublicKnowledgeNav({
  dark: _dark = false,
  initialUser = null,
}: {
  dark?: boolean;
  initialUser?: NavUserInfo | null;
}) {
  const pathname = usePathname();
  const [userInfo, setUserInfo] = useState<NavUserInfo | null>(initialUser);
  const [isLoggedIn, setIsLoggedIn] = useState(Boolean(initialUser));
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (initialUser) {
      setUserInfo(initialUser);
      setIsLoggedIn(true);
    }
  }, [initialUser]);

  useEffect(() => {
    if (initialUser) return;
    let active = true;
    async function checkAuth() {
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!active) return;
        if (!user) {
          setIsLoggedIn(false);
          setUserInfo(null);
          return;
        }
        setIsLoggedIn(true);
        const fallbackName =
          (typeof user.user_metadata?.full_name === "string" && user.user_metadata.full_name.trim()) ||
          user.email?.split("@")[0] ||
          "حساب المكتب";
        let userName = fallbackName;
        let role = "owner";
        let firmName = "مكتب المحاماة";

        const { data: profile } = await supabase
          .from("profiles")
          .select("full_name, role, firm_id")
          .eq("id", user.id)
          .maybeSingle();

        if (profile) {
          if (profile.full_name) userName = profile.full_name;
          if (profile.role) role = profile.role;
          if (profile.firm_id) {
            const { data: firm } = await supabase
              .from("firms")
              .select("name")
              .eq("id", profile.firm_id)
              .maybeSingle();
            if (firm?.name) firmName = firm.name;
          }
        }

        if (active) {
          setUserInfo({
            firmName,
            userName,
            role,
            isAdmin: false,
          });
        }
      } catch {
        if (active) {
          setIsLoggedIn(false);
          setUserInfo(null);
        }
      }
    }
    void checkAuth();
    return () => {
      active = false;
    };
  }, [initialUser]);

  useEffect(() => {
    setMobileOpen(false);
    setUserMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen && !userMenuOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setMobileOpen(false);
        setUserMenuOpen(false);
      }
    }
    function onMouseDown(e: MouseEvent) {
      if (userMenuOpen && userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onMouseDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onMouseDown);
    };
  }, [mobileOpen, userMenuOpen]);

  const isInWorkspace =
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/companies") ||
    pathname.startsWith("/assemblies") ||
    pathname.startsWith("/incorporations") ||
    pathname.startsWith("/settings") ||
    pathname.startsWith("/billing") ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/audit-logs");

  const displayName = userInfo?.userName || "حساب المكتب";
  const displayFirm = userInfo?.firmName || "مكتب المحاماة";
  const roleAr = formatRoleAr(userInfo?.role);
  const avatarLetter = displayName.trim().charAt(0) || "م";

  const dropdownWorkspaceLinks = WORKSPACE_QUICK_LINKS.filter(
    (item) => item.href !== BILLING_NAV_ITEM.href,
  );
  const mobileWorkspaceItems = ENABLE_BILLING_UI
    ? WORKSPACE_QUICK_LINKS
    : WORKSPACE_QUICK_LINKS.filter((item) => item.href !== BILLING_NAV_ITEM.href);
  const mobileAdminItems = userInfo?.isAdmin
    ? [...(!ENABLE_BILLING_UI ? [BILLING_NAV_ITEM] : []), ...ADMIN_DRAWER_ITEMS]
    : [];

  return (
    <>
      <header className="no-print sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 text-slate-900 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/" className="flex min-w-0 items-center gap-2.5 shrink-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 shadow-md shadow-blue-600/20">
              <Scale className="h-4.5 w-4.5 text-white" />
            </div>
            <div className="min-w-0">
              <span className="block text-lg font-extrabold leading-snug tracking-tight text-slate-900">
                جمعياتي
              </span>
              <span className="hidden max-w-[230px] truncate text-[11px] font-medium text-slate-500 sm:block">
                {userInfo?.firmName || "منصة محامي الشركات وإجراءات هيئة الاستثمار"}
              </span>
            </div>
          </Link>

          <nav aria-label="التنقل الرئيسي" className="hidden lg:flex items-center gap-1 text-[13px]">
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href || pathname.startsWith(item.href + "/");
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[13px] font-semibold transition-colors whitespace-nowrap",
                    active
                      ? "bg-blue-50 text-blue-700 border border-blue-200 font-bold"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-transparent",
                  )}
                >
                  <span>{item.label}</span>
                  {item.requiresAuthHint && !isLoggedIn && (
                    <Lock className="h-3 w-3 text-slate-400" aria-label="يتطلب تسجيل الدخول" />
                  )}
                  {item.badge && (
                    <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="hidden lg:flex items-center gap-2 shrink-0">
            {isLoggedIn ? (
              <>
                {!isInWorkspace && (
                  <Link
                    href="/dashboard"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-blue-700 to-indigo-700 px-3.5 py-2 text-[13px] font-bold text-white shadow-sm shadow-blue-700/20 transition-all hover:from-blue-600 hover:to-indigo-600"
                  >
                    <LayoutDashboard className="h-4 w-4 shrink-0" />
                    <span>لوحة التحكم</span>
                  </Link>
                )}

                <div ref={userMenuRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setUserMenuOpen((prev) => !prev)}
                    aria-expanded={userMenuOpen}
                    aria-haspopup="menu"
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-1.5 text-[13px] font-bold text-slate-800 transition-colors hover:bg-slate-100"
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white">
                      {avatarLetter}
                    </span>
                    <span className="max-w-[130px] truncate">{displayName}</span>
                    <ChevronDown
                      className={cn(
                        "h-4 w-4 text-slate-400 transition-transform",
                        userMenuOpen && "rotate-180",
                      )}
                    />
                  </button>

                  {userMenuOpen && (
                    <div
                      role="menu"
                      aria-label="قائمة الحساب"
                      className="absolute left-0 top-full z-50 mt-2 w-64 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl"
                    >
                      <div className="mb-1.5 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-[13px] font-extrabold text-slate-900">
                            {displayName}
                          </span>
                          <span className="shrink-0 rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                            {roleAr}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-xs font-medium text-slate-500">
                          {displayFirm}
                        </p>
                      </div>

                      <div className="space-y-0.5">
                        {dropdownWorkspaceLinks.map((item) => {
                          const Icon = item.icon;
                          const active = isWorkspaceLinkActive(pathname, item.href);
                          return (
                            <Link
                              key={item.href}
                              href={item.href}
                              role="menuitem"
                              onClick={() => setUserMenuOpen(false)}
                              className={cn(
                                "flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] transition-colors",
                                active
                                  ? "bg-blue-50 font-bold text-blue-700"
                                  : "font-semibold text-slate-700 hover:bg-slate-50 hover:text-slate-900",
                              )}
                            >
                              <Icon
                                className={cn(
                                  "h-4 w-4 shrink-0",
                                  active ? "text-blue-700" : "text-slate-400",
                                )}
                              />
                              <span className="truncate">{item.label}</span>
                            </Link>
                          );
                        })}
                      </div>

                      <div className="my-1.5 border-t border-slate-100" />

                      <form action={logoutAction}>
                        <button
                          type="submit"
                          role="menuitem"
                          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] font-bold text-rose-700 transition-colors hover:bg-rose-50"
                        >
                          <LogOut className="h-4 w-4 shrink-0" />
                          <span>تسجيل الخروج</span>
                        </button>
                      </form>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-[13px] font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                >
                  دخول / شركاتي
                </Link>
                <Link
                  href="/register"
                  className="rounded-xl bg-gradient-to-l from-blue-700 to-indigo-700 px-4 py-2 text-[13px] font-bold text-white shadow-sm shadow-blue-700/20 transition-all hover:from-blue-600 hover:to-indigo-600"
                >
                  حساب مجاني
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="فتح القائمة"
            aria-expanded={mobileOpen}
            className="lg:hidden inline-flex items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-700 hover:bg-slate-100"
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </header>

      {mobileOpen && (
        <div
          className="no-print fixed inset-0 z-50 flex lg:hidden"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileOpen(false);
          }}
        >
          <div className="fixed inset-0 bg-slate-950/50 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="قائمة التنقل"
            className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 p-4">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 to-indigo-700">
                  <Scale className="h-4 w-4 text-white" />
                </div>
                <div className="min-w-0">
                  <span className="block text-base font-extrabold leading-snug text-slate-900">
                    جمعياتي
                  </span>
                  {isLoggedIn && (
                    <span className="block truncate text-[11px] font-medium text-slate-500">
                      {displayFirm}
                    </span>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="إغلاق القائمة"
                className="shrink-0 rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {isLoggedIn ? (
              <>
                <div className="border-b border-slate-100 bg-slate-50/70 px-4 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[13px] font-extrabold text-slate-900">
                      {displayName}
                    </span>
                    <span className="shrink-0 rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                      {roleAr}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] font-medium text-slate-500">
                    {displayFirm}
                  </p>
                </div>

                <nav className="flex-1 space-y-3 overflow-y-auto p-3">
                  <div className="space-y-1">
                    <p className="px-3 text-[11px] font-bold text-slate-400">مساحة العمل</p>
                    {mobileWorkspaceItems.map((item) => {
                      const Icon = item.icon;
                      const active = isWorkspaceLinkActive(pathname, item.href);
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setMobileOpen(false)}
                          className={cn(
                            "flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] leading-5 transition-colors",
                            active
                              ? "border border-blue-200 bg-blue-50 font-bold text-blue-700"
                              : "border border-transparent font-semibold text-slate-700 hover:bg-slate-50",
                          )}
                        >
                          <Icon
                            className={cn(
                              "h-4 w-4 shrink-0",
                              active ? "text-blue-700" : "text-slate-400",
                            )}
                          />
                          <span className="truncate">{item.label}</span>
                        </Link>
                      );
                    })}
                  </div>

                  <div className="space-y-1 border-t border-slate-100 pt-3">
                    <p className="px-3 text-[11px] font-bold text-slate-400">
                      الدليل القانوني والخدمات
                    </p>
                    {KB_DRAWER_ITEMS.map((item) => {
                      const Icon = item.icon;
                      const active = pathname === item.href || pathname.startsWith(item.href + "/");
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setMobileOpen(false)}
                          className={cn(
                            "flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-[13px] leading-5 transition-colors",
                            active
                              ? "border border-blue-200 bg-blue-50 font-bold text-blue-700"
                              : "border border-transparent font-semibold text-slate-700 hover:bg-slate-50",
                          )}
                        >
                          <span className="flex min-w-0 items-center gap-2.5">
                            <Icon
                              className={cn(
                                "h-4 w-4 shrink-0",
                                active ? "text-blue-700" : "text-slate-400",
                              )}
                            />
                            <span className="truncate">{item.label}</span>
                          </span>
                          {item.badge && (
                            <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                              {item.badge}
                            </span>
                          )}
                        </Link>
                      );
                    })}
                  </div>

                  {userInfo?.isAdmin && mobileAdminItems.length > 0 && (
                    <details className="group border-t border-slate-100 pt-3">
                      <summary className="flex cursor-pointer list-none items-center justify-between px-3 pb-1.5 text-[11px] font-bold text-slate-400 [&::-webkit-details-marker]:hidden">
                        <span>أدوات الإدارة</span>
                        <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" />
                      </summary>
                      <div className="space-y-1">
                        {mobileAdminItems.map((item) => {
                          const Icon = item.icon;
                          const active =
                            pathname === item.href || pathname.startsWith(item.href + "/");
                          return (
                            <Link
                              key={item.href}
                              href={item.href}
                              onClick={() => setMobileOpen(false)}
                              className={cn(
                                "flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] leading-5 transition-colors",
                                active
                                  ? "border border-blue-200 bg-blue-50 font-bold text-blue-700"
                                  : "border border-transparent font-semibold text-slate-700 hover:bg-slate-50",
                              )}
                            >
                              <Icon
                                className={cn(
                                  "h-4 w-4 shrink-0",
                                  active ? "text-blue-700" : "text-slate-400",
                                )}
                              />
                              <span className="truncate">{item.label}</span>
                            </Link>
                          );
                        })}
                      </div>
                    </details>
                  )}
                </nav>

                <div className="grid grid-cols-2 gap-2 border-t border-slate-100 p-3">
                  <Link
                    href="/"
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-200"
                  >
                    <Home className="h-3.5 w-3.5" />
                    <span>الرئيسية</span>
                  </Link>
                  <form action={logoutAction}>
                    <button
                      type="submit"
                      className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50/70 px-3 py-2 text-xs font-bold text-rose-700 transition-colors hover:bg-rose-100"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>خروج</span>
                    </button>
                  </form>
                </div>
              </>
            ) : (
              <>
                <nav className="flex-1 space-y-1 overflow-y-auto p-3">
                  {NAV_ITEMS.map((item) => {
                    const active = pathname === item.href || pathname.startsWith(item.href + "/");
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMobileOpen(false)}
                        className={cn(
                          "flex items-center justify-between rounded-xl px-3.5 py-2.5 text-[13px] font-semibold transition-colors",
                          active
                            ? "bg-blue-50 text-blue-700 font-bold"
                            : "text-slate-700 hover:bg-slate-50",
                        )}
                      >
                        <span className="flex items-center gap-2">
                          <span>{item.label}</span>
                          {item.requiresAuthHint && !isLoggedIn && (
                            <Lock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                          )}
                        </span>
                        {item.badge && (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                            {item.badge}
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </nav>

                <div className="space-y-2 border-t border-slate-100 p-4">
                  <Link
                    href="/register"
                    onClick={() => setMobileOpen(false)}
                    className="flex w-full items-center justify-center rounded-xl bg-gradient-to-l from-blue-700 to-indigo-700 px-4 py-2.5 text-sm font-bold text-white shadow-sm"
                  >
                    حساب مكتب مجاني
                  </Link>
                  <Link
                    href="/login"
                    onClick={() => setMobileOpen(false)}
                    className="flex w-full items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700"
                  >
                    دخول / شركاتي
                  </Link>
                </div>
              </>
            )}
          </aside>
        </div>
      )}
    </>
  );
}
