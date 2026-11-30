import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { verifyPaymobHmac } from "@/lib/payments/paymob";

/**
 * Paymob Server-to-Server Webhook (HMAC-SHA512 Verified + Idempotent)
 * يُستدعى تلقائياً من خوادم Paymob فور إتمام الدفع عبر كارت ميزة أو فودافون كاش أو إنستاباي
 */
export async function POST(request: Request) {
  try {
    const url = new URL(request.url);
    const receivedHmac = url.searchParams.get("hmac") || request.headers.get("hmac") || "";
    const payload = await request.json();
    const obj = payload?.obj;

    if (!obj || !verifyPaymobHmac(obj, receivedHmac)) {
      return NextResponse.json({ error: "Invalid HMAC signature" }, { status: 401 });
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json({ error: "Server billing configuration missing" }, { status: 500 });
    }

    // استخدام Service Role هنا حصراً بعد التحقق التشفيري من توقيع Paymob HMAC-SHA512
    const adminSupabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const merchantOrderId: string | undefined =
      obj.order?.merchant_order_id || obj.special_reference || obj.payment_key_claims?.extra?.merchant_order_id;
    const externalTxId = String(obj.id);
    const isSuccess = obj.success === true && obj.pending === false && obj.is_voided === false && obj.is_refunded === false;

    if (!merchantOrderId) {
      return NextResponse.json({ error: "Missing merchant_order_id" }, { status: 400 });
    }

    const { data: tx } = await adminSupabase
      .from("payment_transactions")
      .select("id, amount_egp, status")
      .eq("merchant_order_id", merchantOrderId)
      .single();

    if (!tx) {
      return NextResponse.json({ error: "Transaction not found" }, { status: 404 });
    }

    // التحقق من تطابق المبلغ المدفوع فعلياً بالقروش لمنع التلاعب بالمبلغ
    const expectedCents = tx.amount_egp * 100;
    if (isSuccess && Number(obj.amount_cents) >= expectedCents) {
      await adminSupabase.rpc("activate_subscription_for_tx", {
        p_tx_id: tx.id,
        p_external_tx_id: externalTxId,
        p_reviewer_id: null,
      });
    } else if (!isSuccess && tx.status === "pending") {
      await adminSupabase
        .from("payment_transactions")
        .update({ status: "failed", external_tx_id: externalTxId, raw_metadata: obj })
        .eq("id", tx.id);
    }

    return NextResponse.json({ received: true });
  } catch {
    return NextResponse.json({ error: "Webhook processing error" }, { status: 500 });
  }
}
