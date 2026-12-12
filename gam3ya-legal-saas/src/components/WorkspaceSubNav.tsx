"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Building2,
  ChevronDown,
  CreditCard,
  FilePlus2,
  FileStack,
  FlaskConical,
  Landmark,
  LayoutDashboard,
  PlusCircle,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { ENABLE_BILLING_UI } from "@/lib/config/features";
import { cn } from "@/lib/utils";

const BILLING_TAB = { href: "/billing", label: "الباقة والاشتراك", icon: CreditCard };

const WORKSPACE_TABS = [
  { href: "/dashboard", label: "لوحة التحكم", icon: LayoutDashboard },
  { href: "/companies", label: "شركاتي", icon: Building2 },
  { href: "/assemblies/new", label: "كتابة الجمعيات", icon: PlusCircle },
  { href: "/assemblies", label: "سجل الجمعيات", icon: FileStack },
  { href: "/incorporations", label: "ملفات التأسيس", icon: FilePlus2 },
  BILLING_TAB,
  { href: "/settings", label: "ثوابت المكتب والأمان", icon: ShieldCheck },
];

const ADMIN_NAV_ITEMS = [
  { href: "/admin/payments", label: "مراجعة التحويلات", icon: Landmark },
  { href: "/audit-logs", label: "سجل الأمان", icon: ShieldAlert },
  { href: "/demo", label: "معمل التجربة", icon: FlaskConical },
];

function isTabActive(pathname: string, href: string) {
  if (href === "/dashboard") return pathname === "/dashboard";
  if (href === "/assemblies") {
    return (
      pathname === "/assemblies" ||
      (pathname.startsWith("/assemblies/") && !pathname.startsWith("/assemblies/new"))
    );
  }
  return pathname === href || pathname.startsWith(href + "/");
}

export function WorkspaceSubNav({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  const [adminOpen, setAdminOpen] = useState(false);
  const adminMenuRef = useRef<HTMLDivElement>(null);

  const primaryTabs = ENABLE_BILLING_UI
    ? WORKSPACE_TABS
    : WORKSPACE_TABS.filter((item) => item.href !== BILLING_TAB.href);

  const adminItems = isAdmin
    ? [...(!ENABLE_BILLING_UI ? [BILLING_TAB] : []), ...ADMIN_NAV_ITEMS]
    : [];

  const isAnyAdminActive = adminItems.some(
    (item) => pathname === item.href || pathname.startsWith(item.href + "/"),
  );

  useEffect(() => {
    setAdminOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!adminOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setAdminOpen(false);
    }
    function onMouseDown(e: MouseEvent) {
      if (adminMenuRef.current && !adminMenuRef.current.contains(e.target as Node)) {
        setAdminOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onMouseDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onMouseDown);
    };
  }, [adminOpen]);

  return (
    <div className="no-print border-b border-slate-200/80 bg-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 sm:px-6">
        <nav
          aria-label="أقسام مساحة العمل"
          className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {primaryTabs.map((item) => {
            const Icon = item.icon;
            const active = isTabActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "inline-flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-3 py-3 text-[13px] transition-colors",
                  active
                    ? "border-blue-700 font-bold text-blue-700"
                    : "border-transparent font-semibold text-slate-600 hover:border-slate-300 hover:text-slate-900",
                )}
              >
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0",
                    active ? "text-blue-700" : "text-slate-400",
                  )}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {isAdmin && adminItems.length > 0 && (
          <div ref={adminMenuRef} className="relative shrink-0 py-1.5">
            <button
              type="button"
              onClick={() => setAdminOpen((prev) => !prev)}
              aria-expanded={adminOpen}
              aria-haspopup="menu"
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[12px] font-semibold transition-colors",
                isAnyAdminActive
                  ? "border-blue-200 bg-blue-50 text-blue-700"
                  : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900",
              )}
            >
              <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
              <span className="whitespace-nowrap">أدوات الإدارة</span>
              <ChevronDown
                className={cn(
                  "h-3.5 w-3.5 transition-transform",
                  adminOpen && "rotate-180",
                )}
              />
            </button>

            {adminOpen && (
              <div
                role="menu"
                aria-label="أدوات الإدارة"
                className="absolute left-0 top-full z-30 mt-1 w-52 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg"
              >
                {adminItems.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href || pathname.startsWith(item.href + "/");
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      role="menuitem"
                      onClick={() => setAdminOpen(false)}
                      className={cn(
                        "flex items-center gap-2 rounded-lg px-2.5 py-2 text-[13px] transition-colors",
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
            )}
          </div>
        )}
      </div>
    </div>
  );
}
