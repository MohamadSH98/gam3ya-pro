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
    const { data, error: err } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: "Authenticator App" });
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
    setStatus("تم تفعيل المصادقة الثنائية (TOTP 2FA) بنجاح لحماية حساب المكتب!");
    setQrDataUrl(null);
    setCode("");
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
      <div className="flex items-center gap-2">
        <ShieldCheck className="w-5 h-5 text-emerald-600" />
        <div>
          <h2 className="text-sm font-extrabold text-slate-900">المصادقة الثنائية (Google Authenticator / TOTP 2FA)</h2>
          <p className="text-xs text-slate-500">طبقة حماية إضافية إلزامية لمكاتب المحاماة ضد اختراق كلمات المرور</p>
        </div>
      </div>

      {status && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">{status}</div>}
      {error && <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">{error}</div>}

      {!qrDataUrl ? (
        <button
          type="button"
          onClick={startEnroll}
          className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-2"
        >
          <Smartphone className="w-4 h-4 text-amber-400" />
          <span>إعداد المصادقة الثنائية (QR Code)</span>
        </button>
      ) : (
        <form onSubmit={verifyCode} className="space-y-3">
          <p className="text-xs text-slate-600">امسح الرمز التالي بتطبيق Google Authenticator أو Authy ثم أدخل الرمز المكون من 6 أرقام:</p>
          <img src={qrDataUrl} alt="2FA QR Code" className="w-44 h-44 border rounded-xl p-2 bg-white" />
          <div className="flex items-center gap-2">
            <input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="123456"
              dir="ltr"
              maxLength={6}
              required
              className="w-40 rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono text-center"
            />
            <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold">
              تأكيد التفعيل
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
