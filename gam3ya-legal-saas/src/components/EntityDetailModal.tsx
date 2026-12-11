"use client";

import { useEffect } from "react";
import { CheckCircle2, X } from "lucide-react";
import type { LegalEntity } from "@/lib/legal/knowledge-base";

export function EntityDetailModal({
  entity,
  onClose,
}: {
  entity: LegalEntity | null;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!entity) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [entity, onClose]);

  if (!entity) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="entity-modal-title"
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-6 space-y-5"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="min-w-0 space-y-2">
            <span className="inline-block rounded-lg bg-blue-50 px-2.5 py-1 text-[11px] font-bold leading-5 text-blue-700 border border-blue-100">
              {entity.category} — {entity.parentOrg}
            </span>
            <h3 id="entity-modal-title" className="text-lg sm:text-xl font-extrabold text-slate-900 leading-snug">
              {entity.name}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق نافذة التفاصيل"
            className="shrink-0 rounded-xl p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="text-sm leading-relaxed text-slate-700">{entity.role}</p>

        <div className="space-y-2">
          <h4 className="text-sm font-bold text-slate-900">إجراءات التسجيل والاعتماد:</h4>
          <ol className="list-decimal space-y-1.5 ps-5 text-sm text-slate-700">
            {entity.registrationSteps.map((step, i) => (
              <li key={i} className="leading-relaxed">
                {step}
              </li>
            ))}
          </ol>
        </div>

        <div className="space-y-2">
          <h4 className="text-sm font-bold text-slate-900">المستندات المطلوبة:</h4>
          <ul className="space-y-1.5 text-sm text-slate-700">
            {entity.requiredDocs.map((doc, i) => (
              <li key={i} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>{doc}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-6 text-amber-900">
          <strong className="font-extrabold">ملاحظة إجرائية: </strong>
          {entity.notes}
        </div>
      </section>
    </div>
  );
}
