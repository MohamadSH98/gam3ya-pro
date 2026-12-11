"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Cpu, FileText, Loader2, ShieldCheck, ZoomIn, ZoomOut } from "lucide-react";
import type { ExtractedCompanyData } from "@/lib/ocr/schema";
import { extractTextInBrowser } from "@/lib/ocr/client-ocr";
import { GuidedUploadZone } from "@/components/ui/GuidedUploadZone";
import { OcrProgressStepper } from "@/components/ui/OcrProgressStepper";

const MODE_LABELS: Record<string, string> = {
  "mistral-ocr": "تمت القراءة بدقة عبر Mistral OCR",
  "groq-ocr": "تمت القراءة المجانية بدقة عبر Groq AI + OCR",
  "gemini-cloud": "تمت القراءة بنجاح عبر",
};

async function checkImageQualityHint(file: File): Promise<string | null> {
  if (!file.type.startsWith("image/")) return null;
  if (file.size < 25 * 1024) {
    return "حجم الصورة صغير جداً وقد يؤثر على وضوح الأرقام والأختام؛ يُفضل رفع صورة أوضح إذا ظهرت نواقص.";
  }
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      if (img.width < 600 || img.height < 600) {
        resolve("دقة الصورة منخفضة نسبياً؛ يُنصح بالتقاط صورة مستقيمة بإضاءة جيدة لأدق قراءة.");
      } else {
        resolve(null);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

export function OcrSplitView({
  onExtracted,
}: {
  onExtracted: (data: ExtractedCompanyData) => void;
}) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewFile, setPreviewFile] = useState<File | null>(null);
  const [zoom, setZoom] = useState(1);
  const [loading, setLoading] = useState(false);
  const [ocrStatus, setOcrStatus] = useState<string | null>(null);
  const [qualityWarning, setQualityWarning] = useState<string | null>(null);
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
      const hint = await checkImageQualityHint(file);
      setQualityWarning(hint);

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
  const isPdf =
    previewFile?.type === "application/pdf" ||
    previewFile?.name.toLowerCase().endsWith(".pdf") ||
    false;
  const isDocx =
    previewFile?.type ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    previewFile?.name.toLowerCase().endsWith(".docx") ||
    false;

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
          <Cpu className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <h2 className="text-sm font-extrabold text-slate-900">القراءة الذكية للمستندات (OCR)</h2>
          <p className="mt-0.5 text-xs leading-5 text-slate-500">
            ارفع صورة أو PDF أو Word للسجل التجاري أو العقد لملء الحقول تلقائياً ومراجعتها بجانب
            الأصل
          </p>
        </div>
      </div>

      <GuidedUploadZone
        onFileSelected={handleFileSelected}
        status={loading ? "processing" : error ? "error" : modeUsed ? "success" : "idle"}
        fileName={previewFile?.name}
        fileSize={previewFile?.size}
      />

      {qualityWarning && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <span>{qualityWarning}</span>
        </div>
      )}

      <OcrProgressStepper processing={loading} />

      {loading && ocrStatus && (
        <div className="flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 p-2.5 text-xs font-bold text-blue-800">
          <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
          <span>{ocrStatus}</span>
        </div>
      )}

      {modeUsed && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-bold text-emerald-800">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>
            {MODE_LABELS[modeUsed] || modeUsed}
            {modelUsed ? `: ${modelUsed}` : ""} — راجع الحقول المستخرجة قبل الحفظ.
          </span>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700">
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
        <div className="space-y-1 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <p className="font-bold">حقول تحتاج مراجعة يدوية:</p>
          <ul className="list-disc ps-5 leading-5">
            {notes.map((n, i) => (
              <li key={i}>{n}</li>
            ))}
          </ul>
        </div>
      )}

      {previewUrl && previewFile && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
          <div className="flex items-center justify-between bg-slate-200/70 px-3 py-2 text-xs">
            <span className="flex items-center gap-1.5 font-bold text-slate-700">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              معاينة المستند الأصلي للمطابقة البصرية
            </span>
            {isImage && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}
                  aria-label="تصغير الصورة"
                  className="rounded border bg-white p-1 hover:bg-slate-50"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(2.5, z + 0.25))}
                  aria-label="تكبير الصورة"
                  className="rounded border bg-white p-1 hover:bg-slate-50"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
          {isPdf ? (
            <div className="space-y-3 p-3">
              <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs">
                <p className="break-all font-bold text-slate-800">{previewFile.name}</p>
                <p className="mt-1 text-slate-500">{previewFile.size.toLocaleString()} بايت</p>
              </div>
              <a
                href={previewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center rounded-lg bg-blue-700 px-4 py-2 text-xs font-bold text-white hover:bg-blue-800"
              >
                فتح ملف PDF للمعاينة
              </a>
              <iframe
                src={previewUrl}
                className="hidden h-80 w-full rounded border bg-white sm:block"
                title="معاينة المستند"
              />
            </div>
          ) : isDocx ? (
            <div className="m-3 flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
              <FileText className="h-8 w-8 shrink-0 text-blue-700" />
              <div className="min-w-0">
                <p className="break-all text-xs font-bold text-slate-800">{previewFile.name}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {previewFile.size.toLocaleString()} بايت
                </p>
                <span className="mt-2 inline-flex rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">
                  يتم استخراج النص تلقائياً
                </span>
              </div>
            </div>
          ) : isImage ? (
            <div className="flex max-h-96 justify-center overflow-auto p-3">
              <img
                src={previewUrl}
                alt="معاينة المستند الأصلي"
                style={{ transform: `scale(${zoom})`, transformOrigin: "top center" }}
                className="max-w-full rounded transition-transform"
              />
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
