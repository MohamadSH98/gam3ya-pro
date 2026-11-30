"use client";

import { useState } from "react";
import { Cpu, FileUp, Loader2, ShieldCheck, ZoomIn, ZoomOut } from "lucide-react";
import type { ExtractedCompanyData } from "@/lib/ocr/schema";

const MODE_LABELS: Record<string, string> = {
  "gemini-cloud": "تمت القراءة عبر Gemini API السحابي",
  "ollama-vision": "تمت القراءة محلياً عبر Ollama Vision (سرية تامة)",
  "ollama-text": "تمت القراءة محلياً عبر Ollama Text (سرية تامة)",
};

export function OcrSplitView({ onExtracted }: { onExtracted: (data: ExtractedCompanyData) => void }) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isPdf, setIsPdf] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modeUsed, setModeUsed] = useState<string | null>(null);
  const [notes, setNotes] = useState<string[]>([]);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setNotes([]);
    setModeUsed(null);
    setIsPdf(file.type === "application/pdf");
    setPreviewUrl(URL.createObjectURL(file));

    setLoading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/ocr/extract", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "فشل استخراج البيانات من المستند.");
      } else {
        setModeUsed(json.modeUsed || null);
        setNotes(json.data.confidence_notes || []);
        onExtracted(json.data);
      }
    } catch {
      setError("تعذر الاتصال بمحرك الذكاء الاصطناعي. يرجى التأكد من تفعيل الإعدادات على الخادم.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Cpu className="w-5 h-5 text-amber-600" />
          <div>
            <h2 className="text-sm font-bold text-slate-900">القراءة الذكية للمستندات (Gemini أونلاين / Ollama محلي)</h2>
            <p className="text-xs text-slate-500">ارفع صورة أو PDF للسجل التجاري أو عقد التأسيس لملء الحقول تلقائياً ومراجعتها بصرياً</p>
          </div>
        </div>
        <label className="cursor-pointer px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-2">
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileUp className="w-4 h-4 text-amber-400" />}
          <span>{loading ? "جاري القراءة والاستخراج..." : "رفع سجل تجاري / عقد تأسيس"}</span>
          <input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={handleFileChange} className="hidden" />
        </label>
      </div>

      {modeUsed && (
        <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>{MODE_LABELS[modeUsed] || modeUsed} — يرجى مراجعة الحقول أدناه قبل الحفظ.</span>
        </div>
      )}

      {error && <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">{error}</div>}

      {notes.length > 0 && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-1">
          <p className="font-bold">تنبيهات للمراجعة اليدوية قبل الحفظ:</p>
          <ul className="list-disc ps-5">
            {notes.map((n, i) => <li key={i}>{n}</li>)}
          </ul>
        </div>
      )}

      {previewUrl && (
        <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-100">
          <div className="px-3 py-2 bg-slate-200/70 flex items-center justify-between text-xs">
            <span className="font-bold text-slate-700 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              معاينة المستند الأصلي للمطابقة البصرية
            </span>
            {!isPdf && (
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))} className="p-1 rounded bg-white border"><ZoomOut className="w-3.5 h-3.5" /></button>
                <button type="button" onClick={() => setZoom((z) => Math.min(2.5, z + 0.25))} className="p-1 rounded bg-white border"><ZoomIn className="w-3.5 h-3.5" /></button>
              </div>
            )}
          </div>
          <div className="max-h-96 overflow-auto p-3 flex justify-center">
            {isPdf ? (
              <iframe src={previewUrl} className="w-full h-80 rounded border bg-white" title="Document Preview" />
            ) : (
              <img src={previewUrl} alt="Document" style={{ transform: `scale(${zoom})`, transformOrigin: "top center" }} className="max-w-full rounded transition-transform" />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
