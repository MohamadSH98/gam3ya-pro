"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { ArrowRight, Eye, EyeOff, Lock, Mail, Scale, ShieldCheck } from "lucide-react";
import { PublicKnowledgeNav } from "@/components/PublicKnowledgeNav";
import { loginAction } from "../actions";

export default function LoginPage() {
  const [state, action, pending] = useActionState(loginAction, null);
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <PublicKnowledgeNav />

      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6">
        <div className="w-full max-w-md space-y-5">
          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xl shadow-slate-200/60 sm:p-8">
            <div className="mb-6 flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 shadow-md shadow-blue-600/20">
                <Scale className="h-5 w-5 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-extrabold text-slate-900">تسجيل الدخول — جمعياتي</h1>
                <p className="text-xs text-slate-500">
                  منصة محامي الشركات وإجراءات هيئة الاستثمار
                </p>
              </div>
            </div>

            {state?.error && (
              <div className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
                {state.error}
              </div>
            )}

            <form action={action} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  البريد الإلكتروني
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                  <input
                    name="email"
                    type="email"
                    dir="ltr"
                    required
                    className="w-full rounded-xl border border-slate-300 bg-slate-50/70 py-2.5 pl-10 pr-3.5 text-left text-sm text-slate-900"
                    placeholder="example@lawfirm.com"
                  />
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="block text-xs font-bold text-slate-700">كلمة المرور</label>
                  <span className="text-[11px] font-medium text-slate-500">
                    نسيت كلمة المرور؟ تواصل مع الدعم الفني
                  </span>
                </div>
                <div className="relative">
                  <Lock className="pointer-events-none absolute right-3.5 top-3.5 h-4 w-4 text-slate-400" />
                  <input
                    name="password"
                    type={showPassword ? "text" : "password"}
                    dir="ltr"
                    required
                    className="w-full rounded-xl border border-slate-300 bg-slate-50/70 py-2.5 pl-10 pr-10 text-left text-sm text-slate-900"
                    placeholder="••••••••"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                    className="absolute left-3 top-2.5 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={pending}
                className="w-full rounded-xl bg-gradient-to-l from-blue-700 to-indigo-700 py-3 text-sm font-bold text-white shadow-md shadow-blue-700/20 transition-all hover:from-blue-600 hover:to-indigo-600 disabled:opacity-50"
              >
                {pending ? "جاري التحقق..." : "تسجيل الدخول"}
              </button>
            </form>

            <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-5 text-xs sm:text-sm">
              <span className="text-slate-600">
                ليس لديك حساب؟{" "}
                <Link href="/register" className="font-bold text-blue-700 hover:underline">
                  أنشئ حساباً مجانياً
                </Link>
              </span>
              <Link
                href="/"
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-800"
              >
                <ArrowRight className="h-3.5 w-3.5" />
                الرئيسية
              </Link>
            </div>

            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-center space-y-1.5">
              <p className="text-[11px] font-bold text-slate-700">
                قاعدة المعرفة القانونية (متاحة مجاناً بدون تسجيل)
              </p>
              <div className="flex flex-wrap justify-center gap-2 text-[11px]">
                <Link href="/knowledge/incorporation" className="font-bold text-blue-700 hover:underline">
                  دليل التأسيس
                </Link>
                <span className="text-slate-300">•</span>
                <Link href="/knowledge/assemblies" className="font-bold text-blue-700 hover:underline">
                  دليل الجمعيات
                </Link>
                <span className="text-slate-300">•</span>
                <Link href="/knowledge/activities" className="font-bold text-blue-700 hover:underline">
                  الأنشطة والغرف
                </Link>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-center gap-1.5 text-[11px] font-medium text-slate-500">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <span>سرية بيانات مكتبك ومستنداتك أولوية</span>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
