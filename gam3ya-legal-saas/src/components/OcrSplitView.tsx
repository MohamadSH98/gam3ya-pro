"use client";

import { useEffect, useState } from "react";
import { Cpu, FileText, Loader2, ShieldCheck, ZoomIn, ZoomOut } from "lucide-react";
import type { ExtractedCompanyData } from "@/lib/ocr/schema";
import { extractTextInBrowser } from "@/lib/ocr/client-ocr";
import { GuidedUploadZone } from "@/components/ui/GuidedUploadZone";
import { OcrProgressStepper } from "@/components/ui/OcrProgressStepper";

const MODE_LABELS: Record<string, string> = {
  "mistral-ocr": "تمت القراءة بدقة عبر Mistral OCR",
  "groq-ocr": "تمت القراءة المجانية بدقة عبر Groq AI + OCR",
  "gemini-cloud": "تمت القراءة بنجاح عبر",
};

export function OcrSplitView({ onExtracted }: { onExtracted: (data: ExtractedCompanyData) => void }) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewFile, setPreviewFile] = useState<File | null>(null);
  const [zoom, setZoom] = useState(1);
  const [loading, setLoading] = useState(false);
  const [ocrStatus, setOcrStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [modeUsed, setModeUsed] = useState<string | null>(null);
  const [modelUsed, setModelUsed] = useState<string | null>(null);
  const [notes, setNotes] = useState<string[]>([]);

  useEffect(() => {
    if (!previewUrl) return;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  async function extractFile(file: File) {
    setError(null);
    setNotes([]);
    setModeUsed(null);
    setModelUsed(null);
    setOcrStatus(null);
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);

      const lower = file.name.toLowerCase();
      const isPdfOrImage =
        file.type === "application/pdf" ||
        lower.endsWith(".pdf") ||
        file.type.startsWith("image/");

      if (isPdfOrImage) {
        const extractedText = await extractTextInBrowser(file, (msg) => setOcrStatus(msg));
        if (extractedText.trim()) {
          fd.append("extractedText", extractedText);
        }
      }

      setOcrStatus("جاري استخراج وتنظيم بيانات الشركة...");
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 65_000);
      const res = await fetch("/api/ocr/extract", {
        method: "POST",
        body: fd,
        signal: controller.signal,
      }).finally(() => window.clearTimeout(timeout));
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "فشل استخراج البيانات من المستند.");
      } else {
        setModeUsed(json.modeUsed || null);
        setModelUsed(json.modelUsed || null);
        setNotes(json.data.confidence_notes || []);
        onExtracted(json.data);
      }
    } catch (requestError) {
      if (requestError instanceof DOMException && requestError.name === "AbortError") {
        setError("انتهت مهلة انتظار القراءة (Timeout) بعد 65 ثانية. يرجى إعادة المحاولة.");
      } else {
        const reason = requestError instanceof Error ? requestError.message : "سبب غير معروف";
        setError(`تعذر الاتصال بخادم القراءة: ${reason}`);
      }
    } finally {
      setOcrStatus(null);
      setLoading(false);
    }
  }

  async function handleFileSelected(file: File) {
    setPreviewFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    await extractFile(file);
  }

  const isImage = previewFile?.type.startsWith("image/") || false;
  const isPdf = previewFile?.type === "application/pdf" || previewFile?.name.toLowerCase().endsWith(".pdf") || false;
  const isDocx =
    previewFile?.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    previewFile?.name.toLowerCase().endsWith(".docx") ||
    false;

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Cpu className="w-5 h-5 text-blue-700" />
          <div>
            <h2 className="text-sm font-bold text-slate-900">القراءة الذكية للمستندات (OCR)</h2>
            <p className="text-xs text-slate-500">ارفع صورة أو PDF أو Word للسجل التجاري أو عقد التأسيس لملء الحقول تلقائياً ومراجعتها</p>
          </div>
        </div>
      </div>
      <GuidedUploadZone
        onFileSelected={handleFileSelected}
        status={loading ? "processing" : error ? "error" : modeUsed ? "success" : "idle"}
        fileName={previewFile?.name}
        fileSize={previewFile?.size}
      />
      <OcrProgressStepper processing={loading} />

      {loading && ocrStatus && (
        <div className="p-2.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-800 text-xs font-bold flex items-center gap-2">
          <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
          <span>{ocrStatus}</span>
        </div>
      )}

      {modeUsed && (
        <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>
            {MODE_LABELS[modeUsed] || modeUsed}{modelUsed ? `: ${modelUsed}` : ""} — يرجى مراجعة الحقول أدناه قبل الحفظ.
          </span>
        </div>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
          <p>{error}</p>
          {previewFile && (
            <button
              type="button"
              onClick={() => void extractFile(previewFile)}
              disabled={loading}
              className="mt-2 rounded-lg border border-rose-300 bg-white px-2.5 py-1.5 text-xs font-bold hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-60"
            >
              إعادة محاولة القراءة
            </button>
          )}
        </div>
      )}

      {notes.length > 0 && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-1">
          <p className="font-bold">تنبيهات للمراجعة اليدوية قبل الحفظ:</p>
          <ul className="list-disc ps-5">
            {notes.map((n, i) => <li key={i}>{n}</li>)}
          </ul>
        </div>
      )}

      {previewUrl && previewFile && (
        <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-100">
          <div className="px-3 py-2 bg-slate-200/70 flex items-center justify-between text-xs">
            <span className="font-bold text-slate-700 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              معاينة المستند الأصلي للمطابقة البصرية
            </span>
            {isImage && (
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))} className="p-1 rounded bg-white border"><ZoomOut className="w-3.5 h-3.5" /></button>
                <button type="button" onClick={() => setZoom((z) => Math.min(2.5, z + 0.25))} className="p-1 rounded bg-white border"><ZoomIn className="w-3.5 h-3.5" /></button>
              </div>
            )}
          </div>
          {isPdf ? (
            <div className="p-3 space-y-3">
              <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs">
                <p className="font-bold text-slate-800 break-all">{previewFile.name}</p>
                <p className="mt-1 text-slate-500">{previewFile.size.toLocaleString()} بايت</p>
              </div>
              <a
                href={previewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center rounded-lg bg-slate-900 px-4 py-2 text-xs font-bold text-white"
              >
                فتح ملف PDF للمعاينة
              </a>
              <iframe
                src={previewUrl}
                className="hidden sm:block w-full h-80 rounded border bg-white"
                title="Document Preview"
              />
            </div>
          ) : isDocx ? (
            <div className="m-3 flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
              <FileText className="h-8 w-8 shrink-0 text-blue-700" />
              <div className="min-w-0">
                <p className="break-all text-xs font-bold text-slate-800">{previewFile.name}</p>
                <p className="mt-1 text-xs text-slate-500">{previewFile.size.toLocaleString()} بايت</p>
                <span className="mt-2 inline-flex rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">
                  يتم استخراج النص تلقائياً
                </span>
              </div>
            </div>
          ) : isImage ? (
            <div className="max-h-96 overflow-auto p-3 flex justify-center">
              <img src={previewUrl} alt="Document" style={{ transform: `scale(${zoom})`, transformOrigin: "top center" }} className="max-w-full rounded transition-transform" />
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
