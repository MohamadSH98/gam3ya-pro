"use client";

import { useRef, useState } from "react";
import { FileText, FileUp, Loader2, ShieldCheck } from "lucide-react";

type UploadStatus = "idle" | "dragging" | "processing" | "success" | "error";

export function GuidedUploadZone({
  onFileSelected,
  status,
  fileName,
  fileSize,
  error,
}: {
  onFileSelected: (file: File) => void;
  status: UploadStatus;
  fileName?: string;
  fileSize?: number;
  error?: string | null;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  function chooseFile(file?: File) {
    if (file) onFileSelected(file);
  }

  return (
    <div className="space-y-3">
      <div
        role="button"
        tabIndex={status === "processing" ? -1 : 0}
        aria-disabled={status === "processing"}
        onClick={() => {
          if (status !== "processing") inputRef.current?.click();
        }}
        onKeyDown={(event) => {
          if ((event.key === "Enter" || event.key === " ") && status !== "processing") {
            event.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          if (status !== "processing") chooseFile(event.dataTransfer.files[0]);
        }}
        className={`w-full rounded-2xl border-2 border-dashed p-5 text-center transition ${
          dragging || status === "dragging"
            ? "border-amber-500 bg-amber-50"
            : status === "success"
              ? "border-emerald-300 bg-emerald-50/60"
              : status === "error"
                ? "border-rose-300 bg-rose-50/60"
                : "border-slate-300 bg-slate-50 hover:border-amber-400 hover:bg-amber-50/40"
        } cursor-pointer focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-100 ${status === "processing" ? "cursor-wait opacity-80" : ""}`}
      >
        <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-white text-amber-600 shadow-sm">
          {status === "processing" ? <Loader2 className="h-5 w-5 animate-spin" /> :
            status === "success" ? <ShieldCheck className="h-5 w-5 text-emerald-600" /> :
              status === "error" ? <FileText className="h-5 w-5 text-rose-600" /> :
                <FileUp className="h-5 w-5" />}
        </span>
        <span className="mt-3 block text-sm font-extrabold text-slate-900">
          {status === "processing" ? "جارٍ قراءة المستند واستخراج البيانات" :
            status === "success" ? "تمت القراءة — راجع البيانات قبل الحفظ" :
              status === "error" ? "تعذرت قراءة الملف — يمكنك إعادة المحاولة" :
                "اسحب المستند هنا أو اضغط لاختياره"}
        </span>
        <span className="mt-1 block text-xs text-slate-500">PDF أو صورة واضحة أو ملف Word</span>
        <span className="mt-3 flex flex-wrap justify-center gap-1.5">
          {["PDF", "JPG/PNG", "Word"].map((kind) => (
            <span key={kind} className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-bold text-slate-600">{kind}</span>
          ))}
          <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-bold text-slate-600">حتى 10 MB</span>
        </span>
        {fileName && (
          <span className="mt-3 block break-all text-xs font-bold text-slate-700">
            {fileName}{typeof fileSize === "number" ? ` · ${(fileSize / (1024 * 1024)).toFixed(2)} MB` : ""}
          </span>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*,application/pdf,.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        onChange={(event) => {
          chooseFile(event.currentTarget.files?.[0]);
          event.currentTarget.value = "";
        }}
        className="sr-only"
        aria-label="اختيار مستند للسجل التجاري أو عقد التأسيس"
      />
      {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold leading-5 text-rose-800">{error}</p>}
      <details className="rounded-xl border border-slate-200 bg-white px-3 py-2.5">
        <summary className="cursor-pointer text-xs font-bold text-slate-700">دليل رفع المستندات الصحيحة</summary>
        <ul className="mt-2 list-disc space-y-1 ps-5 text-xs leading-5 text-slate-600">
          <li>ارفع مستنداً كاملاً وواضحاً بصيغة PDF أو صورة JPG/PNG أو Word.</li>
          <li>تأكد من وضوح الأرقام والأختام وعدم قص أطراف الصفحة.</li>
          <li>الحد الأقصى لحجم الملف 10 MB.</li>
        </ul>
      </details>
    </div>
  );
}
