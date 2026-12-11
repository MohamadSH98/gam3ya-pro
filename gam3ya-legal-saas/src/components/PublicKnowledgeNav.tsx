"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrandIcon } from "./BrandIcon";

const NAV_ITEMS = [
  { href: "/knowledge/incorporation", label: "تأسيس" },
  { href: "/knowledge/assemblies", label: "جمعيات" },
  { href: "/knowledge/activities", label: "الأنشطة والغرف" },
  { href: "/assemblies/new", label: "كتابة الجمعيات" },
  { href: "/services", label: "خدماتي", badge: "قريباً" },
];

export function PublicKnowledgeNav() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800 bg-slate-950/95 text-white backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <Link href="/knowledge/incorporation" className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-slate-900 border border-amber-500/40 flex items-center justify-center text-amber-400">
            <BrandIcon className="w-5 h-5" />
          </div>
          <div>
            <span className="text-lg font-extrabold tracking-tight block leading-none">
              قَيد — الدليل القانوني
            </span>
            <span className="text-[11px] text-slate-400">
              منصة محامي الشركات وإجراءات هيئة الاستثمار
            </span>
          </div>
        </Link>

        <nav className="flex flex-wrap items-center gap-1 sm:gap-2 text-sm">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`px-3 py-2 rounded-xl font-bold transition-all inline-flex items-center gap-1.5 text-xs sm:text-sm ${
                  active
                    ? "bg-amber-500 text-slate-950"
                    : "text-slate-300 hover:text-white hover:bg-slate-800"
                }`}
              >
                <span>{item.label}</span>
                {item.badge && (
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded-full font-extrabold ${
                      active
                        ? "bg-slate-950 text-amber-300"
                        : "bg-amber-500/20 text-amber-300"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/login"
            className="px-3.5 py-2 text-xs font-bold rounded-xl border border-slate-700 text-slate-200 hover:bg-slate-800 transition"
          >
            دخول المكتب
          </Link>
          <Link
            href="/register"
            className="px-4 py-2 text-xs font-extrabold bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl transition"
          >
            حساب مجاني
          </Link>
        </div>
      </div>
    </header>
  );
}
