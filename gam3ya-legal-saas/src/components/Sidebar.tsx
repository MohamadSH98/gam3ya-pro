"use client";

import { useEffect, useState } from "react";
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
import { cn } from "@/lib/utils";

const BILLING_NAV_ITEM = { href: "/billing", label: "الباقة والاشتراك", icon: CreditCard };

const WORKSPACE_NAV_ITEMS = [
  { href: "/dashboard", label: "لوحة التحكم", icon: LayoutDashboard },
  { href: "/companies", label: "شركاتي", icon: Building2 },
  { href: "/assemblies/new", label: "كتابة الجمعيات", icon: PlusCircle },
  { href: "/assemblies", label: "سجل الجمعيات", icon: FileStack },
  { href: "/incorporations", label: "ملفات التأسيس", icon: FilePlus2 },
  BILLING_NAV_ITEM,
  { href: "/settings", label: "ثوابت المكتب والأمان", icon: ShieldCheck },
];

const KB_NAV_ITEMS = [
  { href: "/knowledge/incorporation", label: "دليل التأسيس", icon: Scale },
  { href: "/knowledge/assemblies", label: "دليل الجمعيات", icon: BookOpen },
  { href: "/knowledge/activities", label: "الأنشطة والغرف", icon: Factory },
  { href: "/services", label: "خدماتي", badge: "قريباً", icon: Briefcase },
];

const ADMIN_NAV_ITEMS = [
  { href: "/admin/payments", label: "مراجعة التحويلات", icon: Landmark },
  { href: "/audit-logs", label: "سجل الأمان", icon: ShieldAlert },
  { href: "/demo", label: "معمل التجربة", icon: FlaskConical },
];

export function Sidebar({
  firmName,
  userName,
  role,
  isAdmin,
}: {
  firmName: string;
  userName: string;
  role: string;
  isAdmin: boolean;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const regularNavItems = ENABLE_BILLING_UI
    ? WORKSPACE_NAV_ITEMS
    : WORKSPACE_NAV_ITEMS.filter((item) => item.href !== BILLING_NAV_ITEM.href);
  const adminNavItems = isAdmin
    ? [...(!ENABLE_BILLING_UI ? [BILLING_NAV_ITEM] : []), ...ADMIN_NAV_ITEMS]
    : [];

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const roleAr = role === "owner" ? "صاحب المكتب" : role === "lawyer" ? "محامٍ" : role;

  const navContent = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-4">
        <Link
          href="/dashboard"
          className="flex min-w-0 items-center gap-2.5"
          onClick={() => setOpen(false)}
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 shadow-md shadow-blue-600/20">
            <Scale className="h-4.5 w-4.5 text-white" />
          </div>
          <div className="min-w-0">
            <span className="block text-base font-extrabold leading-snug text-slate-900">
              جمعياتي
            </span>
            <span className="block truncate text-[11px] font-medium text-slate-500">
              {firmName}
            </span>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="إغلاق القائمة"
          className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-3 overflow-y-auto px-3 py-3.5">
        <div className="space-y-1">
          <p className="px-3 text-[11px] font-bold text-slate-400">
            مساحة العمل
          </p>
          {regularNavItems.map((item) => {
            const Icon = item.icon;
            const exactOnly = item.href === "/dashboard" || item.href === "/assemblies";
            const active = exactOnly
              ? pathname === item.href
              : pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] leading-5 transition-all",
                  active
                    ? "border border-blue-200 bg-blue-50 font-bold text-blue-700 shadow-sm"
                    : "border border-transparent font-semibold text-slate-600 hover:bg-slate-50 hover:text-slate-900",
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

        <details open className="group border-t border-slate-100 pt-3">
          <summary className="flex cursor-pointer list-none items-center justify-between px-3 pb-1.5 text-[11px] font-bold text-slate-400 [&::-webkit-details-marker]:hidden">
            <span>الدليل القانوني</span>
            <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" />
          </summary>
          <div className="space-y-1">
            {KB_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href || pathname.startsWith(item.href + "/");
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-[13px] leading-5 transition-all",
                    active
                      ? "border border-blue-200 bg-blue-50 font-bold text-blue-700 shadow-sm"
                      : "border border-transparent font-semibold text-slate-600 hover:bg-slate-50 hover:text-slate-900",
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
        </details>

        {isAdmin && adminNavItems.length > 0 && (
          <details className="group border-t border-slate-100 pt-3">
            <summary className="flex cursor-pointer list-none items-center justify-between px-3 pb-1.5 text-[11px] font-bold text-slate-400 [&::-webkit-details-marker]:hidden">
              <span>أدوات الإدارة</span>
              <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" />
            </summary>
            <div className="space-y-1">
              {adminNavItems.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href || pathname.startsWith(item.href + "/");
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "flex items-center gap-2.5 rounded-xl px-3 py-2 text-[13px] leading-5 transition-all",
                      active
                        ? "border border-blue-200 bg-blue-50 font-bold text-blue-700 shadow-sm"
                        : "border border-transparent font-semibold text-slate-600 hover:bg-slate-50 hover:text-slate-900",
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

      <div className="space-y-1.5 border-t border-slate-100 bg-white p-3">
        <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-[11px]">
          <span className="truncate font-bold text-slate-800">{userName}</span>
          <span className="shrink-0 rounded-md bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 border border-slate-200">
            {roleAr}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <Link
            href="/"
            onClick={() => setOpen(false)}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-slate-100 px-2.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-200"
          >
            <Home className="h-3.5 w-3.5" />
            <span>الرئيسية</span>
          </Link>
          <form action={logoutAction}>
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50/70 px-2.5 py-2 text-xs font-bold text-rose-700 transition-colors hover:bg-rose-100"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>خروج</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile Header */}
      <header className="no-print sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
        <Link href="/dashboard" className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 to-indigo-700">
            <Scale className="h-4 w-4 text-white" />
          </div>
          <div className="min-w-0">
            <span className="block text-sm font-extrabold leading-snug text-slate-900">
              جمعياتي
            </span>
            <span className="block truncate text-[11px] text-slate-500">{firmName}</span>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="فتح القائمة"
          className="shrink-0 rounded-lg p-2 text-slate-600 hover:bg-slate-100"
        >
          <Menu className="h-5 w-5" />
        </button>
      </header>

      {/* Mobile Drawer */}
      {open && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm"
            onClick={() => setOpen(false)}
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] bg-white shadow-2xl">
            {navContent}
          </aside>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="no-print hidden h-screen w-64 shrink-0 flex-col border-l border-slate-200 bg-white lg:sticky lg:top-0 lg:flex">
        {navContent}
      </aside>
    </>
  );
}
