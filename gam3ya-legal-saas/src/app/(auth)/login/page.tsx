"use client";

import { useActionState } from "react";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { BrandIcon } from "@/components/BrandIcon";
import { loginAction } from "../actions";

export default function LoginPage() {
  const [state, action, pending] = useActionState(loginAction, null);

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-8 space-y-6">
        <div className="text-center space-y-2">
          <div className="flex items-center justify-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-slate-950 border border-amber-500/40 flex items-center justify-center text-amber-400">
              <BrandIcon className="w-7 h-7" />
            </div>
            <div className="text-start">
              <p className="text-lg font-extrabold text-slate-900">قَيد</p>
              <p className="text-xs text-slate-500">المنصة القانونية لمكاتب المحاماة</p>
            </div>
          </div>
          <h1 className="text-xl font-extrabold text-slate-900">تسجيل الدخول</h1>
        </div>

        {state?.error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-medium">
            {state.error}
          </div>
        )}

        <form action={action} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">البريد الإلكتروني</label>
            <input
              name="email"
              type="email"
              dir="ltr"
              required
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">كلمة المرور</label>
            <input
              name="password"
              type="password"
              dir="ltr"
              required
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:ring-2 focus:ring-amber-500 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={pending}
            className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm transition disabled:opacity-60"
          >
            {pending ? "جاري التحقق..." : "دخول آمن"}
          </button>
        </form>

        <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
          <span>مكتب جديد؟</span>
          <Link href="/register" className="font-bold text-amber-600 hover:underline">
            إنشاء حساب مكتب
          </Link>
        </div>

        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-center space-y-1.5">
          <p className="text-[11px] font-bold text-slate-700">قاعدة المعرفة القانونية (متاحة مجاناً بدون تسجيل)</p>
          <div className="flex flex-wrap justify-center gap-2 text-[11px]">
            <Link href="/knowledge/incorporation" className="text-amber-700 font-bold hover:underline">دليل التأسيس</Link>
            <span className="text-slate-300">•</span>
            <Link href="/knowledge/assemblies" className="text-amber-700 font-bold hover:underline">دليل الجمعيات</Link>
            <span className="text-slate-300">•</span>
            <Link href="/knowledge/activities" className="text-amber-700 font-bold hover:underline">الأنشطة والغرف</Link>
          </div>
        </div>

        <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span>سرية بيانات مكتبك ومستنداتك أولوية</span>
        </div>
      </div>
    </div>
  );
}
