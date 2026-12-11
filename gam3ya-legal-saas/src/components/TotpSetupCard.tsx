"use client";

import { useState } from "react";
import QRCode from "qrcode";
import { ShieldCheck, Smartphone } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export function TotpSetupCard() {
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [factorId, setFactorId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function startEnroll() {
    setError(null);
    setStatus(null);
    const supabase = createClient();
    const { data, error: err } = await supabase.auth.mfa.enroll({
      factorType: "totp",
      friendlyName: "Authenticator App",
    });
    if (err || !data) {
      setError(err?.message || "تعذر بدء تفعيل المصادقة الثنائية.");
      return;
    }
    setFactorId(data.id);
    const qr = await QRCode.toDataURL(data.totp.uri);
    setQrDataUrl(qr);
  }

  async function verifyCode(e: React.FormEvent) {
    e.preventDefault();
    if (!factorId) return;
    setError(null);
    const supabase = createClient();
    const { data: challenge, error: chErr } = await supabase.auth.mfa.challenge({ factorId });
    if (chErr || !challenge) {
      setError(chErr?.message || "فشل التحدي الأمني.");
      return;
    }
    const { error: verErr } = await supabase.auth.mfa.verify({
      factorId,
      challengeId: challenge.id,
      code: code.trim(),
    });
    if (verErr) {
      setError("الرمز المكون من 6 أرقام غير صحيح.");
      return;
    }
    setStatus("تم تفعيل المصادقة الثنائية لحماية حساب المكتب بنجاح!");
    setQrDataUrl(null);
    setCode("");
  }

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
      <div className="flex items-start gap-2.5">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-sm font-extrabold text-slate-900">المصادقة الثنائية لحماية الحساب</h2>
          <p className="mt-0.5 text-xs leading-5 text-slate-500">
            عبر تطبيق Google Authenticator أو Authy لحماية بيانات ومستندات مكتبك
          </p>
        </div>
      </div>

      {status && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-bold text-emerald-800">
          {status}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-bold text-rose-700">
          {error}
        </div>
      )}

      {!qrDataUrl ? (
        <button
          type="button"
          onClick={startEnroll}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-blue-700 to-indigo-700 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:from-blue-600 hover:to-indigo-600"
        >
          <Smartphone className="h-4 w-4" />
          <span>إعداد المصادقة الثنائية عبر QR</span>
        </button>
      ) : (
        <form onSubmit={verifyCode} className="space-y-3">
          <p className="text-xs leading-5 text-slate-600">
            امسح الرمز التالي بتطبيق المصادقة ثم أدخل الرمز المكون من 6 أرقام:
          </p>
          <img
            src={qrDataUrl}
            alt="رمز تفعيل المصادقة الثنائية"
            className="mx-auto h-40 w-40 rounded-xl border bg-white p-2"
          />
          <div className="flex items-center gap-2">
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="123456"
              dir="ltr"
              maxLength={6}
              required
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-center font-mono text-sm"
            />
            <button
              type="submit"
              className="shrink-0 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-emerald-700"
            >
              تأكيد
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
