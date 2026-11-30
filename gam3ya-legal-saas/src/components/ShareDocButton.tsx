"use client";

import { useState } from "react";
import { Mail, Send, X } from "lucide-react";
import { shareDocumentByEmailAction } from "@/app/(dashboard)/assemblies/actions";

export function ShareDocButton({ documentId }: { documentId: string }) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<{ ok?: boolean; msg: string } | null>(null);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    setFeedback(null);
    const res = await shareDocumentByEmailAction(documentId, email);
    setSending(false);
    if (res.error) setFeedback({ ok: false, msg: res.error });
    else {
      setFeedback({ ok: true, msg: "تم إرسال رابط التحميل المشفر المؤقت (صالح 30 دقيقة)." });
      setEmail("");
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1 text-xs font-bold text-slate-700 hover:text-amber-600"
      >
        <Mail className="w-3.5 h-3.5" />
        <span>إرسال رابط آمن</span>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="text-sm font-extrabold text-slate-900">إرسال رابط تحميل مشفر ومؤقت</h3>
              <button type="button" onClick={() => setOpen(false)}><X className="w-4 h-4 text-slate-400" /></button>
            </div>
            <p className="text-xs text-slate-500">لا يتم إرسال ملفات العميل كمرفق خام؛ يُرسل رابط ينتهي تلقائياً بعد 30 دقيقة و3 تحميلات فقط.</p>
            <form onSubmit={handleSend} className="space-y-3">
              <input
                type="email"
                dir="ltr"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="client-or-lawyer@email.com"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              {feedback && (
                <div className={`p-2.5 rounded-xl text-xs font-bold ${feedback.ok ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-700"}`}>
                  {feedback.msg}
                </div>
              )}
              <button
                type="submit"
                disabled={sending}
                className="w-full py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{sending ? "جاري الإرسال..." : "إرسال الرابط الآمن"}</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
