import { redirect } from "next/navigation";
import { getAuthenticatedContext } from "@/lib/supabase/server";
import { approveDirectPaymentAction, rejectDirectPaymentAction } from "./actions";

export default async function AdminPaymentsPage() {
  const auth = await getAuthenticatedContext();
  if (!auth) redirect("/login");

  const { data: isAdmin } = await auth.supabase.rpc("is_platform_admin");
  if (!isAdmin) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-rose-700 font-bold">
        هذه الصفحة مخصصة لمدير المنصة فقط لمراجعة تحويلات إنستاباي وفودافون كاش.
      </div>
    );
  }

  const { data: pendingTxs } = await auth.supabase
    .from("payment_transactions")
    .select("id, plan_id, billing_cycle, amount_egp, payment_method, payer_identifier, receipt_reference, status, created_at, firm:firms(name, email)")
    .eq("status", "under_review")
    .order("created_at", { ascending: true });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900">مراجعة واعتماد تحويلات إنستاباي وفودافون كاش</h1>
        <p className="text-xs text-slate-500">اعتماد العملية يفعّل اشتراك مكتب المحاماة فوراً ويسجّل الحدث في سجل الأمان</p>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
        <table className="w-full text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
            <tr>
              <th className="p-3 text-start">المكتب</th>
              <th className="p-3 text-start">الباقة والمبلغ</th>
              <th className="p-3 text-start">الوسيلة وحساب المحوّل</th>
              <th className="p-3 text-start">رقم المرجع</th>
              <th className="p-3 text-start">إجراء</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(pendingTxs || []).map((tx) => {
              const firm = Array.isArray(tx.firm) ? tx.firm[0] : tx.firm;
              return (
                <tr key={tx.id}>
                  <td className="p-3 font-bold text-slate-900">{firm?.name || "-"}<br /><span className="text-slate-400 font-normal">{firm?.email}</span></td>
                  <td className="p-3 font-bold text-amber-700">{tx.plan_id} ({tx.billing_cycle}) — {tx.amount_egp} ج.م</td>
                  <td className="p-3">{tx.payment_method}<br /><span className="font-mono" dir="ltr">{tx.payer_identifier || "-"}</span></td>
                  <td className="p-3 font-mono font-bold" dir="ltr">{tx.receipt_reference}</td>
                  <td className="p-3 flex items-center gap-2">
                    <form action={approveDirectPaymentAction}>
                      <input type="hidden" name="tx_id" value={tx.id} />
                      <button type="submit" className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold">
                        اعتماد وتفعيل
                      </button>
                    </form>
                    <form action={rejectDirectPaymentAction}>
                      <input type="hidden" name="tx_id" value={tx.id} />
                      <button type="submit" className="px-3 py-1.5 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-700 font-bold">
                        رفض
                      </button>
                    </form>
                  </td>
                </tr>
              );
            })}
            {(!pendingTxs || pendingTxs.length === 0) && (
              <tr>
                <td colSpan={5} className="p-8 text-center text-slate-400">لا توجد تحويلات بانتظار المراجعة حالياً.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
