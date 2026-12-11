"use client";

import { useState } from "react";
import { Building2, Check, CheckCircle2, CreditCard, Landmark, Loader2, ShieldCheck, Smartphone } from "lucide-react";

interface PlanItem {
  id: string;
  name_ar: string;
  price_egp_monthly: number;
  price_egp_yearly: number;
  features: string[];
}

type PayMethod =
  | "instapay_direct"
  | "vodafone_cash_direct"
  | "meeza_card"
  | "vodafone_cash_wallet"
  | "instapay_gateway";

export function BillingCheckout({
  plans,
  instapayIpa,
  instapayName,
  vodafoneNumber,
}: {
  plans: PlanItem[];
  instapayIpa: string;
  instapayName: string;
  vodafoneNumber: string;
}) {
  const [cycle, setCycle] = useState<"monthly" | "yearly">("monthly");
  const [selectedPlan, setSelectedPlan] = useState<PlanItem | null>(null);
  const [method, setMethod] = useState<PayMethod>("instapay_direct");
  const [payerId, setPayerId] = useState("");
  const [receiptRef, setReceiptRef] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  async function handleCheckout(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedPlan) return;
    setError(null);
    setSuccessMsg(null);
    setLoading(true);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan_id: selectedPlan.id,
          billing_cycle: cycle,
          payment_method: method,
          payer_identifier: payerId || undefined,
          receipt_reference: receiptRef || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "تعذر إتمام عملية الدفع.");
      } else if (json.mode === "gateway_redirect" && json.checkoutUrl) {
        window.location.href = json.checkoutUrl;
      } else {
        setSuccessMsg(json.message || "تم تسجيل طلب الاشتراك بنجاح وجاري التفعيل.");
        setReceiptRef("");
      }
    } catch {
      setError("حدث خطأ في الاتصال بالخادم.");
    } finally {
      setLoading(false);
    }
  }

  if (plans.length === 0) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6 shadow-sm space-y-2">
        <div className="flex items-center gap-2 text-emerald-900 font-extrabold text-base">
          <ShieldCheck className="h-5 w-5 text-emerald-600" />
          <span>المنصة مجانية بالكامل خلال مرحلة الإطلاق الحالية (v1)</span>
        </div>
        <p className="text-xs leading-6 text-emerald-900">
          جميع أدوات قاعدة المعرفة وكتابة الجمعيات وحفظ بيانات شركاتك متاحة الآن مجاناً بدون
          رسوم اشتراك. سيتم الإعلان عن باقات الاشتراك اختيارياً في المراحل القادمة.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Monthly vs Yearly Toggle */}
      <div className="flex w-fit items-center gap-2 rounded-xl border border-slate-200 bg-white p-1.5">
        <button
          type="button"
          onClick={() => setCycle("monthly")}
          className={`rounded-lg px-4 py-1.5 text-xs font-extrabold transition ${
            cycle === "monthly" ? "bg-blue-700 text-white" : "text-slate-600 hover:text-slate-900"
          }`}
        >
          دفع شهري
        </button>
        <button
          type="button"
          onClick={() => setCycle("yearly")}
          className={`rounded-lg px-4 py-1.5 text-xs font-extrabold transition ${
            cycle === "yearly" ? "bg-blue-700 text-white" : "text-slate-600 hover:text-slate-900"
          }`}
        >
          دفع سنوي (شهران مجاناً — خصم 17%)
        </button>
      </div>

      {/* Plan Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        {plans.map((plan) => {
          const price = cycle === "yearly" ? plan.price_egp_yearly : plan.price_egp_monthly;
          const isSelected = selectedPlan?.id === plan.id;
          return (
            <div
              key={plan.id}
              className={`flex flex-col justify-between space-y-4 rounded-2xl border bg-white p-5 shadow-sm transition ${
                isSelected ? "border-blue-600 ring-2 ring-blue-500/20" : "border-slate-200"
              }`}
            >
              <div className="space-y-2">
                <h2 className="text-base font-extrabold text-slate-900">{plan.name_ar}</h2>
                <p className="text-2xl font-extrabold text-blue-700">
                  {price === 0 ? "مجاناً" : `${price.toLocaleString("ar-EG")} ج.م`}
                  {price > 0 && (
                    <span className="text-xs font-semibold text-slate-500">
                      {" "}
                      / {cycle === "yearly" ? "سنوياً" : "شهرياً"}
                    </span>
                  )}
                </p>
                <ul className="space-y-1.5 pt-2 text-xs text-slate-600">
                  {(plan.features || []).map((f, i) => (
                    <li key={i} className="flex items-start gap-1.5">
                      <Check className="h-4 w-4 shrink-0 text-emerald-600" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
              {plan.id !== "trial" ? (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPlan(plan);
                    setError(null);
                    setSuccessMsg(null);
                  }}
                  className={`w-full rounded-xl py-2.5 text-xs font-extrabold transition ${
                    isSelected
                      ? "bg-blue-700 text-white"
                      : "bg-slate-100 text-slate-800 hover:bg-blue-50 hover:text-blue-700"
                  }`}
                >
                  {isSelected ? "الباقة المختارة للدفع" : "اختر هذه الباقة"}
                </button>
              ) : (
                <div className="py-2 text-center text-xs font-bold text-slate-400">
                  مفعلة تلقائياً عند التسجيل
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Payment Method Selector */}
      {selectedPlan && (
        <form
          onSubmit={handleCheckout}
          className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                إتمام الاشتراك في «{selectedPlan.name_ar}»
              </h3>
              <p className="text-xs text-slate-500">اختر وسيلة الدفع المصرية المفضلة لديك</p>
            </div>
            <span className="text-lg font-extrabold text-blue-700">
              {(cycle === "yearly"
                ? selectedPlan.price_egp_yearly
                : selectedPlan.price_egp_monthly
              ).toLocaleString("ar-EG")}{" "}
              ج.م
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2 lg:grid-cols-5">
            {(
              [
                { id: "instapay_direct", title: "إنستاباي فوري (IPA)", sub: "تحويل مباشر بدون عمولة", icon: Landmark },
                { id: "vodafone_cash_direct", title: "فودافون كاش مباشر", sub: "تحويل فوري + رقم المرجع", icon: Smartphone },
                { id: "meeza_card", title: "كروت ميزة / فيزا", sub: "دفع آلي عبر Paymob", icon: CreditCard },
                { id: "vodafone_cash_wallet", title: "محافظ إلكترونية آلياً", sub: "فودافون / اتصالات / أورنج", icon: Smartphone },
                { id: "instapay_gateway", title: "إنستاباي (بوابة آلية)", sub: "تفعيل لحظي عبر Paymob", icon: Building2 },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              const active = method === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setMethod(opt.id)}
                  className={`space-y-1 rounded-xl border p-3 text-start transition ${
                    active
                      ? "border-blue-600 bg-blue-50/70 text-slate-900"
                      : "border-slate-200 text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <Icon className={`h-4 w-4 ${active ? "text-blue-700" : "text-slate-400"}`} />
                  <p className="font-extrabold">{opt.title}</p>
                  <p className="text-[11px] text-slate-500">{opt.sub}</p>
                </button>
              );
            })}
          </div>

          {(method === "instapay_direct" || method === "vodafone_cash_direct") && (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
              {method === "instapay_direct" ? (
                <div className="space-y-1">
                  <p className="font-extrabold text-slate-900">
                    بيانات التحويل عبر تطبيق إنستاباي (InstaPay):
                  </p>
                  <p>
                    عنوان الدفع (IPA):{" "}
                    <strong className="font-mono text-blue-700" dir="ltr">
                      {instapayIpa}
                    </strong>
                  </p>
                  <p>
                    اسم الحساب: <strong>{instapayName}</strong>
                  </p>
                </div>
              ) : (
                <div className="space-y-1">
                  <p className="font-extrabold text-slate-900">
                    بيانات التحويل عبر فودافون كاش (Vodafone Cash):
                  </p>
                  <p>
                    رقم المحفظة:{" "}
                    <strong className="font-mono text-blue-700" dir="ltr">
                      {vodafoneNumber}
                    </strong>
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 pt-2 md:grid-cols-2">
                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    {method === "instapay_direct"
                      ? "حساب إنستاباي المحوّل منه"
                      : "رقم المحفظة المحوّل منها"}
                  </label>
                  <input
                    value={payerId}
                    onChange={(e) => setPayerId(e.target.value)}
                    placeholder={method === "instapay_direct" ? "example@instapay" : "010xxxxxxxx"}
                    dir="ltr"
                    required
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    رقم مرجع العملية (Transaction Reference)
                  </label>
                  <input
                    value={receiptRef}
                    onChange={(e) => setReceiptRef(e.target.value)}
                    placeholder="أدخل الرقم المرجعي الظاهر في الإيصال"
                    dir="ltr"
                    required
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
              </div>
            </div>
          )}

          {method === "vodafone_cash_wallet" && (
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                رقم المحفظة الإلكترونية (فودافون كاش / أورنج / اتصالات)
              </label>
              <input
                value={payerId}
                onChange={(e) => setPayerId(e.target.value)}
                placeholder="010xxxxxxxx"
                dir="ltr"
                required
                className="w-full max-w-sm rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-bold text-rose-700">
              {error}
            </div>
          )}
          {successMsg && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-bold text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex items-center gap-2 rounded-xl bg-gradient-to-l from-blue-700 to-indigo-700 px-6 py-2.5 text-sm font-bold text-white hover:from-blue-600 hover:to-indigo-600 disabled:opacity-50"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>
              {method === "instapay_direct" || method === "vodafone_cash_direct"
                ? "تأكيد إرسال التحويل وتفعيل الباقة"
                : "الانتقال لبوابة الدفع الآمنة (Paymob)"}
            </span>
          </button>
        </form>
      )}
    </div>
  );
}
