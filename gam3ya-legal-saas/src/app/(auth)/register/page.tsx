"use client";

import { useActionState } from "react";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { BrandIcon } from "@/components/BrandIcon";
import { EGYPTIAN_GOVERNORATES } from "@/lib/legal/knowledge-base";
import { registerFirmAction } from "../actions";

export default function RegisterPage() {
  const [state, action, pending] = useActionState(registerFirmAction, null);

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 p-4">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl p-8 space-y-5">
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

        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 flex items-start gap-2 text-[11px] text-emerald-900">
          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          <span>
            كافة ملفات شركاتك مشفرة (AES-256-GCM) ومعزولة بحساب مكتبك فقط ولا تُشارك مع أي طرف ثالث، مع حق الحذف النهائي في أي وقت.
          </span>
        </div>

        {state?.error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
            {state.error}
          </div>
        )}

        <form action={action} className="space-y-3.5">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">اسم المكتب القانوني *</label>
            <input name="firm_name" required placeholder="مكتب الأستاذ/ ... للمحاماة وتأسيس الشركات" className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">اسم المحامي المسؤول (صاحب المكتب) *</label>
            <input name="owner_name" required className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">رقم الموبايل *</label>
              <input name="phone" type="tel" dir="ltr" required placeholder="01xxxxxxxxx" className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">المحافظة *</label>
              <select name="governorate" required defaultValue="القاهرة" className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm bg-white">
                {EGYPTIAN_GOVERNORATES.map((gov) => (
                  <option key={gov} value={gov}>{gov}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">عنوان المكتب (اختياري)</label>
            <input name="office_address" placeholder="العنوان التفصيلي للمكتب" className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">البريد الإلكتروني *</label>
            <input name="email" type="email" dir="ltr" required className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">كلمة المرور (10+ أحرف) *</label>
              <input name="password" type="password" dir="ltr" required minLength={10} className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">تأكيد كلمة المرور *</label>
              <input name="confirm_password" type="password" dir="ltr" required minLength={10} className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm" />
            </div>
          </div>
          <button type="submit" disabled={pending} className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold text-sm transition disabled:opacity-60">
            {pending ? "جاري إنشاء مساحة المكتب..." : "إنشاء حساب المكتب الآن"}
          </button>
        </form>

        <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
          <span>لديك حساب بالفعل؟{" "}
            <Link href="/login" className="font-bold text-slate-900 hover:underline">
              تسجيل الدخول
            </Link>
          </span>
          <Link href="/knowledge/incorporation" className="font-bold text-amber-700 hover:underline">
            الدليل القانوني المجاني ←
          </Link>
        </div>
      </div>
    </div>
  );
}
