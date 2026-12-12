"use client";

import { useState } from "react";
import Link from "next/link";
import { PublicKnowledgeNav } from "@/components/PublicKnowledgeNav";
import { EntityDetailModal } from "@/components/EntityDetailModal";
import {
  COMPANY_TYPES,
  INCORPORATION_FEES_COMPARISON,
  IN_KIND_SHARES_GUIDE,
  LEGAL_ENTITIES,
  PROHIBITED_ACTIVITIES_LLC_SPC,
  type LegalEntity,
} from "@/lib/legal/knowledge-base";
import {
  AlertTriangle,
  Building,
  Building2,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileCheck2,
  ListOrdered,
  Scale,
  Wallet,
} from "lucide-react";

type DetailTab = "overview" | "steps" | "docs" | "fees";
type BottomRefTab = "comparison" | "inkind";

export default function IncorporationKnowledgePage() {
  const [selectedId, setSelectedId] = useState<string>("LLC");
  const [detailTab, setDetailTab] = useState<DetailTab>("overview");
  const [bottomTab, setBottomTab] = useState<BottomRefTab>("comparison");
  const [selectedEntity, setSelectedEntity] = useState<LegalEntity | null>(null);

  const selected = COMPANY_TYPES.find((c) => c.id === selectedId) || COMPANY_TYPES[0];
  const uniqueProhibited = Array.from(new Set(PROHIBITED_ACTIVITIES_LLC_SPC.map((p) => p.label)));

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <PublicKnowledgeNav />

      <main className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6">
        {/* Unified Royal Blue/Navy Hero */}
        <section className="rounded-3xl bg-gradient-to-l from-slate-900 via-blue-950 to-indigo-950 p-6 text-white shadow-xl sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-6">
            <div className="max-w-3xl space-y-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-500/20 px-3 py-1 text-xs font-bold text-blue-200 border border-blue-400/20">
                <Scale className="h-3.5 w-3.5" />
                قاعدة المعرفة القانونية المجانية — بدون تسجيل دخول
              </span>
              <h1 className="text-2xl font-extrabold sm:text-3xl">دليل تأسيس الشركات في مصر</h1>
              <p className="text-sm leading-relaxed text-slate-300">
                دليل مرجعي شامل لـ 6 أشكال شركات (باستثناء التوصية بالأسهم) — يتم التأسيس إلكترونياً مباشرة عبر بوابة الهيئة العامة للاستثمار (GAFI)، ويوفر لك الدليل الخطوات والمستندات والرسوم وضوابط الحصة العينية بالقرار 457 لسنة 2026.
              </p>
            </div>
            <a
              href="https://www.gafi.gov.eg"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-extrabold text-blue-900 shadow-lg transition-colors hover:bg-blue-50"
            >
              <span>البوابة الإلكترونية لهيئة الاستثمار (GAFI)</span>
              <ExternalLink className="h-4 w-4" />
            </a>
          </div>
        </section>

        {/* 1. Company Type Selector — 6 fit in 1 row on lg! */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900 sm:text-xl">
              <Building2 className="h-5 w-5 text-blue-700" />
              <span>1. اختر الشكل القانوني للشركة</span>
            </h2>
            <span className="text-xs font-semibold text-slate-500">
              يغطي الإطلاق 6 أشكال قانونية (شركة التوصية بالأسهم خارج النطاق)
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            {COMPANY_TYPES.map((ct) => {
              const active = selectedId === ct.id;
              return (
                <button
                  key={ct.id}
                  type="button"
                  onClick={() => setSelectedId(ct.id)}
                  className={`rounded-xl border px-3 py-3 text-center text-xs font-extrabold transition-all sm:text-sm ${
                    active
                      ? "border-blue-700 bg-blue-700 text-white shadow-md shadow-blue-700/20"
                      : "border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50/40"
                  }`}
                >
                  {ct.shortName}
                </button>
              );
            })}
          </div>

          {/* Selected Company Details Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7 space-y-6">
            <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <h3 className="text-xl font-extrabold text-slate-900 sm:text-2xl">{selected.name}</h3>
                <p className="text-xs font-bold text-blue-700 sm:text-sm">{selected.laws}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                  <Clock className="h-3.5 w-3.5" />
                  المدة: {selected.duration}
                </span>
                <span className="rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-bold text-blue-800">
                  {selected.contentStatus}
                </span>
              </div>
            </div>

            {/* Inner Sub-Tabs */}
            <div className="flex flex-wrap gap-2 border-b border-slate-100 pb-3" role="tablist">
              {(
                [
                  { id: "overview", label: "الخصائص والضوابط", icon: Building2 },
                  { id: "steps", label: "خطوات التأسيس", icon: ListOrdered },
                  { id: "docs", label: "المستندات المطلوبة", icon: FileCheck2 },
                  { id: "fees", label: "الرسوم (72 مقابل 159)", icon: Wallet },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = detailTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setDetailTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
                      active
                        ? "bg-blue-50 text-blue-700 border border-blue-200"
                        : "bg-slate-50 text-slate-600 border border-transparent hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {detailTab === "overview" && (
              <div className="space-y-5">
                <div className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                    <p className="mb-1 text-xs font-bold text-slate-500">عدد الشركاء / المؤسسين</p>
                    <p className="font-semibold leading-6 text-slate-900">{selected.partnersRule}</p>
                  </div>
                  <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                    <p className="mb-1 text-xs font-bold text-slate-500">الحد الأدنى لرأس المال</p>
                    <p className="font-semibold leading-6 text-slate-900">{selected.minCapital}</p>
                  </div>
                  <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                    <p className="mb-1 text-xs font-bold text-slate-500">نطاق المسئولية</p>
                    <p className="font-semibold leading-6 text-slate-900">{selected.liability}</p>
                  </div>
                  <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                    <p className="mb-1 text-xs font-bold text-slate-500">الإدارة</p>
                    <p className="font-semibold leading-6 text-slate-900">{selected.management}</p>
                  </div>
                </div>

                {selected.notes.length > 0 && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-1.5">
                    <p className="text-xs font-extrabold text-amber-900">تنبيهات وضوابط قانونية:</p>
                    <ul className="space-y-1 text-xs leading-6 text-amber-900">
                      {selected.notes.map((n, i) => (
                        <li key={i}>• {n}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {(selected.id === "LLC" || selected.id === "SPC") && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 space-y-1">
                    <p className="flex items-center gap-1.5 text-xs font-extrabold text-rose-900">
                      <AlertTriangle className="h-4 w-4 text-rose-600" />
                      <span>الأنشطة المحظورة على {selected.shortName} (م 5 و129 مكرر 2):</span>
                    </p>
                    <p className="text-xs leading-6 text-rose-800">{uniqueProhibited.join("، ")}.</p>
                  </div>
                )}
              </div>
            )}

            {detailTab === "steps" && (
              <div className="space-y-4">
                <div className="grid gap-5 md:grid-cols-2">
                  <div className="rounded-xl border border-blue-100 bg-blue-50/40 p-5 space-y-3">
                    <h4 className="text-sm font-extrabold text-blue-950">أولاً: عبر البوابة الإلكترونية (GAFI Portal)</h4>
                    <ol className="list-decimal space-y-2 ps-5 text-sm leading-6 text-slate-700">
                      {selected.stepsOnline.map((s, idx) => (
                        <li key={idx}>{s}</li>
                      ))}
                    </ol>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 space-y-3">
                    <h4 className="text-sm font-extrabold text-slate-900">ثانياً: عبر مركز خدمات المستثمرين</h4>
                    <ol className="list-decimal space-y-2 ps-5 text-sm leading-6 text-slate-700">
                      {selected.stepsCenter.map((s, idx) => (
                        <li key={idx}>{s}</li>
                      ))}
                    </ol>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
                  <span><strong>مكان التنفيذ:</strong> {selected.location}</span>
                  <span><strong>المصدر:</strong> {selected.sourceRef}</span>
                </div>
              </div>
            )}

            {detailTab === "docs" && (
              <div className="space-y-5">
                <div className="grid gap-5 md:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 p-5">
                    <h4 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-slate-900">
                      <FileCheck2 className="h-4 w-4 text-blue-700" />
                      <span>المستندات الثابتة (تُطلب دائماً)</span>
                    </h4>
                    <ul className="space-y-2.5 text-sm leading-6 text-slate-700">
                      {selected.fixedDocs.map((doc, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-emerald-600" />
                          <span>{doc}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-5">
                    <h4 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-slate-900">
                      <Clock className="h-4 w-4 text-amber-600" />
                      <span>مستندات حسب الحالة</span>
                    </h4>
                    <ul className="space-y-2.5 text-sm leading-6 text-slate-700">
                      {selected.conditionalDocs.map((doc, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="mt-0.5 font-bold text-amber-700">•</span>
                          <span>{doc}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Linked Clickable Entities */}
                <div className="border-t border-slate-100 pt-4">
                  <p className="mb-2.5 text-xs font-bold text-slate-600">
                    الجهات المترابطة بإجراءات التأسيس (اضغط لعرض الخطوات والرسوم):
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {selected.relatedEntityIds.map((id) => {
                      const ent = LEGAL_ENTITIES.find((e) => e.id === id);
                      if (!ent) return null;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setSelectedEntity(ent)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-800 transition-colors hover:bg-blue-100"
                        >
                          <Building className="h-3.5 w-3.5" />
                          <span>{ent.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {detailTab === "fees" && (
              <div className="space-y-4">
                {selected.feesNotice && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-6 text-amber-900">
                    {selected.feesNotice}
                  </div>
                )}
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full min-w-[540px] border-collapse text-right text-sm">
                    <thead>
                      <tr className="bg-slate-100 text-xs text-slate-700">
                        <th className="border-b border-slate-200 p-3">الخدمة / البند</th>
                        <th className="border-b border-slate-200 p-3">قانون الاستثمار 72 لسنة 2017</th>
                        {selected.fees.some((f) => f.law159) && (
                          <th className="border-b border-slate-200 p-3">قانون الشركات 159 لسنة 1981</th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {selected.fees.map((row, idx) => (
                        <tr key={idx} className="hover:bg-slate-50">
                          <td className="p-3 font-bold text-slate-900">{row.service}</td>
                          <td className="p-3 text-slate-700">{row.law72}</td>
                          {selected.fees.some((f) => f.law159) && (
                            <td className="p-3 text-slate-700">{row.law159 || "—"}</td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="text-[11px] text-slate-500">
                  المصدر: {selected.sourceRef} — تنبيه: رسوم دليل أغسطس 2026 تخضع للمراجعة مع أي
                  قرارات لاحقة عند السداد الفعلي.
                </p>
              </div>
            )}
          </div>
        </section>

        {/* Bottom Reference Section Tabs */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setBottomTab("comparison")}
                className={`rounded-xl px-4 py-2 text-xs font-extrabold transition-colors sm:text-sm ${
                  bottomTab === "comparison"
                    ? "bg-blue-700 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                مقارنة سريعة بين الأشكال الـ 6 + جدول رسوم الأموال
              </button>
              <button
                type="button"
                onClick={() => setBottomTab("inkind")}
                className={`rounded-xl px-4 py-2 text-xs font-extrabold transition-colors sm:text-sm ${
                  bottomTab === "inkind"
                    ? "bg-blue-700 text-white"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                دليل الحصة العينية وسجل الخبراء (قرار 457 و567 لسنة 2026)
              </button>
            </div>
            <span className="rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-[11px] font-bold text-amber-800">
              المصدر: دليل أغسطس 2026 + قرار 457/2026
            </span>
          </div>

          {bottomTab === "comparison" ? (
            <div className="space-y-6">
              {/* Desktop Comparison Table */}
              <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full min-w-[680px] border-collapse text-right text-sm">
                  <thead>
                    <tr className="bg-slate-100 text-xs text-slate-700">
                      <th className="border-b border-slate-200 p-3">الشكل القانوني</th>
                      <th className="border-b border-slate-200 p-3">القانون</th>
                      <th className="border-b border-slate-200 p-3">الشركاء / المؤسسون</th>
                      <th className="border-b border-slate-200 p-3">الحد الأدنى لرأس المال</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {COMPANY_TYPES.map((c) => (
                      <tr key={c.id} className="hover:bg-slate-50">
                        <td className="p-3 font-bold text-slate-900">{c.name}</td>
                        <td className="p-3 text-xs text-slate-600">{c.laws}</td>
                        <td className="p-3 text-xs text-slate-700">{c.partnersRule}</td>
                        <td className="p-3 text-xs text-slate-700">{c.minCapital}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Stacked Comparison Cards (< md) */}
              <div className="grid gap-3 md:hidden">
                {COMPANY_TYPES.map((c) => (
                  <article key={c.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
                    <h3 className="text-sm font-extrabold text-slate-900">{c.name}</h3>
                    <p className="text-xs font-semibold text-blue-700">{c.laws}</p>
                    <p className="text-xs text-slate-700">
                      <strong className="text-slate-900">الشركاء: </strong>
                      {c.partnersRule}
                    </p>
                    <p className="text-xs text-slate-700">
                      <strong className="text-slate-900">الحد الأدنى: </strong>
                      {c.minCapital}
                    </p>
                  </article>
                ))}
              </div>

              <div>
                <h3 className="mb-3 text-base font-extrabold text-slate-900">
                  جدول مقارنة رسوم تأسيس شركات الأموال: قانون 72 مقابل قانون 159
                </h3>
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full min-w-[600px] border-collapse text-right text-sm">
                    <thead>
                      <tr className="bg-slate-100 text-xs text-slate-700">
                        <th className="border-b border-slate-200 p-3">البند / الخدمة</th>
                        <th className="border-b border-slate-200 p-3">قانون الاستثمار 72 لسنة 2017</th>
                        <th className="border-b border-slate-200 p-3">قانون الشركات 159 لسنة 1981</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {INCORPORATION_FEES_COMPARISON.map((row, i) => (
                        <tr key={i} className="hover:bg-slate-50">
                          <td className="p-3 font-bold text-slate-900">{row.service}</td>
                          <td className="p-3 text-xs text-slate-700">{row.law72}</td>
                          <td className="p-3 text-xs text-slate-700">{row.law159}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="space-y-2">
                <span className="inline-block rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-800">
                  {IN_KIND_SHARES_GUIDE.effectiveDate}
                </span>
                <h3 className="text-lg font-extrabold text-slate-900">{IN_KIND_SHARES_GUIDE.title}</h3>
                <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs leading-6 text-amber-900">
                  {IN_KIND_SHARES_GUIDE.officialTextNotice}
                </p>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                {IN_KIND_SHARES_GUIDE.registrySections.map((sec, idx) => (
                  <div key={idx} className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-1">
                    <p className="text-sm font-extrabold text-slate-900">{sec.section}</p>
                    <p className="text-xs leading-6 text-slate-700">{sec.eligible}</p>
                  </div>
                ))}
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full min-w-[560px] border-collapse text-right text-sm">
                  <thead>
                    <tr className="bg-slate-100 text-xs text-slate-700">
                      <th className="border-b border-slate-200 p-3">البيان</th>
                      <th className="border-b border-slate-200 p-3">الشركة المساهمة</th>
                      <th className="border-b border-slate-200 p-3">ذ.م.م / الشخص الواحد</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {IN_KIND_SHARES_GUIDE.timelineComparison.map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-50">
                        <td className="p-3 font-bold text-slate-900">{row.item}</td>
                        <td className="p-3 text-xs text-slate-700">{row.jsc}</td>
                        <td className="p-3 text-xs text-slate-700">{row.llcSpc}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-900 p-4 text-xs text-white space-y-1.5">
                <p className="font-extrabold text-blue-300">مواعيد توفيق الأوضاع بقرار 457 لسنة 2026:</p>
                {IN_KIND_SHARES_GUIDE.deadlines.map((d, i) => (
                  <p key={i}>• {d}</p>
                ))}
              </div>
            </div>
          )}
        </section>
      </main>

      <EntityDetailModal entity={selectedEntity} onClose={() => setSelectedEntity(null)} />
    </div>
  );
}
