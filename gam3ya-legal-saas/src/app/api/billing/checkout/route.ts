import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedContext } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { createPaymobIntention } from "@/lib/payments/paymob";
import { ENABLE_BILLING_UI } from "@/lib/config/features";

const CheckoutSchema = z.object({
  plan_id: z.enum(["basic", "pro", "enterprise"]),
  billing_cycle: z.enum(["monthly", "yearly"]).default("monthly"),
  payment_method: z.enum([
    "meeza_card",
    "vodafone_cash_wallet",
    "instapay_gateway",
    "instapay_direct",
    "vodafone_cash_direct",
  ]),
  payer_identifier: z.string().trim().max(100).optional(),
  receipt_reference: z.string().trim().max(120).optional(),
});

export async function POST(request: Request) {
  try {
    const auth = await getAuthenticatedContext();
    if (!auth) {
      return NextResponse.json({ error: "غير مصرح. يرجى تسجيل الدخول أولاً." }, { status: 401 });
    }
    if (!ENABLE_BILLING_UI && !auth.isAdmin) {
      return NextResponse.json({ error: "غير متاح." }, { status: 404 });
    }

    const rate = await checkRateLimit("auth", `checkout:${auth.profile.firm_id}`);
    if (!rate.success) {
      return NextResponse.json({ error: "طلبات دفع كثيرة. يرجى المحاولة بعد دقائق." }, { status: 429 });
    }

    const body = await request.json();
    const parsed = CheckoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "بيانات الاشتراك أو وسيلة الدفع غير صالحة." }, { status: 400 });
    }

    const { plan_id, billing_cycle, payment_method, payer_identifier, receipt_reference } = parsed.data;

    // قراءة السعر حصراً من قاعدة البيانات (يمنع التلاعب بالسعر من المتصفح)
    const { data: plan, error: planErr } = await auth.supabase
      .from("subscription_plans")
      .select("id, name_ar, price_egp_monthly, price_egp_yearly")
      .eq("id", plan_id)
      .eq("is_active", true)
      .single();

    if (planErr || !plan) {
      return NextResponse.json({ error: "الباقة المختارة غير متاحة." }, { status: 404 });
    }

    const amountEgp = billing_cycle === "yearly" ? plan.price_egp_yearly : plan.price_egp_monthly;
    const merchantOrderId = `GM3-${Date.now()}-${crypto.randomBytes(4).toString("hex")}`;

    // المسار 1: تحويل مباشر فوري (إنستاباي @instapay أو فودافون كاش مع رقم المرجع)
    if (payment_method === "instapay_direct" || payment_method === "vodafone_cash_direct") {
      if (!receipt_reference || receipt_reference.length < 4) {
        return NextResponse.json(
          { error: "يرجى إدخال رقم مرجع التحويل (الرقم المرجعي من تطبيق إنستاباي أو رسالة فودافون كاش)." },
          { status: 400 }
        );
      }

      const { data: tx, error: txErr } = await auth.supabase
        .from("payment_transactions")
        .insert({
          firm_id: auth.profile.firm_id,
          user_id: auth.user.id,
          plan_id: plan.id,
          billing_cycle,
          amount_egp: amountEgp,
          payment_method,
          provider: "direct_transfer",
          merchant_order_id: merchantOrderId,
          payer_identifier: payer_identifier || null,
          receipt_reference,
          status: "under_review",
        })
        .select("id, merchant_order_id")
        .single();

      if (txErr || !tx) {
        return NextResponse.json({ error: "تعذر تسجيل طلب التحويل." }, { status: 500 });
      }

      return NextResponse.json({
        mode: "direct_transfer",
        transactionId: tx.id,
        merchantOrderId: tx.merchant_order_id,
        message: "تم استلام بيانات التحويل بنجاح وجاري المراجعة والتفعيل الفوري لباقتك.",
      });
    }

    // المسار 2: بوابة Paymob الموحدة (كروت ميزة، فودافون كاش، إنستاباي)
    const { data: tx, error: txErr } = await auth.supabase
      .from("payment_transactions")
      .insert({
        firm_id: auth.profile.firm_id,
        user_id: auth.user.id,
        plan_id: plan.id,
        billing_cycle,
        amount_egp: amountEgp,
        payment_method,
        provider: "paymob",
        merchant_order_id: merchantOrderId,
        status: "pending",
      })
      .select("id")
      .single();

    if (txErr || !tx) {
      return NextResponse.json({ error: "تعذر إنشاء فاتورة الدفع." }, { status: 500 });
    }

    const nameParts = auth.profile.full_name.trim().split(/\s+/);
    const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/+$/, "");

    const { checkoutUrl } = await createPaymobIntention({
      merchantOrderId,
      amountEgp,
      planName: plan.name_ar,
      method: payment_method,
      customer: {
        firstName: nameParts[0] || "Lawyer",
        lastName: nameParts.slice(1).join(" ") || "Firm",
        email: auth.profile.email,
        phone: payer_identifier || "+201000000000",
      },
      redirectUrl: `${appUrl}/billing?payment=returning&order=${encodeURIComponent(merchantOrderId)}`,
    });

    return NextResponse.json({
      mode: "gateway_redirect",
      checkoutUrl,
      merchantOrderId,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "حدث خطأ أثناء تجهيز عملية الدفع.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
