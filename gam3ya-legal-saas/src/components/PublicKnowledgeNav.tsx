"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, Scale } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

const NAV_ITEMS = [
  { href: "/knowledge/incorporation", label: "تأسيس" },
  { href: "/knowledge/assemblies", label: "جمعيات" },
  { href: "/knowledge/activities", label: "الأنشطة والغرف" },
  { href: "/assemblies/new", label: "كتابة الجمعيات" },
  { href: "/services", label: "خدماتي", badge: "قريباً" },
];

export function PublicKnowledgeNav({ dark = false }: { dark?: boolean }) {
  const pathname = usePathname();
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    let active = true;
    async function checkAuth() {
      try {
        const supabase = createClient();
        const { data: { user } } = await supabase.auth.getUser();
        if (active) {
          setIsLoggedIn(Boolean(user));
        }
      } catch {
        if (active) setIsLoggedIn(false);
      }
    }
    checkAuth();
    return () => {
      active = false;
    };
  }, []);

  return (
    <header
      className={`sticky top-0 z-40 border-b backdrop-blur-md ${
        dark
          ? "border-white/10 bg-slate-950/85 text-white"
          : "border-slate-200 bg-white/95 text-slate-900"
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-500/20">
            <Scale className="w-5 h-5 text-white" />
          </div>
          <div>
            <span className="text-xl font-extrabold tracking-tight block leading-none">
              جمعياتي
            </span>
            <span className={`text-[11px] ${dark ? "text-slate-400" : "text-slate-500"}`}>
              دليل محامي الشركات والأتمتة القانونية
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
                className={`px-3 py-2 rounded-xl font-semibold transition-all inline-flex items-center gap-1.5 ${
                  active
                    ? dark
                      ? "bg-blue-600 text-white"
                      : "bg-blue-50 text-blue-700"
                    : dark
                    ? "text-slate-300 hover:text-white hover:bg-white/5"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                }`}
              >
                <span>{item.label}</span>
                {item.badge && (
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                      dark
                        ? "bg-amber-500/20 text-amber-300"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2.5">
          {isLoggedIn ? (
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-bold bg-gradient-to-l from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl transition-all shadow-md"
            >
              <span>لوحة التحكم</span>
              <ArrowLeft className="w-4 h-4" />
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className={`px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-xl border transition-all ${
                  dark
                    ? "text-slate-200 border-white/15 hover:bg-white/5"
                    : "text-slate-700 border-slate-300 hover:bg-slate-50"
                }`}
              >
                دخول / شركاتي
              </Link>
              <Link
                href="/register"
                className="px-4 py-2 text-xs sm:text-sm font-bold bg-gradient-to-l from-amber-500 to-amber-600 text-slate-950 rounded-xl hover:from-amber-400 hover:to-amber-500 transition-all shadow-md"
              >
                حساب مجاني
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
