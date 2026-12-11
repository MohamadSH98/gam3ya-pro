"use client";

import { useActionState } from "react";
import Link from "next/link";
import { ArrowRight, Lock, Mail, Scale, ShieldCheck } from "lucide-react";
import { loginAction } from "../actions";

export default function LoginPage() {
  const [state, action, pending] = useActionState(loginAction, null);

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col justify-center py-12 px-4 sm:px-6 relative overflow-hidden">
      <div className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-blue-600/20 blur-3xl rounded-full" />

      <div className="relative w-full max-w-md mx-auto">
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center gap-3 group">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-500/25">
              <Scale className="w-6 h-6 text-white" />
            </div>
            <div className="text-right">
              <h1 className="text-2xl font-extrabold text-white leading-none">جمعياتي</h1>
              <span className="text-xs text-slate-400">منصة محاماة الشركات</span>
            </div>
          </Link>
        </div>

        <div className="bg-white rounded-2xl shadow-2xl p-8 border border-slate-100">
          <div className="mb-6">
            <h2 className="text-2xl font-bold text-slate-900">مرحباً بعودتك</h2>
            <p className="text-sm text-slate-500 mt-1">سجّل الدخول إلى لوحة تحكم مكتبك</p>
          </div>

          {state?.error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl mb-5 text-sm font-medium">
              {state.error}
            </div>
          )}

          <form action={action} className="space-y-5">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">
                البريد الإلكتروني
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5" />
                <input
                  name="email"
                  type="email"
                  dir="ltr"
                  required
                  className="w-full pr-10 pl-4 py-3 border border-slate-300 rounded-xl text-sm text-slate-900 bg-slate-50/50"
                  placeholder="example@lawfirm.com"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">
                كلمة المرور
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5" />
                <input
                  name="password"
                  type="password"
                  dir="ltr"
                  required
                  className="w-full pr-10 pl-4 py-3 border border-slate-300 rounded-xl text-sm text-slate-900 bg-slate-50/50"
                  placeholder="••••••••"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={pending}
              className="w-full py-3.5 bg-gradient-to-l from-blue-700 to-indigo-700 hover:from-blue-600 hover:to-indigo-600 text-white font-bold rounded-xl transition-all shadow-lg shadow-blue-700/20 disabled:opacity-50"
            >
              {pending ? "جاري التحقق..." : "تسجيل الدخول"}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-100 flex items-center justify-between text-sm">
            <span className="text-slate-500">
              ليس لديك حساب؟{" "}
              <Link href="/register" className="text-blue-700 font-bold hover:underline">
                أنشئ حساباً مجانياً
              </Link>
            </span>
            <Link
              href="/"
              className="text-slate-400 hover:text-slate-600 inline-flex items-center gap-1 text-xs"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              الرئيسية
            </Link>
          </div>

          <div className="mt-4 rounded-xl bg-slate-50 border border-slate-200 p-3 text-center space-y-1.5">
            <p className="text-[11px] font-bold text-slate-700">
              قاعدة المعرفة القانونية (متاحة مجاناً بدون تسجيل)
            </p>
            <div className="flex flex-wrap justify-center gap-2 text-[11px]">
              <Link href="/knowledge/incorporation" className="text-blue-700 font-bold hover:underline">
                دليل التأسيس
              </Link>
              <span className="text-slate-300">•</span>
              <Link href="/knowledge/assemblies" className="text-blue-700 font-bold hover:underline">
                دليل الجمعيات
              </Link>
              <span className="text-slate-300">•</span>
              <Link href="/knowledge/activities" className="text-blue-700 font-bold hover:underline">
                الأنشطة والغرف
              </Link>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>سرية بيانات مكتبك ومستنداتك أولوية</span>
          </div>
        </div>
      </div>
    </div>
  );
}
