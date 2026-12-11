"use client";

import { useActionState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building,
  Lock,
  Mail,
  MapPin,
  Phone,
  Scale,
  ShieldCheck,
  User,
} from "lucide-react";
import { EGYPTIAN_GOVERNORATES } from "@/lib/legal/knowledge-base";
import { registerFirmAction } from "../actions";

export default function RegisterPage() {
  const [state, action, pending] = useActionState(registerFirmAction, null);

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col justify-center py-10 px-4 sm:px-6 relative overflow-hidden">
      <div className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-blue-600/20 blur-3xl rounded-full" />

      <div className="relative w-full max-w-lg mx-auto">
        <div className="text-center mb-6">
          <Link href="/" className="inline-flex items-center gap-3">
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
          <div className="mb-5">
            <h2 className="text-2xl font-bold text-slate-900">إنشاء حساب مكتب جديد</h2>
            <p className="text-sm text-slate-500 mt-1">
              ابدأ مجاناً بتوليد محاضر الجمعيات وعقود التعديل وحفظ ملفات شركاتك بأعلى أمان
            </p>
          </div>

          <div className="mb-5 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 flex items-start gap-2.5 text-xs text-emerald-800">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>
              بيانات شركاتك ومستنداتك مشفرة بالكامل (AES-256-GCM) ومقصورة على حسابك فقط، مع إمكانية الحذف النهائي في أي وقت.
            </span>
          </div>

          {state?.error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl mb-4 text-sm font-medium">
              {state.error}
            </div>
          )}

          <form action={action} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                اسم المكتب أو المحامي *
              </label>
              <div className="relative">
                <Building className="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5" />
                <input
                  type="text"
                  name="firm_name"
                  required
                  className="w-full pr-10 pl-4 py-2.5 border border-slate-300 rounded-xl text-sm bg-slate-50/50"
                  placeholder="مكتب المستشار / ... للمحاماة وتأسيس الشركات"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                اسم المحامي المسؤول (صاحب المكتب) *
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5" />
                <input
                  type="text"
                  name="owner_name"
                  required
                  className="w-full pr-10 pl-4 py-2.5 border border-slate-300 rounded-xl text-sm bg-slate-50/50"
                  placeholder="الاسم بالكامل"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  رقم الموبايل *
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5" />
                  <input
                    type="tel"
                    name="phone"
                    required
                    className="w-full pr-10 pl-3 py-2.5 border border-slate-300 rounded-xl text-sm bg-slate-50/50"
                    placeholder="01xxxxxxxxx"
                    dir="ltr"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  المحافظة *
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5 pointer-events-none" />
                  <select
                    name="governorate"
                    required
                    defaultValue="القاهرة"
                    className="w-full pr-10 pl-3 py-2.5 border border-slate-300 rounded-xl text-sm bg-slate-50/50"
                  >
                    {EGYPTIAN_GOVERNORATES.map((gov) => (
                      <option key={gov} value={gov}>
                        {gov}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                البريد الإلكتروني *
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5" />
                <input
                  type="email"
                  name="email"
                  required
                  className="w-full pr-10 pl-4 py-2.5 border border-slate-300 rounded-xl text-sm bg-slate-50/50"
                  placeholder="example@lawfirm.com"
                  dir="ltr"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                عنوان المكتب (اختياري)
              </label>
              <input
                type="text"
                name="office_address"
                className="w-full px-4 py-2.5 border border-slate-300 rounded-xl text-sm bg-slate-50/50"
                placeholder="العنوان التفصيلي للمكتب"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  كلمة المرور (10+ أحرف) *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
                  <input
                    type="password"
                    name="password"
                    required
                    minLength={10}
                    className="w-full pr-9 pl-3 py-2.5 border border-slate-300 rounded-xl text-sm bg-slate-50/50"
                    placeholder="10+ أحرف"
                    dir="ltr"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  تأكيد كلمة المرور *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
                  <input
                    type="password"
                    name="confirm_password"
                    required
                    minLength={10}
                    className="w-full pr-9 pl-3 py-2.5 border border-slate-300 rounded-xl text-sm bg-slate-50/50"
                    placeholder="أعد الكتابة"
                    dir="ltr"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={pending}
              className="w-full py-3.5 bg-gradient-to-l from-blue-700 to-indigo-700 hover:from-blue-600 hover:to-indigo-600 text-white font-bold rounded-xl transition-all shadow-lg shadow-blue-700/20 disabled:opacity-50 mt-2"
            >
              {pending ? "جاري إنشاء حساب المكتب..." : "إنشاء حساب مجاني"}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-100 flex items-center justify-between text-sm">
            <span className="text-slate-500">
              لديك حساب؟{" "}
              <Link href="/login" className="text-blue-700 font-bold hover:underline">
                تسجيل الدخول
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
        </div>
      </div>
    </div>
  );
}
