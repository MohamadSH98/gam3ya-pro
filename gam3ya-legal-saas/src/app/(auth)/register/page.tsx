"use client";

import { useActionState } from "react";
import Link from "next/link";
import { BrandIcon } from "@/components/BrandIcon";
import { registerFirmAction } from "../actions";

export default function RegisterPage() {
  const [state, action, pending] = useActionState(registerFirmAction, null);

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-8 space-y-5">
        <div className="text-center space-y-1.5">
          <div className="flex items-center justify-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-slate-950 border border-amber-500/40 flex items-center justify-center text-amber-400">
              <BrandIcon className="w-7 h-7" />
            </div>
            <div className="text-start">
              <p className="text-lg font-extrabold text-slate-900">قَيد</p>
              <p className="text-xs text-slate-500">المنصة القانونية لمكاتب المحاماة</p>
            </div>
          </div>
          <h1 className="text-xl font-extrabold text-slate-900">تسجيل مكتب محاماة جديد</h1>
          <p className="text-xs text-slate-500">مساحة عمل مخصصة لإدارة ملفات مكتب المحاماة وتأسيس الشركات</p>
        </div>

        {state?.error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
            {state.error}
          </div>
        )}

        <form action={action} className="space-y-3.5">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">اسم المكتب القانوني</label>
            <input name="firm_name" required placeholder="مكتب الأستاذ/ ... للمحاماة وتأسيس الشركات" className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">اسم المحامي المسؤول (صاحب المكتب)</label>
            <input name="owner_name" required className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">رقم الهاتف</label>
            <input name="phone" dir="ltr" className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">البريد الإلكتروني</label>
            <input name="email" type="email" dir="ltr" required className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">كلمة المرور (10 أحرف على الأقل)</label>
            <input name="password" type="password" dir="ltr" required minLength={10} className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm" />
          </div>
          <button type="submit" disabled={pending} className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold text-sm transition disabled:opacity-60">
            {pending ? "جاري إنشاء مساحة المكتب..." : "إنشاء حساب المكتب الآن"}
          </button>
        </form>

        <div className="pt-3 border-t border-slate-100 text-center text-xs text-slate-600">
          لديك حساب بالفعل؟{" "}
          <Link href="/login" className="font-bold text-slate-900 hover:underline">
            تسجيل الدخول
          </Link>
        </div>
      </div>
    </div>
  );
}
