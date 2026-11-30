"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Building2,
  CreditCard,
  FileText,
  FlaskConical,
  Landmark,
  LayoutDashboard,
  LogOut,
  Scale,
  Settings,
  ShieldAlert,
} from "lucide-react";
import { logoutAction } from "@/app/(auth)/actions";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/", label: "لوحة التحكم", icon: LayoutDashboard },
  { href: "/companies", label: "الشركات (الـ 7 نماذج)", icon: Building2 },
  { href: "/assemblies", label: "الجمعيات والمستندات", icon: FileText },
  { href: "/billing", label: "الاشتراك (إنستاباي/ميزة/كاش)", icon: CreditCard },
  { href: "/admin/payments", label: "مراجعة التحويلات (أدمن)", icon: Landmark },
  { href: "/audit-logs", label: "سجل الأمان", icon: ShieldAlert },
  { href: "/settings", label: "ثوابت المكتب و 2FA", icon: Settings },
  { href: "/demo", label: "معمل التجربة الفورية", icon: FlaskConical },
];

export function Sidebar({ firmName, userName, role }: { firmName: string; userName: string; role: string }) {
  const pathname = usePathname();

  return (
    <aside className="w-64 shrink-0 bg-slate-900 text-white min-h-screen flex flex-col border-e border-slate-800">
      <div className="p-5 border-b border-slate-800 flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/30 flex items-center justify-center text-amber-400">
          <Scale className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <p className="font-extrabold text-sm truncate">{firmName}</p>
          <p className="text-[11px] text-slate-400 truncate">{userName} ({role})</p>
        </div>
      </div>

      <nav className="flex-1 p-3 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition",
                active ? "bg-amber-500 text-slate-950 font-bold" : "text-slate-300 hover:bg-slate-800 hover:text-white"
              )}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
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
    </aside>
  );
}
