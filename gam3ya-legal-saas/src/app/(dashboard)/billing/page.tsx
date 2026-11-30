import { CreditCard } from "lucide-react";
import { getAuthenticatedContext } from "@/lib/supabase/server";
import { checkFirmAssemblyQuota } from "@/lib/billing/quota";
import { BillingCheckout } from "@/components/BillingCheckout";

export default async function BillingPage() {
  const auth = await getAuthenticatedContext();
  if (!auth) return null;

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
          الاشتراك الشهري وبوابات الدفع المصرية
        </h1>
        <p className="text-xs text-slate-500">
          باقتك الحالية: <strong>{quota.planName}</strong> — الاستهلاك هذا الشهر: <strong>{quota.usedThisMonth}</strong> — تدعم إنستاباي وفودافون كاش وكروت ميزة
        </p>
      </div>

      <BillingCheckout
        plans={(plansRes.data || []) as any}
        instapayIpa={process.env.NEXT_PUBLIC_INSTAPAY_IPA || "yourname@instapay"}
        instapayName={process.env.NEXT_PUBLIC_INSTAPAY_ACCOUNT_NAME || "منصة جمعياتي برو"}
        vodafoneNumber={process.env.NEXT_PUBLIC_VODAFONE_CASH_NUMBER || "01000000000"}
      />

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
