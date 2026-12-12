import { redirect } from "next/navigation";
import { CreditCard } from "lucide-react";
import { getAuthenticatedContext } from "@/lib/supabase/server";
import { checkFirmAssemblyQuota } from "@/lib/billing/quota";
import { BillingCheckout } from "@/components/BillingCheckout";
import { ENABLE_BILLING_UI } from "@/lib/config/features";

export default async function BillingPage() {
  const auth = await getAuthenticatedContext();
  if (!auth) return null;
  if (!ENABLE_BILLING_UI && !auth.isAdmin) redirect("/dashboard");

  const [plansRes, txRes, quota] = await Promise.all([
    auth.supabase.from("subscription_plans").select("*").order("price_egp_monthly", { ascending: true }),
    auth.supabase
      .from("payment_transactions")
      .select("id, plan_id, amount_egp, payment_method, status, receipt_reference, created_at")
      .order("created_at", { ascending: false })
      .limit(15),
    checkFirmAssemblyQuota(auth.supabase, auth.profile.firm_id),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
          <CreditCard className="w-5 h-5 text-amber-600" />
          الباقة والاشتراك
        </h1>
        <p className="text-xs text-slate-500">
          باقتك الحالية: <strong>{quota.planName}</strong>
        </p>
      </div>

      {quota.planId === "launch_free_3m" && quota.allowed && (
        <section className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-6 shadow-sm sm:p-8">
          <p className="text-xs font-extrabold tracking-wide text-emerald-800">فترة الإطلاق المفتوحة · 90 يوماً</p>
          <h2 className="mt-2 text-2xl font-extrabold text-slate-900">ثلاثة أشهر مجانية من الوصول الكامل</h2>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
            جميع خصائص المنصة متاحة بلا حدود طوال فترة الإطلاق المجانية، بما في ذلك إدارة الشركات، وكتابة وتوليد الجمعيات العامة، وقراءة المستندات بالذكاء الاصطناعي.
          </p>
          <p className="mt-4 inline-flex rounded-full bg-white px-4 py-2 text-sm font-extrabold text-emerald-800 ring-1 ring-emerald-200">
            متبقي {quota.remainingDays.toLocaleString("ar-EG")} يومًا
          </p>
          <p className="mt-3 text-xs font-semibold text-slate-500">
            تُفعّل الباقات المدفوعة تلقائياً بعد انتهاء فترة الإطلاق المجانية.
          </p>
        </section>
      )}

      <section className="space-y-4">
        <div>
          <h2 className="text-sm font-extrabold text-slate-800">الباقات المدفوعة ووسائل الدفع</h2>
          <p className="mt-1 text-xs text-slate-500">تظل خيارات الاشتراك والتحويل متاحة للمكاتب التي ترغب في اختيار باقة مدفوعة.</p>
        </div>
        <BillingCheckout
          plans={(plansRes.data || []).filter((plan) => !["trial", "launch_free_3m"].includes(plan.id)) as any}
          instapayIpa={process.env.NEXT_PUBLIC_INSTAPAY_IPA || "yourname@instapay"}
          instapayName={process.env.NEXT_PUBLIC_INSTAPAY_ACCOUNT_NAME || "منصة قَيد"}
          vodafoneNumber={process.env.NEXT_PUBLIC_VODAFONE_CASH_NUMBER || "01000000000"}
        />
      </section>

      {/* سجل الفواتير والمدفوعات */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
        <h2 className="text-sm font-extrabold text-slate-900">سجل معاملات الدفع</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-2 text-start">الباقة</th>
                <th className="py-2 text-start">المبلغ</th>
                <th className="py-2 text-start">الوسيلة</th>
                <th className="py-2 text-start">المرجع</th>
                <th className="py-2 text-start">الحالة</th>
                <th className="py-2 text-start">التاريخ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(txRes.data || []).map((t) => (
                <tr key={t.id}>
                  <td className="py-2.5 font-bold">{t.plan_id}</td>
                  <td className="py-2.5 font-bold text-amber-700">{t.amount_egp} ج.م</td>
                  <td className="py-2.5">{t.payment_method}</td>
                  <td className="py-2.5 font-mono" dir="ltr">{t.receipt_reference || "-"}</td>
                  <td className="py-2.5 font-bold">{t.status}</td>
                  <td className="py-2.5 text-slate-500">{new Date(t.created_at).toLocaleString("ar-EG")}</td>
                </tr>
              ))}
              {(!txRes.data || txRes.data.length === 0) && (
                <tr>
                  <td colSpan={6} className="py-5 text-center text-slate-400">لا توجد معاملات دفع مسجلة بعد.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
