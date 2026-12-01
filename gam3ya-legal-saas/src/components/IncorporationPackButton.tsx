"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download, FileArchive, Loader2 } from "lucide-react";

interface IncorporationPackButtonProps {
  incorporationId?: string;
  hasStoredPack?: boolean;
  prepare?: () => Promise<{ id?: string; error?: string }>;
  className?: string;
}

function responseFileName(response: Response): string {
  const disposition = response.headers.get("content-disposition") || "";
  const encoded = disposition.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
  if (!encoded) return "حزمة_التأسيس.zip";
  try {
    return decodeURIComponent(encoded);
  } catch {
    return "حزمة_التأسيس.zip";
  }
}

export function IncorporationPackButton({
  incorporationId,
  hasStoredPack = false,
  prepare,
  className = "",
}: IncorporationPackButtonProps) {
  const router = useRouter();
  const [id, setId] = useState(incorporationId || "");
  const [stored, setStored] = useState(hasStoredPack);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [blockingErrors, setBlockingErrors] = useState<string[]>([]);
  const [success, setSuccess] = useState(false);

  async function requestPack(downloadOnly: boolean) {
    setBusy(true);
    setError("");
    setBlockingErrors([]);
    try {
      let targetId = id;
      if (!targetId && prepare) {
        const prepared = await prepare();
        if (prepared.error || !prepared.id) throw new Error(prepared.error || "تعذر حفظ بيانات التأسيس.");
        targetId = prepared.id;
        setId(targetId);
      }
      if (!targetId) throw new Error("احفظ ملف التأسيس قبل توليد الحزمة.");
      const method = (downloadOnly || stored) && stored ? "GET" : "POST";
      const endpoint = `/api/incorporations/${encodeURIComponent(targetId)}/generate`;
      let response = await fetch(endpoint, { method });
      if (method === "GET" && (response.status === 404 || response.status === 503)) {
        response = await fetch(endpoint, { method: "POST" });
      }
      if (!response.ok) {
        const body = await response.json().catch(() => null) as {
          error?: string;
          blockingErrors?: string[];
        } | null;
        setBlockingErrors(body?.blockingErrors || []);
        throw new Error(body?.error || "تعذر توليد حزمة التأسيس.");
      }
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = responseFileName(response);
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);
      const isStored = response.headers.get("x-incorporation-pack-stored") === "true";
      setStored(isStored);
      setSuccess(true);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "تعذر توليد حزمة التأسيس.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={className}>
      <button
        type="button"
        onClick={() => void requestPack(false)}
        disabled={busy}
        className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-xs font-extrabold text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-wait disabled:opacity-60"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileArchive className="h-4 w-4 text-amber-400" />}
        {busy ? "جارٍ إعداد ملفات DOCX وحزمة ZIP..." : stored ? "تحميل حزمة التأسيس (ZIP)" : "توليد حزمة التأسيس الكاملة (ZIP)"}
      </button>
      {error && (
        <div role="alert" className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-bold leading-5 text-rose-800">
          <p>{error}</p>
          {blockingErrors.length > 0 && (
            <ul className="mt-2 list-disc space-y-1 ps-5">
              {blockingErrors.map((message) => <li key={message}>{message}</li>)}
            </ul>
          )}
        </div>
      )}
      {success && (
        <section role="status" className="mt-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
          <h3 className="text-sm font-extrabold text-emerald-900">تم إعداد حزمة التأسيس</h3>
          <p className="mt-1 text-xs leading-5 text-emerald-800">
            {stored
              ? "حُفظت نسخة مشفرة في التخزين الآمن، ويمكن تنزيلها لاحقاً من قائمة ملفات التأسيس."
              : "تم تنزيل الحزمة مباشرة. لم تُحفظ نسخة دائمة لأن تخزين R2 غير مهيأ."}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => void requestPack(true)} disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-2 text-xs font-extrabold text-emerald-900 disabled:opacity-60">
              <Download className="h-4 w-4" />{busy ? "جارٍ التحميل..." : "تحميل ZIP"}
            </button>
            <Link href="/incorporations" className="rounded-lg bg-amber-500 px-3 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-400">
              نقل إلى قائمة الشركات بعد صدور السجل
            </Link>
          </div>
        </section>
      )}
    </div>
  );
}
