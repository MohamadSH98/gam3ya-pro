import Link from "next/link";
import { Check, Circle, ListChecks } from "lucide-react";

const STEPS = [
  { title: "إكمال ثوابت المكتب للتفويضات", href: "/settings" },
  { title: "إضافة أول شركة عبر المسح الذكي", href: "/companies/new" },
  { title: "توليد أول حزمة جمعية جاهزة للهيئة", href: "/assemblies/new" },
];

export function OnboardingChecklist({
  firmConfigured,
  companyCount,
  assemblyCount,
}: {
  firmConfigured: boolean;
  companyCount: number;
  assemblyCount: number;
}) {
  const completed = [firmConfigured, companyCount > 0, assemblyCount > 0];
  const allComplete = completed.every(Boolean);
  const completedCount = completed.filter(Boolean).length;

  return (
    <details open={!allComplete} className="group rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
      <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
        <span className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
          <ListChecks className="h-5 w-5 text-amber-600" />
          {allComplete ? "بدأتم العمل — خطوات البداية مكتملة" : "خطوات البداية الموصى بها"}
        </span>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold tabular-nums text-slate-600">
          {completedCount} / 3 مكتملة
        </span>
      </summary>
      <div className="mt-4 grid gap-2 sm:grid-cols-3">
        {STEPS.map((step, index) => (
          <Link
            key={step.href}
            href={step.href}
            className={`flex min-h-16 items-start gap-2 rounded-xl border p-3 text-xs font-bold leading-5 transition hover:border-amber-300 ${
              completed[index] ? "border-emerald-100 bg-emerald-50/60 text-emerald-900" : "border-slate-200 bg-slate-50 text-slate-700"
            }`}
          >
            {completed[index] ? <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> :
              <Circle className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />}
            <span>{index + 1}. {step.title}</span>
          </Link>
        ))}
      </div>
    </details>
  );
}
