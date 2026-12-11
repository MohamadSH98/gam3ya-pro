"use client";

import { useState } from "react";
import Link from "next/link";
import { PublicKnowledgeNav } from "@/components/PublicKnowledgeNav";
import { EntityDetailModal } from "@/components/EntityDetailModal";
import {
  ASSEMBLIES_COMPARISON,
  GAFI_FLOW_STEPS,
  LEGAL_ENTITIES,
  OTHER_ASSEMBLY_SERVICES,
  type LegalEntity,
} from "@/lib/legal/knowledge-base";
import {
  AlertCircle,
  ArrowLeft,
  Building,
  CheckCircle2,
  FileText,
  GitBranch,
  Scale,
} from "lucide-react";

type AssembliesTab = "extraordinary" | "ordinary" | "flow" | "other";

export default function AssembliesKnowledgePage() {
  const [activeTab, setActiveTab] = useState<AssembliesTab>("extraordinary");
  const [selectedEntity, setSelectedEntity] = useState<LegalEntity | null>(null);

  const openEntityById = (entityId: string) => {
    const found = LEGAL_ENTITIES.find((e) => e.id === entityId);
    if (found) setSelectedEntity(found);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <PublicKnowledgeNav />

      <main className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6">
        {/* Unified Royal Blue Hero */}
        <section className="rounded-3xl bg-gradient-to-l from-slate-900 via-blue-950 to-indigo-950 p-6 text-white shadow-xl sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-6">
            <div className="max-w-3xl space-y-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-400/20 bg-blue-500/20 px-3 py-1 text-xs font-bold text-blue-200">
                <Scale className="h-3.5 w-3.5" />
                دليل الجمعيات العامة وتعديلات العقود (قانون 159 وقانون 72)
              </span>
              <h1 className="text-2xl font-extrabold sm:text-3xl">
                الجمعيات العامة العادية وغير العادية ومسار الهيئة
              </h1>
              <p className="text-sm leading-relaxed text-slate-300">
                خطوات اعتماد محاضر الجمعيات بالهيئة العامة للاستثمار (GAFI)، التفرع بين قانون 159
                وقانون 72، شروط النصاب، دفتر الحصص الإجباري، وإقرارا 270/2023 و664/2026.
              </p>
            </div>
            <Link
              href="/assemblies/new"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-extrabold text-blue-900 shadow-lg transition-colors hover:bg-blue-50"
            >
              <span>ابدأ كتابة جمعية آلياً</span>
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </div>
        </section>

        {/* Clean 4-Tab Bar */}
        <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
          {(
            [
              { id: "extraordinary", label: "الجمعية غير العادية (التعديلات)" },
              { id: "ordinary", label: "الجمعية العادية (قرار 270/2023)" },
              { id: "flow", label: "مسار الاعتماد بالهيئة (GAFI Flow)" },
              { id: "other", label: "باقي خدمات الجمعيات (405 جم)" },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 min-w-[160px] rounded-xl px-4 py-2.5 text-xs font-extrabold transition-all sm:text-sm ${
                  active
                    ? "bg-blue-700 text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {activeTab === "extraordinary" && (
          <div className="space-y-6">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7 space-y-5">
              <div className="flex flex-col gap-2 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
                <h2 className="text-xl font-extrabold text-slate-900">
                  {ASSEMBLIES_COMPARISON.extraordinary.title}
                </h2>
                <span className="inline-flex w-fit shrink-0 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-bold text-blue-700">
                  محضر + عقد تعديل: 405 جم لكل منهما
                </span>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-xl border border-blue-100 bg-blue-50/70 p-4 text-sm leading-7 text-blue-950">
                  <span className="block font-extrabold">النصاب والأغلبية المطلوبة:</span>
                  {ASSEMBLIES_COMPARISON.extraordinary.quorum}
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-7 text-slate-800">
                  <span className="block font-extrabold">مدة الدعوة القانونية:</span>
                  {ASSEMBLIES_COMPARISON.extraordinary.noticePeriod}
                </div>
              </div>

              <div>
                <h3 className="mb-3 text-sm font-extrabold text-slate-900">
                  التعديلات الشائعة والمواد المرتبطة:
                </h3>
                <ul className="grid gap-2.5 text-sm text-slate-700 md:grid-cols-2">
                  {ASSEMBLIES_COMPARISON.extraordinary.agenda.map((item, i) => (
                    <li key={i} className="flex items-start gap-2 rounded-xl bg-slate-50 p-3">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-extrabold text-slate-900 sm:text-xl">
                  المستندات حسب نوع التعديل
                </h2>
                <span className="rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-bold text-rose-700">
                  تحديث 8 ديسمبر 2026: دفتر الحصص إجباري في التنازلات
                </span>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                {ASSEMBLIES_COMPARISON.extraordinary.conditionalChecklist.map((row, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                  >
                    <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-blue-700" />
                    <div>
                      <p className="text-sm font-extrabold text-slate-900">{row.case}</p>
                      <p className="mt-1 text-xs leading-6 text-slate-600">{row.doc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {activeTab === "ordinary" && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7 space-y-5">
            <div className="flex flex-col gap-2 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="text-xl font-extrabold text-slate-900">
                {ASSEMBLIES_COMPARISON.ordinary.title}
              </h2>
              <span className="inline-flex w-fit shrink-0 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                رسم الاعتماد: 405 جم / نسخة (24 ساعة)
              </span>
            </div>

            <div className="rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm leading-7 text-blue-950">
              <span className="block font-extrabold">مدة الدعوة القانونية:</span>
              {ASSEMBLIES_COMPARISON.ordinary.noticePeriod}
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              <div className="rounded-xl border border-slate-200 p-5">
                <h3 className="mb-3 text-sm font-extrabold text-slate-900">
                  البنود المعتادة في جدول الأعمال:
                </h3>
                <ul className="space-y-2.5 text-sm text-slate-700">
                  {ASSEMBLIES_COMPARISON.ordinary.agenda.map((item, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-5">
                <h3 className="mb-3 text-sm font-extrabold text-slate-900">
                  المستندات الثابتة المطلوبة:
                </h3>
                <ul className="space-y-2.5 text-xs leading-6 text-slate-700">
                  {ASSEMBLIES_COMPARISON.ordinary.mandatoryDocs.map((doc, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <FileText className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                      <span>{doc}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </section>
        )}

        {activeTab === "flow" && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <GitBranch className="h-5 w-5 text-blue-700" />
                <h2 className="text-xl font-extrabold text-slate-900">
                  مسار اعتماد الجمعية غير العادية وتعديل العقد بالهيئة (GAFI Flow)
                </h2>
              </div>
              <span className="text-xs font-bold text-slate-500">
                اضغط على أي جهة لعرض إجراءاتها التفصيلية
              </span>
            </div>

            {/* Law 159 vs Law 72 Split Banner */}
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-4 space-y-1">
                <p className="text-xs font-extrabold text-blue-900">مسار قانون 159 لسنة 1981:</p>
                <p className="text-xs leading-6 text-blue-950">
                  بعد الشهر العقاري ← استلام المحضر الموجه للسجل التجاري (بصورة العقد الموثق
                  ومحضر الشهر العقاري) + خطاب الغرفة التجارية المختصة.
                </p>
              </div>
              <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-4 space-y-1">
                <p className="text-xs font-extrabold text-indigo-900">مسار قانون الاستثمار 72 لسنة 2017:</p>
                <p className="text-xs leading-6 text-indigo-950">
                  بعد الشهر العقاري ← النشر في صحيفة الاستثمار بالهيئة دون إلزام بخطاب الغرفة
                  التجارية المعتاد في 159 (مع مراعاة الغرف الصناعية للنشاط الصناعي).
                </p>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {GAFI_FLOW_STEPS.map((s) => (
                <div
                  key={s.step}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/70 p-5 space-y-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-700 text-sm font-extrabold text-white">
                        {s.step}
                      </span>
                      <button
                        type="button"
                        onClick={() => openEntityById(s.entityId)}
                        className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-white px-2.5 py-1 text-[11px] font-bold text-blue-700 hover:bg-blue-50"
                      >
                        <Building className="h-3 w-3" />
                        <span>{s.entity}</span>
                      </button>
                    </div>
                    <h3 className="pt-1 text-sm font-extrabold text-slate-900">{s.title}</h3>
                    <p className="text-xs leading-6 text-slate-600">{s.details}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {activeTab === "other" && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7 space-y-4">
            <h2 className="text-xl font-extrabold text-slate-900">
              باقي خدمات اعتماد المحاضر والقوائم بدليل الهيئة (أغسطس 2026)
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {OTHER_ASSEMBLY_SERVICES.map((srv, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 space-y-3"
                >
                  <h3 className="text-sm font-extrabold text-slate-900 leading-snug">{srv.title}</h3>
                  <div className="flex flex-wrap gap-2 text-xs">
                    <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-bold text-emerald-700">
                      {srv.fee}
                    </span>
                    <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 font-bold text-blue-700">
                      {srv.duration}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">المصدر: {srv.source}</p>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      <EntityDetailModal entity={selectedEntity} onClose={() => setSelectedEntity(null)} />
    </div>
  );
}
