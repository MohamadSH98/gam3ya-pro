import Link from "next/link";
import { PublicKnowledgeNav } from "@/components/PublicKnowledgeNav";
import { BookOpen, Briefcase, CalendarClock, CheckCircle2, Lock, Sparkles } from "lucide-react";

export default function ServicesComingSoonPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <PublicKnowledgeNav />

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
        <section className="rounded-3xl bg-gradient-to-l from-slate-900 via-blue-950 to-indigo-950 p-6 text-white shadow-xl sm:p-8 space-y-3">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-500/20 px-3 py-1 text-xs font-bold text-amber-200">
            <Sparkles className="h-3.5 w-3.5" />
            المرحلة الثانية — قريباً
          </span>
          <h1 className="text-2xl font-extrabold sm:text-3xl">
            خدماتي القانونية (حجز استشارة وتنفيذ إجراءات)
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-slate-300">
            نجهز حالياً شبكة محامي الشركات ونظام التسعير حسب المحافظة ونوع الإجراء والنشاط. في مرحلة
            الإطلاق الحالية تظل قاعدة المعرفة وأداة كتابة الجمعيات مجانيتين بالكامل.
          </p>
        </section>

        <div className="grid gap-6 md:grid-cols-2">
          <article className="flex flex-col justify-between space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                  <CalendarClock className="h-6 w-6" />
                </div>
                <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">
                  قريباً
                </span>
              </div>
              <h2 className="text-xl font-extrabold text-slate-900">حجز استشارة قانونية متخصصة</h2>
              <p className="text-sm leading-6 text-slate-600">
                احجز جلسة استشارية مع محامي شركات معتمد لمراجعة هيكلة الشركاء، تقييم الحصص العينية
                (قرار 457/2026)، أو اشتراطات الأنشطة المقيدة قبل التقديم للهيئة.
              </p>
              <ul className="space-y-1.5 pt-2 text-xs text-slate-600">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span>مواعيد حجز مرنة عبر الهاتف أو الفيديو</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span>مراجعة مسبقة لمستندات الشركة قبل الاجتماع</span>
                </li>
              </ul>
            </div>
            <button
              type="button"
              disabled
              className="flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-xl bg-slate-200 py-3 text-sm font-bold text-slate-500"
            >
              <Lock className="h-4 w-4" />
              <span>الحجز غير متاح حالياً — قريباً</span>
            </button>
          </article>

          <article className="flex flex-col justify-between space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-7">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
                  <Briefcase className="h-6 w-6" />
                </div>
                <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">
                  قريباً
                </span>
              </div>
              <h2 className="text-xl font-extrabold text-slate-900">طلب محامٍ لتنفيذ الإجراءات بالهيئة</h2>
              <p className="text-sm leading-6 text-slate-600">
                إسناد إنهاء إجراءات التأسيس أو اعتماد الجمعية والشهر العقاري والسجل التجاري لمكتب
                محاماة معتمد حسب محافظتك ونوع النشاط مع تتبع حالة الطلب خطوة بخطوة.
              </p>
              <ul className="space-y-1.5 pt-2 text-xs text-slate-600">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span>تسعير شفاف حسب نوع الإجراء والمحافظة والنشاط</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span>تتبع لحظي للمراحل: مستلم ← قيد التنفيذ ← مكتمل</span>
                </li>
              </ul>
            </div>
            <button
              type="button"
              disabled
              className="flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-xl bg-slate-200 py-3 text-sm font-bold text-slate-500"
            >
              <Lock className="h-4 w-4" />
              <span>التقديم غير متاح حالياً — قريباً</span>
            </button>
          </article>
        </div>

        {/* Value Redirect Card */}
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-blue-200 bg-blue-50/70 p-6">
          <div className="space-y-1">
            <h3 className="text-base font-extrabold text-slate-900">
              متاح الآن مجاناً أثناء انتظار إطلاق الخدمات البشرية
            </h3>
            <p className="text-xs leading-6 text-slate-600">
              يمكنك استخدام الدليل القانوني أو توليد محاضر الجمعيات وعقود التعديل Word فوراً بنفسك.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/knowledge/incorporation"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-50"
            >
              <BookOpen className="h-4 w-4 text-blue-700" />
              <span>تصفح الدليل القانوني</span>
            </Link>
            <Link
              href="/assemblies/new"
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-blue-800"
            >
              <span>ابدأ كتابة الجمعية آلياً</span>
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
