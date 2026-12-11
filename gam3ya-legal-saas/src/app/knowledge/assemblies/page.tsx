import Link from "next/link";
import { PublicKnowledgeNav } from "@/components/PublicKnowledgeNav";
import { ASSEMBLIES_COMPARISON, GAFI_FLOW_STEPS } from "@/lib/legal/knowledge-base";
import {
  CheckCircle2,
  FileText,
  AlertCircle,
  GitBranch,
  ArrowLeft,
  Scale,
} from "lucide-react";

export default function AssembliesKnowledgePage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <PublicKnowledgeNav />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        <div className="bg-gradient-to-l from-slate-950 to-slate-900 text-white rounded-3xl p-8 shadow-xl border border-slate-800 flex flex-wrap items-center justify-between gap-6">
          <div className="space-y-2 max-w-3xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 text-xs font-bold">
              <Scale className="w-3.5 h-3.5" />
              دليل الجمعيات العامة وتعديلات العقود (قانون 159 وقانون 72)
            </span>
            <h1 className="text-3xl font-extrabold">الجمعيات العامة العادية وغير العادية ومسار الهيئة</h1>
            <p className="text-slate-300 text-sm leading-relaxed">
              كل ما تحتاجه لاعتماد محاضر الجمعيات العادية وغير العادية في الهيئة العامة للاستثمار (GAFI)، الفروق بين قانون 159 لسنة 1981 وقانون 72 لسنة 2017، ومستندات دفتر الحصص الإجباري وقراري 270/2023 و664/2026.
            </p>
          </div>
          <Link
            href="/assemblies/new"
            className="px-6 py-3.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold rounded-xl text-sm inline-flex items-center gap-2 shadow-lg"
          >
            <span>ابدأ كتابة جمعية آلياً</span>
            <ArrowLeft className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-7 shadow-sm space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h2 className="text-xl font-extrabold text-slate-900">{ASSEMBLIES_COMPARISON.ordinary.title}</h2>
              <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold">
                رسم الاعتماد: 405 جم / نسخة (24 ساعة)
              </span>
            </div>

            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-950">
              <span className="font-bold block mb-1">مدة الدعوة القانونية:</span>
              {ASSEMBLIES_COMPARISON.ordinary.noticePeriod}
            </div>

            <div>
              <h3 className="font-bold text-slate-800 text-sm mb-2.5">البنود المعتادة في جدول الأعمال:</h3>
              <ul className="space-y-2 text-sm text-slate-700">
                {ASSEMBLIES_COMPARISON.ordinary.agenda.map((item, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="border-t border-slate-100 pt-4">
              <h3 className="font-bold text-slate-800 text-sm mb-2.5">المستندات الثابتة المطلوبة:</h3>
              <ul className="space-y-2 text-xs text-slate-700">
                {ASSEMBLIES_COMPARISON.ordinary.mandatoryDocs.map((doc, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <FileText className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>{doc}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-7 shadow-sm space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h2 className="text-xl font-extrabold text-slate-900">{ASSEMBLIES_COMPARISON.extraordinary.title}</h2>
              <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-800 text-xs font-bold">
                محضر + عقد تعديل: 405 جم لكل منهما
              </span>
            </div>

            <div className="p-4 rounded-xl bg-slate-900 text-white text-sm space-y-2">
              <div>
                <span className="font-bold text-amber-400">النصاب والأغلبية المطلوبة: </span>
                {ASSEMBLIES_COMPARISON.extraordinary.quorum}
              </div>
              <div className="text-xs text-slate-300">
                <span className="font-bold text-amber-300">مدة الدعوة: </span>
                {ASSEMBLIES_COMPARISON.extraordinary.noticePeriod}
              </div>
            </div>

            <div>
              <h3 className="font-bold text-slate-800 text-sm mb-2.5">التعديلات الشائعة والمواد المرتبطة:</h3>
              <ul className="space-y-2 text-sm text-slate-700">
                {ASSEMBLIES_COMPARISON.extraordinary.agenda.map((item, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </div>

        <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-extrabold text-slate-900">المستندات حسب نوع التعديل (تشمل دفتر الحصص الإجباري)</h2>
            <span className="px-3 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold">
              تحديث 8 ديسمبر 2026: دفتر الحصص أصبح إجبارياً في التنازلات
            </span>
          </div>
          <div className="grid md:grid-cols-2 gap-4">
            {ASSEMBLIES_COMPARISON.extraordinary.conditionalChecklist.map((row, idx) => (
              <div key={idx} className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-slate-900 text-sm">{row.case}</p>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">{row.doc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
          <div className="flex items-center gap-2">
            <GitBranch className="w-5 h-5 text-amber-600" />
            <h2 className="text-xl font-extrabold text-slate-900">خطوات اعتماد الجمعية غير العادية بالهيئة (GAFI Flow)</h2>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {GAFI_FLOW_STEPS.map((s) => (
              <div key={s.step} className="rounded-2xl border border-slate-200 p-5 bg-slate-50/70 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="w-8 h-8 rounded-lg bg-slate-900 text-amber-400 font-extrabold text-sm flex items-center justify-center">
                    {s.step}
                  </span>
                  <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-white border border-slate-200 text-slate-600">
                    {s.entity}
                  </span>
                </div>
                <h3 className="font-bold text-slate-900 text-sm pt-1">{s.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{s.details}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
