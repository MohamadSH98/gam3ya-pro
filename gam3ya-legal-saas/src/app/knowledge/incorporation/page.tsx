"use client";

import { useState } from "react";
import Link from "next/link";
import { PublicKnowledgeNav } from "@/components/PublicKnowledgeNav";
import {
  COMPANY_TYPES,
  INCORPORATION_FEES_COMPARISON,
  IN_KIND_SHARES_GUIDE,
  PROHIBITED_ACTIVITIES_LLC_SPC,
} from "@/lib/legal/knowledge-base";
import {
  Building2,
  CheckCircle2,
  AlertTriangle,
  Scale,
  Clock,
  FileCheck2,
  ArrowLeft,
} from "lucide-react";

export default function IncorporationKnowledgePage() {
  const [selectedId, setSelectedId] = useState<string>("LLC");
  const selected = COMPANY_TYPES.find((c) => c.id === selectedId) || COMPANY_TYPES[0];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <PublicKnowledgeNav />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        <div className="bg-gradient-to-l from-slate-950 to-slate-900 text-white rounded-3xl p-8 shadow-xl border border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-2 max-w-3xl">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 text-xs font-bold">
                <Scale className="w-3.5 h-3.5" />
                قاعدة المعرفة القانونية المجانية — بدون تسجيل دخول
              </span>
              <h1 className="text-3xl font-extrabold">دليل تأسيس الشركات في مصر</h1>
              <p className="text-slate-300 text-sm leading-relaxed">
                مقارنة شاملة لأشكال الشركات المعتمدة (باستثناء شركة التوصية بالأسهم)، المستندات الثابتة والمستندات حسب الحالة، رسوم قانون 72/2017 مقابل قانون 159/1981، وأحدث ضوابط الحصة العينية وفق القرار 457 لسنة 2026.
              </p>
            </div>
            <Link
              href="/incorporations/new"
              className="px-5 py-3 bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold rounded-xl text-sm inline-flex items-center gap-2"
            >
              <span>ابدأ معالج التأسيس الآلي</span>
              <ArrowLeft className="w-4 h-4" />
            </Link>
          </div>
        </div>

        <section className="space-y-4">
          <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
            <Building2 className="w-5 h-5 text-amber-600" />
            <span>1. اختر الشكل القانوني للشركة</span>
          </h2>
          <div className="flex flex-wrap gap-2">
            {COMPANY_TYPES.map((ct) => (
              <button
                key={ct.id}
                type="button"
                onClick={() => setSelectedId(ct.id)}
                className={`px-4 py-2.5 rounded-xl text-sm font-bold transition-all border ${
                  selectedId === ct.id
                    ? "bg-slate-900 text-white border-slate-900 shadow-md"
                    : "bg-white text-slate-700 border-slate-200 hover:border-amber-500"
                }`}
              >
                {ct.name}
              </button>
            ))}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-2xl font-extrabold text-slate-900">{selected.name}</h3>
                <p className="text-sm text-amber-700 font-bold mt-1">{selected.laws}</p>
              </div>
              <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold">
                {selected.contentStatus}
              </span>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                <p className="text-xs font-bold text-slate-500 mb-1">عدد الشركاء / المؤسسين</p>
                <p className="font-semibold text-slate-900">{selected.partnersRule}</p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                <p className="text-xs font-bold text-slate-500 mb-1">الحد الأدنى لرأس المال</p>
                <p className="font-semibold text-slate-900">{selected.minCapital}</p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                <p className="text-xs font-bold text-slate-500 mb-1">نطاق المسئولية</p>
                <p className="font-semibold text-slate-900">{selected.liability}</p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                <p className="text-xs font-bold text-slate-500 mb-1">الإدارة</p>
                <p className="font-semibold text-slate-900">{selected.management}</p>
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-6">
              <div className="rounded-xl border border-slate-200 p-5">
                <h4 className="font-bold text-slate-900 mb-3 flex items-center gap-2">
                  <FileCheck2 className="w-4 h-4 text-amber-600" />
                  <span>المستندات الثابتة المطلوبة</span>
                </h4>
                <ul className="space-y-2 text-sm text-slate-700">
                  {selected.fixedDocs.map((doc, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{doc}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-5 space-y-4">
                <div>
                  <h4 className="font-bold text-slate-900 mb-3 flex items-center gap-2">
                    <Clock className="w-4 h-4 text-amber-600" />
                    <span>مستندات حسب الحالة</span>
                  </h4>
                  <ul className="space-y-2 text-sm text-slate-700">
                    {selected.conditionalDocs.map((doc, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="text-amber-600 font-bold">•</span>
                        <span>{doc}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                {selected.notes.length > 0 && (
                  <div className="pt-3 border-t border-amber-200">
                    <p className="text-xs font-bold text-amber-900 mb-1.5">تنبيهات قانونية هامة:</p>
                    <ul className="space-y-1 text-xs text-amber-900">
                      {selected.notes.map((n, i) => (
                        <li key={i}>— {n}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <h2 className="text-lg font-extrabold text-slate-900">2. جدول مقارنة سريع بين الأشكال القانونية</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-right border-collapse">
              <thead>
                <tr className="bg-slate-100 text-slate-700">
                  <th className="p-3 border border-slate-200">الشكل القانوني</th>
                  <th className="p-3 border border-slate-200">القانون</th>
                  <th className="p-3 border border-slate-200">الشركاء</th>
                  <th className="p-3 border border-slate-200">الحد الأدنى لرأس المال</th>
                </tr>
              </thead>
              <tbody>
                {COMPANY_TYPES.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="p-3 border border-slate-200 font-bold">{c.name}</td>
                    <td className="p-3 border border-slate-200 text-slate-600">{c.laws}</td>
                    <td className="p-3 border border-slate-200">{c.partnersRule}</td>
                    <td className="p-3 border border-slate-200">{c.minCapital}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="bg-rose-50 border border-rose-200 rounded-2xl p-6 space-y-2">
          <h3 className="text-base font-extrabold text-rose-900 flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-rose-600" />
            <span>الأنشطة المحظورة على شركات المسئولية المحدودة وشركات الشخص الواحد (م 5 و129 مكرر 2)</span>
          </h3>
          <p className="text-sm text-rose-800">
            يحظر القانون رقم 159 لسنة 1981 على هذه الشركات مزاولة:{" "}
            {PROHIBITED_ACTIVITIES_LLC_SPC.map((p) => p.label)
              .filter((v, i, a) => a.indexOf(v) === i)
              .join("، ")}
            .
          </p>
        </section>

        <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold text-slate-900">
              3. مقارنة رسوم التأسيس: قانون 72 لسنة 2017 مقابل قانون 159 لسنة 1981
            </h2>
            <span className="text-xs px-3 py-1 rounded-full bg-amber-100 text-amber-800 font-semibold">
              المصدر: دليل مراكز خدمات المستثمرين (أغسطس 2026) — يُراجع التحديث عند التقديم
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-right border-collapse">
              <thead>
                <tr className="bg-slate-100 text-slate-700">
                  <th className="p-3 border border-slate-200">البند / الخدمة</th>
                  <th className="p-3 border border-slate-200">قانون الاستثمار 72 لسنة 2017</th>
                  <th className="p-3 border border-slate-200">قانون الشركات 159 لسنة 1981</th>
                </tr>
              </thead>
              <tbody>
                {INCORPORATION_FEES_COMPARISON.map((row, i) => (
                  <tr key={i} className="hover:bg-slate-50">
                    <td className="p-3 border border-slate-200 font-bold">{row.service}</td>
                    <td className="p-3 border border-slate-200 text-slate-700">{row.law72}</td>
                    <td className="p-3 border border-slate-200 text-slate-700">{row.law159}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="bg-white rounded-2xl border-2 border-amber-200 p-6 sm:p-8 shadow-sm space-y-6">
          <div className="space-y-2">
            <span className="inline-block px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-bold">
              {IN_KIND_SHARES_GUIDE.effectiveDate}
            </span>
            <h2 className="text-xl font-extrabold text-slate-900">{IN_KIND_SHARES_GUIDE.title}</h2>
            <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-4 py-2.5">
              {IN_KIND_SHARES_GUIDE.officialTextNotice}
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-4">
            {IN_KIND_SHARES_GUIDE.registrySections.map((sec, idx) => (
              <div key={idx} className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <p className="font-bold text-slate-900 text-sm mb-1">{sec.section}</p>
                <p className="text-xs text-slate-700 leading-relaxed">{sec.eligible}</p>
              </div>
            ))}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm text-right border-collapse">
              <thead>
                <tr className="bg-slate-100 text-slate-700">
                  <th className="p-3 border border-slate-200">البيان</th>
                  <th className="p-3 border border-slate-200">الشركة المساهمة</th>
                  <th className="p-3 border border-slate-200">ذ.م.م / الشخص الواحد</th>
                </tr>
              </thead>
              <tbody>
                {IN_KIND_SHARES_GUIDE.timelineComparison.map((row, idx) => (
                  <tr key={idx}>
                    <td className="p-3 border border-slate-200 font-bold">{row.item}</td>
                    <td className="p-3 border border-slate-200">{row.jsc}</td>
                    <td className="p-3 border border-slate-200">{row.llcSpc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="bg-slate-950 text-white rounded-xl p-4 space-y-1.5 text-xs">
            <p className="font-bold text-amber-400">مواعيد توفيق الأوضاع بقرار 457 لسنة 2026:</p>
            {IN_KIND_SHARES_GUIDE.deadlines.map((d, i) => (
              <p key={i}>• {d}</p>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
