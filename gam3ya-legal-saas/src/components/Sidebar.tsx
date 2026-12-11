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

const NAV_ITEMS = [
  { href: "/dashboard", label: "لوحة التحكم", icon: LayoutDashboard },
  { href: "/companies", label: "الشركات المسجلة", icon: Building2 },
  { href: "/incorporations", label: "تأسيس جديد", icon: FilePlus2 },
  { href: "/assemblies", label: "الجمعيات والمستندات", icon: FileStack },
  { href: "/assemblies/new", label: "إنشاء جمعية جديدة", icon: PlusCircle },
  BILLING_NAV_ITEM,
  { href: "/settings", label: "ثوابت المكتب والأمان", icon: ShieldCheck },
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
    ? NAV_ITEMS
    : NAV_ITEMS.filter((item) => item.href !== BILLING_NAV_ITEM.href);
  const adminNavItems = isAdmin
    ? [...(!ENABLE_BILLING_UI ? [BILLING_NAV_ITEM] : []), ...ADMIN_NAV_ITEMS]
    : [];
  const navItems = [...regularNavItems, ...adminNavItems];

  const navContent = (
    <div className="flex flex-col h-full">
      <div className="p-5 border-b border-slate-100 flex items-center justify-between gap-2">
        <Link
          href="/dashboard"
          className="flex items-center gap-3 min-w-0"
          onClick={() => setOpen(false)}
        >
          <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-indigo-700 rounded-xl flex items-center justify-center shadow-md shadow-blue-600/20 shrink-0">
            <Scale className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0">
            <span className="text-lg font-extrabold text-slate-900 block leading-none">
              جمعياتي
            </span>
            <span className="text-[11px] text-slate-500 block truncate mt-1">
              {firmName}
            </span>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="إغلاق القائمة"
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 p-3.5 space-y-1 overflow-y-auto">
        {navItems.map((item, index) => {
          const Icon = item.icon;
          const isAdminSection = isAdmin && index === regularNavItems.length;
          const exactOnly = item.href === "/dashboard" || item.href === "/assemblies";
          const active = exactOnly
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(item.href + "/");

          return (
            <div key={item.href}>
              {isAdminSection && (
                <p className="px-3.5 pt-4 pb-1.5 text-[11px] font-bold text-slate-400 border-t border-slate-100 mt-3">
                  إدارة المنصة
                </p>
              )}
              <Link
                href={item.href}
                onClick={() => setOpen(false)}
                className={cn(
                  "flex items-center gap-3 px-3.5 py-2.5 rounded-xl transition-all text-sm",
                  active
                    ? "bg-blue-50 text-blue-700 font-bold shadow-sm"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900 font-medium"
                )}
              >
                <Icon
                  className={cn(
                    "w-4 h-4 shrink-0",
                    active ? "text-blue-700" : "text-slate-400"
                  )}
                />
                <span>{item.label}</span>
              </Link>
            </div>
          );
        })}

        <div className="pt-3 mt-3 border-t border-slate-100 space-y-1">
          <p className="px-3.5 pb-1 text-[11px] font-bold text-slate-400">
            الدليل القانوني
          </p>
          {KB_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className={cn(
                  "flex items-center gap-3 px-3.5 py-2 rounded-xl transition-all text-xs",
                  active
                    ? "bg-blue-50 text-blue-700 font-bold shadow-sm"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900 font-medium"
                )}
              >
                <Icon
                  className={cn(
                    "w-4 h-4 shrink-0",
                    active ? "text-blue-700" : "text-slate-400"
                  )}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      <div className="p-3.5 border-t border-slate-100 space-y-2">
        <div className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-100 text-[11px] text-slate-600 truncate">
          <span className="font-bold text-slate-800">{userName}</span>{" "}
          <span className="text-slate-400">({role})</span>
        </div>
        <Link
          href="/"
          onClick={() => setOpen(false)}
          className="w-full flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors"
        >
          <Home className="w-3.5 h-3.5" />
          <span>الصفحة الرئيسية</span>
        </Link>
        <form action={logoutAction}>
          <button
            type="submit"
            className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-red-600 hover:bg-red-50 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>تسجيل الخروج</span>
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile Header */}
      <header className="lg:hidden sticky top-0 z-30 bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between no-print">
        <Link href="/dashboard" className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 bg-gradient-to-br from-blue-600 to-indigo-700 rounded-lg flex items-center justify-center shrink-0">
            <Scale className="w-4 h-4 text-white" />
          </div>
          <div className="min-w-0">
            <span className="font-extrabold text-slate-900 block leading-none">
              جمعياتي
            </span>
            <span className="text-[11px] text-slate-500 block truncate">
              {firmName}
            </span>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="فتح القائمة"
          className="p-2 rounded-lg text-slate-600 hover:bg-slate-100 shrink-0"
        >
          <Menu className="w-5 h-5" />
        </button>
      </header>

      {/* Mobile Drawer */}
      {open && (
        <div className="lg:hidden fixed inset-0 z-50 flex no-print">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm"
            onClick={() => setOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white h-full shadow-2xl z-10">
            {navContent}
          </aside>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 bg-white border-l border-slate-200 min-h-screen flex-col shrink-0 no-print">
        {navContent}
      </aside>
    </>
  );
}
