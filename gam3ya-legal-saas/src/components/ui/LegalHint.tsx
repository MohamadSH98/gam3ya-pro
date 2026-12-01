"use client";

import { HelpCircle } from "lucide-react";

export function LegalHint({ children }: { children: React.ReactNode }) {
  return (
    <details className="group relative inline-block align-middle">
      <summary
        aria-label="معلومة إرشادية"
        className="flex h-5 w-5 cursor-pointer list-none items-center justify-center rounded-full border border-amber-300 bg-amber-50 text-amber-700 [&::-webkit-details-marker]:hidden"
      >
        <HelpCircle className="h-3.5 w-3.5" />
      </summary>
      <span className="absolute start-0 top-7 z-20 hidden w-64 rounded-xl border border-slate-200 bg-white p-3 text-xs font-medium leading-6 text-slate-700 shadow-xl group-open:block">
        {children}
      </span>
    </details>
  );
}
