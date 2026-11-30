import crypto from "crypto";

export type EgyptianPaymentMethod =
  | "meeza_card"
  | "vodafone_cash_wallet"
  | "instapay_gateway"
  | "instapay_direct"
  | "vodafone_cash_direct";

export interface PaymobIntentionParams {
  merchantOrderId: string;
  amountEgp: number;
  planName: string;
  method: "meeza_card" | "vodafone_cash_wallet" | "instapay_gateway";
  customer: {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
  };
  redirectUrl: string;
}

function getIntegrationId(method: PaymobIntentionParams["method"]): number {
  const map = {
    meeza_card: process.env.PAYMOB_MEEZA_CARD_INTEGRATION_ID,
    vodafone_cash_wallet: process.env.PAYMOB_WALLET_INTEGRATION_ID,
    instapay_gateway: process.env.PAYMOB_INSTAPAY_INTEGRATION_ID,
  };
  const raw = map[method];
  const parsed = Number(raw);
  if (!raw || Number.isNaN(parsed) || parsed <= 0) {
    throw new Error(`معرّف ربط بوابة Paymob لوسيلة (${method}) غير مضبوط في .env.local`);
  }
  return parsed;
}

/**
 * إنشاء جلسة دفع موحدة عبر Paymob Unified Intention API (يدعم كروت ميزة، فودافون كاش والمحافظ، وإنستاباي)
 */
export async function createPaymobIntention(params: PaymobIntentionParams): Promise<{
  checkoutUrl: string;
  intentionId: string;
}> {
  const secretKey = process.env.PAYMOB_SECRET_KEY;
  const publicKey = process.env.PAYMOB_PUBLIC_KEY;
  if (!secretKey || !publicKey) {
    throw new Error("مفاتيح Paymob غير مفعلة بعد. يمكنك استخدام التحويل الفوري عبر إنستاباي أو فودافون كاش المباشر.");
  }

  const integrationId = getIntegrationId(params.method);
  const amountCents = Math.round(params.amountEgp * 100);

  const response = await fetch("https://accept.paymob.com/v1/intention/", {
    method: "POST",
    headers: {
      Authorization: `Token ${secretKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: amountCents,
      currency: "EGP",
      payment_methods: [integrationId],
      special_reference: params.merchantOrderId,
      redirection_url: params.redirectUrl,
      items: [
        {
          name: params.planName,
          amount: amountCents,
          description: `اشتراك منصة جمعياتي برو — ${params.planName}`,
          quantity: 1,
        },
      ],
      billing_data: {
        apartment: "NA",
        first_name: params.customer.firstName || "Lawyer",
        last_name: params.customer.lastName || "Firm",
        street: "Cairo",
        building: "NA",
        phone_number: params.customer.phone || "+201000000000",
        country: "EGY",
        email: params.customer.email,
        floor: "NA",
        state: "Cairo",
        city: "Cairo",
      },
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`فشل إنشاء جلسة الدفع في Paymob: ${errText.slice(0, 200)}`);
  }

  const data = (await response.json()) as { id: string; client_secret: string };
  const checkoutUrl = `https://accept.paymob.com/unifiedcheckout/?publicKey=${encodeURIComponent(
    publicKey
  )}&clientSecret=${encodeURIComponent(data.client_secret)}`;

  return { checkoutUrl, intentionId: data.id };
}

/**
 * التحقق التشفيري الصارم من توقيع Paymob HMAC-SHA512 لمنع تزوير إشعارات الدفع
 */
export function verifyPaymobHmac(obj: Record<string, any>, receivedHmac: string): boolean {
  const secret = process.env.PAYMOB_HMAC_SECRET;
  if (!secret || !receivedHmac) return false;

  // الترتيب الرسمي المعتمد من وثائق Paymob Accept
  const concatenated = [
    obj.amount_cents,
    obj.created_at,
    obj.currency,
    obj.error_occured,
    obj.has_parent_transaction,
    obj.id,
    obj.integration_id,
    obj.is_3d_secure,
    obj.is_auth,
    obj.is_capture,
    obj.is_refunded,
    obj.is_standalone_payment,
    obj.is_voided,
    obj.order?.id,
    obj.owner,
    obj.pending,
    obj.source_data?.pan,
    obj.source_data?.sub_type,
    obj.source_data?.type,
    obj.success,
  ]
    .map((v) => (v === undefined || v === null ? "" : String(v)))
    .join("");

  const computedHex = crypto.createHmac("sha512", secret).update(concatenated).digest("hex");

  const a = Buffer.from(computedHex, "utf8");
  const b = Buffer.from(receivedHmac.trim().toLowerCase(), "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
