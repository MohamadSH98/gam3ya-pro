"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building,
  Eye,
  EyeOff,
  Lock,
  Mail,
  MapPin,
  Phone,
  Scale,
  ShieldCheck,
  User,
} from "lucide-react";
import { PublicKnowledgeNav } from "@/components/PublicKnowledgeNav";
import { EGYPTIAN_GOVERNORATES } from "@/lib/legal/knowledge-base";
import { registerFirmAction } from "../actions";

export default function RegisterPage() {
  const [state, action, pending] = useActionState(registerFirmAction, null);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const passwordValid = password.length >= 10;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <PublicKnowledgeNav />

      <main className="flex flex-1 items-center justify-center px-4 py-8 sm:px-6">
        <div className="w-full max-w-2xl">
          <div className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xl shadow-slate-200/60 sm:p-8">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 shadow-md shadow-blue-600/20">
                  <Scale className="h-5 w-5 text-white" />
                </div>
                <div>
                  <h1 className="text-xl font-extrabold text-slate-900">إنشاء حساب مكتب جديد</h1>
                  <p className="text-xs text-slate-500">
                    منصة محامي الشركات وإجراءات هيئة الاستثمار — مجانية في الإطلاق
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-800">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                تشفير AES-256 وعزل كامل
              </span>
            </div>

            {state?.error && (
              <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
                {state.error}
              </div>
            )}

            <form action={action} className="space-y-3.5">
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    اسم المكتب أو المحامي *
                  </label>
                  <div className="relative">
                    <Building className="pointer-events-none absolute right-3 top-3 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      name="firm_name"
                      required
                      className="w-full rounded-xl border border-slate-300 bg-slate-50/70 py-2.5 pl-3 pr-9 text-sm"
                      placeholder="مثال: مكتب المستشار للمحاماة"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    اسم المحامي المسؤول *
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute right-3 top-3 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      name="owner_name"
                      required
                      className="w-full rounded-xl border border-slate-300 bg-slate-50/70 py-2.5 pl-3 pr-9 text-sm"
                      placeholder="الاسم بالكامل"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    رقم الموبايل *
                  </label>
                  <div className="relative">
                    <Phone className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                    <input
                      type="tel"
                      name="phone"
                      required
                      className="w-full rounded-xl border border-slate-300 bg-slate-50/70 py-2.5 pl-9 pr-3 text-left text-sm"
                      placeholder="01xxxxxxxxx"
                      dir="ltr"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    المحافظة *
                  </label>
                  <div className="relative">
                    <MapPin className="pointer-events-none absolute right-3 top-3 h-4 w-4 text-slate-400" />
                    <select
                      name="governorate"
                      required
                      defaultValue="القاهرة"
                      className="w-full rounded-xl border border-slate-300 bg-slate-50/70 py-2.5 pl-3 pr-9 text-sm"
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

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    البريد الإلكتروني *
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                    <input
                      type="email"
                      name="email"
                      required
                      className="w-full rounded-xl border border-slate-300 bg-slate-50/70 py-2.5 pl-9 pr-3 text-left text-sm"
                      placeholder="example@lawfirm.com"
                      dir="ltr"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    عنوان المكتب (اختياري)
                  </label>
                  <input
                    type="text"
                    name="office_address"
                    className="w-full rounded-xl border border-slate-300 bg-slate-50/70 px-3.5 py-2.5 text-sm"
                    placeholder="العنوان التفصيلي للمكتب"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="block text-xs font-bold text-slate-700">
                      كلمة المرور (10+ أحرف) *
                    </label>
                    {password.length > 0 && (
                      <span
                        className={`text-[10px] font-bold ${
                          passwordValid ? "text-emerald-600" : "text-amber-700"
                        }`}
                      >
                        {passwordValid ? "طول مناسب ✓" : `${password.length}/10`}
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute right-3 top-3 h-4 w-4 text-slate-400" />
                    <input
                      type={showPassword ? "text" : "password"}
                      name="password"
                      required
                      minLength={10}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-slate-50/70 py-2.5 pl-9 pr-9 text-left text-sm"
                      placeholder="••••••••••"
                      dir="ltr"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                      className="absolute left-2.5 top-2 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    تأكيد كلمة المرور *
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute right-3 top-3 h-4 w-4 text-slate-400" />
                    <input
                      type={showConfirm ? "text" : "password"}
                      name="confirm_password"
                      required
                      minLength={10}
                      className="w-full rounded-xl border border-slate-300 bg-slate-50/70 py-2.5 pl-9 pr-9 text-left text-sm"
                      placeholder="••••••••••"
                      dir="ltr"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirm((v) => !v)}
                      aria-label={showConfirm ? "إخفاء تأكيد كلمة المرور" : "إظهار تأكيد كلمة المرور"}
                      className="absolute left-2.5 top-2 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    >
                      {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={pending}
                className="mt-1 w-full rounded-xl bg-gradient-to-l from-blue-700 to-indigo-700 py-3 text-sm font-bold text-white shadow-md shadow-blue-700/20 transition-all hover:from-blue-600 hover:to-indigo-600 disabled:opacity-50"
              >
                {pending ? "جاري إنشاء حساب المكتب..." : "إنشاء حساب مجاني"}
              </button>
            </form>

            <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-xs sm:text-sm">
              <span className="text-slate-600">
                لديك حساب بالفعل؟{" "}
                <Link href="/login" className="font-bold text-blue-700 hover:underline">
                  تسجيل الدخول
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

            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-center">
              <div className="flex flex-wrap items-center justify-center gap-2 text-[11px]">
                <span className="font-bold text-slate-600">تصفح مجاناً بدون حساب:</span>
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
          </div>
        </div>
      </main>
    </div>
  );
}
