"use client";

import { useEffect, useState } from "react";
import { Check } from "lucide-react";

const STEPS = [
  "تجهيز المستند",
  "قراءة صفحات السجل والتأشيرات",
  "استخراج ومراجعة البيانات",
];

export function OcrProgressStepper({ processing }: { processing: boolean }) {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    if (!processing) {
      setElapsedSeconds(0);
      return;
    }
    const startedAt = Date.now();
    const interval = window.setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000));
    }, 500);
    return () => window.clearInterval(interval);
  }, [processing]);

  if (!processing) return null;
  const activeStep = elapsedSeconds < 6 ? 0 : elapsedSeconds < 18 ? 1 : 2;

  return (
    <div aria-live="polite" className="rounded-xl border border-blue-100 bg-blue-50/70 p-3">
      <div className="flex items-start">
        {STEPS.map((step, index) => (
          <div key={step} className="flex flex-1 items-start last:flex-none">
            <div className="flex min-w-0 flex-col items-center text-center">
              <span className={`flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-extrabold ${
                index < activeStep ? "bg-emerald-600 text-white" :
                  index === activeStep ? "bg-slate-900 text-white ring-4 ring-blue-100" :
                    "bg-white text-slate-400 ring-1 ring-slate-200"
              }`}>
                {index < activeStep ? <Check className="h-3.5 w-3.5" /> : index + 1}
              </span>
              <span className={`mt-1.5 px-1 text-[10px] font-bold leading-4 ${index === activeStep ? "text-slate-900" : "text-slate-500"}`}>
                {step}
              </span>
            </div>
            {index < STEPS.length - 1 && (
              <span className={`mt-3 h-0.5 flex-1 ${index < activeStep ? "bg-emerald-500" : "bg-slate-200"}`} />
            )}
          </div>
        ))}
      </div>
      <p className="mt-2 text-center text-[10px] leading-5 text-slate-500">
        قد تستغرق القراءة الدقيقة من 10 إلى 30 ثانية للملفات متعددة الصفحات
      </p>
    </div>
  );
}
