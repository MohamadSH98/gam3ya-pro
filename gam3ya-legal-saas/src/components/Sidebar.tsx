"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Briefcase,
  Building2,
  CreditCard,
  Factory,
  FilePlus2,
  FileText,
  FlaskConical,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  Scale,
  Settings,
  ShieldAlert,
  X,
} from "lucide-react";
import { logoutAction } from "@/app/(auth)/actions";
import { ENABLE_BILLING_UI } from "@/lib/config/features";
import { cn } from "@/lib/utils";
import { BrandIcon } from "./BrandIcon";

const BILLING_NAV_ITEM = { href: "/billing", label: "الباقة والاشتراك", icon: CreditCard };

const NAV_ITEMS = [
  { href: "/", label: "لوحة التحكم", icon: LayoutDashboard },
  { href: "/companies", label: "الشركات المسجلة", icon: Building2 },
  { href: "/incorporations", label: "تأسيس جديد", icon: FilePlus2 },
  { href: "/assemblies", label: "الجمعيات والمستندات", icon: FileText },
  BILLING_NAV_ITEM,
  { href: "/settings", label: "ثوابت المكتب والتفويضات", icon: Settings },
];

const KB_NAV_ITEMS = [
  { href: "/knowledge/incorporation", label: "دليل التأسيس", icon: Scale },
  { href: "/knowledge/assemblies", label: "دليل الجمعيات", icon: BookOpen },
  { href: "/knowledge/activities", label: "الأنشطة والغرف", icon: Factory },
  { href: "/services", label: "خدماتي (قريباً)", icon: Briefcase },
];

const ADMIN_NAV_ITEMS = [
  { href: "/admin/payments", label: "مراجعة التحويلات (أدمن)", icon: Landmark },
  { href: "/audit-logs", label: "سجل الأمان", icon: ShieldAlert },
  { href: "/demo", label: "معمل التجربة الفورية", icon: FlaskConical },
];

export function Sidebar({ firmName, userName, role, isAdmin }: {
  firmName: string;
  userName: string;
  role: string;
  isAdmin: boolean;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const regularNavItems = ENABLE_BILLING_UI
    ? NAV_ITEMS
    : NAV_ITEMS.filter((item) => item.href !== BILLING_NAV_ITEM.href);
  const adminNavItems = isAdmin
    ? [...(!ENABLE_BILLING_UI ? [BILLING_NAV_ITEM] : []), ...ADMIN_NAV_ITEMS]
    : [];
  const navItems = [...regularNavItems, ...adminNavItems];

  const navContent = (
    <>
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {navItems.map((item, index) => {
          const Icon = item.icon;
          const isAdminSection = isAdmin && index === regularNavItems.length;
          const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <div key={item.href}>
              {isAdminSection && (
                <p className="px-3.5 pt-4 pb-2 text-[10px] font-bold text-slate-500 border-t border-slate-800 mt-3">
                  إدارة المنصة
                </p>
              )}
              <Link
                href={item.href}
                onClick={() => setOpen(false)}
                className={cn(
                  "flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition",
                  active ? "bg-amber-600 text-white font-bold" : "text-slate-300 hover:bg-slate-800 hover:text-white"
                )}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            </div>
          );
        })}

        <div className="pt-3 mt-3 border-t border-slate-800 space-y-1">
          <p className="px-3.5 pb-1 text-[10px] font-bold text-slate-500">
            الدليل القانوني والخدمات
          </p>
          {KB_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className={cn(
                  "flex items-center gap-3 px-3.5 py-2 rounded-xl text-xs font-semibold transition",
                  active ? "bg-amber-600 text-white font-bold" : "text-slate-300 hover:bg-slate-800 hover:text-white"
                )}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      <div className="p-4 border-t border-slate-800">
        <form action={logoutAction}>
          <button
            type="submit"
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-slate-800 hover:bg-rose-600 text-slate-200 hover:text-white text-xs font-bold transition"
          >
            <LogOut className="w-4 h-4" />
            <span>تسجيل الخروج</span>
          </button>
        </form>
      </div>
    </>
  );

  return (
    <>
      {/* الشريط العلوي للموبايل فقط */}
      <header className="lg:hidden sticky top-0 z-30 bg-slate-900 text-white px-4 py-3 flex items-center justify-between border-b border-slate-800">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-slate-950 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
            <BrandIcon className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <p className="font-extrabold text-sm truncate">{firmName}</p>
              <span className="shrink-0 rounded-md bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-300">قَيد</span>
            </div>
            <p className="text-[11px] text-slate-400 truncate">{userName} ({role})</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="فتح القائمة"
          className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white shrink-0"
        >
          <Menu className="w-5 h-5" />
        </button>
      </header>

      {/* القائمة المنزلقة للموبايل */}
      {open && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-slate-900 text-white min-h-screen flex flex-col shadow-2xl">
            <div className="p-4 border-b border-slate-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-slate-950 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
                  <BrandIcon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <p className="font-extrabold text-sm truncate">{firmName}</p>
                    <span className="shrink-0 rounded-md bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-300">قَيد</span>
                  </div>
                  <p className="text-[11px] text-slate-400 truncate">{userName} ({role})</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="إغلاق القائمة"
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {navContent}
          </aside>
        </div>
      )}

      {/* القائمة الجانبية الثابتة للكمبيوتر فقط */}
      <aside className="hidden lg:flex w-64 shrink-0 bg-slate-900 text-white min-h-screen flex-col border-e border-slate-800">
        <div className="p-5 border-b border-slate-800 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-slate-950 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
            <BrandIcon className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <p className="font-extrabold text-sm truncate">{firmName}</p>
              <span className="shrink-0 rounded-md bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-300">قَيد</span>
            </div>
            <p className="text-[11px] text-slate-400 truncate">{userName} ({role})</p>
          </div>
        </div>
        {navContent}
      </aside>
    </>
  );
}