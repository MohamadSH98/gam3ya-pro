import Link from "next/link";
import { PublicKnowledgeNav } from "@/components/PublicKnowledgeNav";
import {
  ArrowLeft,
  BookOpen,
  Building2,
  CheckCircle2,
  Factory,
  FileText,
  Lock,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";

export default function LandingPage() {
  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden bg-slate-50 text-slate-900">
      <PublicKnowledgeNav />

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-200/80 bg-gradient-to-b from-white via-blue-50/40 to-slate-50 py-12 sm:py-16 lg:py-20">
        <div className="pointer-events-none absolute -top-24 left-1/2 h-72 w-full max-w-3xl -translate-x-1/2 rounded-full bg-blue-100/70 blur-3xl" />

        <div className="relative mx-auto grid w-full max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12">
          <div className="min-w-0 space-y-6 text-center lg:col-span-7 lg:text-right">
            <div className="inline-flex max-w-full flex-wrap items-center justify-center gap-2 rounded-2xl border border-blue-200 bg-blue-50 px-3.5 py-1.5 text-center text-xs font-bold leading-relaxed text-blue-800 sm:rounded-full">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-blue-600" />
              <span>مصمم خصيصاً لمحامي الشركات ومكاتب المحاسبة في مصر</span>
            </div>

            <h1 className="text-2xl font-extrabold leading-[1.35] tracking-tight text-slate-900 sm:text-4xl lg:text-5xl">
              جهّز ملفات الجمعيات العامة
              <span className="mt-1 block bg-gradient-to-l from-blue-700 to-indigo-600 bg-clip-text pb-2 pt-1 leading-[1.45] text-transparent">
                في دقائق بدل ساعات
              </span>
            </h1>

            <p className="mx-auto max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base lg:mx-0 lg:text-lg">
              منصة قانونية متكاملة لمكاتب المحاماة لتوليد مستندات التأسيس والجمعيات العامة
              العادية وغير العادية بصياغة منضبطة وفق قانون 159 لسنة 1981 وقانون 72 لسنة 2017، مع
              فحص تلقائي للغرف الصناعية والنصاب والاستعلام الأمني.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-1 lg:justify-start">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-blue-700 to-indigo-700 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-700/20 transition-all hover:from-blue-600 hover:to-indigo-600"
              >
                <span>إنشاء حساب مكتب مجاني</span>
                <ArrowLeft className="h-4 w-4" />
              </Link>
              <Link
                href="/knowledge/incorporation"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-sm font-bold text-slate-800 shadow-sm transition-colors hover:bg-slate-50"
              >
                <BookOpen className="h-4 w-4 text-blue-700" />
                <span>تصفح الدليل القانوني مجاناً</span>
              </Link>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 pt-2 text-xs font-semibold text-slate-600 lg:justify-start">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                مجاني بالكامل في الإطلاق
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                قانون 159/1981 وقانون 72/2017
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                تشفير AES-256 + 2FA
              </span>
            </div>
          </div>

          {/* Interactive Preview Card */}
          <div className="min-w-0 lg:col-span-5">
            <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xl shadow-slate-200/60 sm:p-6">
              <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                    <Building2 className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold text-slate-900">
                      حزمة مستندات جاهزة للطباعة
                    </p>
                    <p className="text-xs text-slate-500">
                      تعديل المواد (6، 12، 13، 38) — ش.ذ.م.م
                    </p>
                  </div>
                </div>
                <span className="shrink-0 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
                  Word + ZIP
                </span>
              </div>

              <div className="space-y-2 text-sm">
                {[
                  "محضر اجتماع الجمعية العامة (عادية / غير عادية).docx",
                  "عقد التعديل (متوافق مع شباك هيئة الاستثمار).docx",
                  "عقود بيع وتنازل الحصص + دفتر الحصص الإجباري.docx",
                  "كشف حضور الشركاء + حافظة استلام الدعاوى.docx",
                  "دعوة الهيئة العامة للاستثمار + إقرار سيناء.docx",
                  "إقرارات قبول التعيين (664/2026) + الاستعلام الأمني.docx",
                ].map((item, i) => (
                  <div
                    key={i}
                    className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2.5"
                  >
                    <span className="min-w-0 flex-1 truncate text-xs font-medium text-slate-700">
                      {item}
                    </span>
                    <span className="shrink-0 text-[11px] font-bold text-emerald-700">
                      جاهز ✓
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-900">
                <Zap className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <span>
                  فحص تلقائي ذكي: مراجعة الغرف الصناعية الـ 19 والتحقق من خلو تاريخ الجمعية من يوم
                  الجمعة والعطلات الرسمية.
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3-Step User Journey */}
      <section className="border-b border-slate-200/80 bg-white py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-extrabold text-slate-900">
                رحلتك في المنصة: اعرف ← اكتب ← احفظ شركاتك
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                تصفح الدليل القانوني بدون تسجيل دخول، ثم سجّل مكتبك لتوليد حزم Word المشفرة وحفظ
                بيانات شركاتك.
              </p>
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-6 space-y-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-blue-700 text-xs font-extrabold text-white">
                1
              </span>
              <h3 className="text-base font-extrabold text-slate-900">اعرف الإجراءات والرسوم</h3>
              <p className="text-xs leading-6 text-slate-600">
                دليل محدث لـ 6 أشكال شركات، مقارنة رسوم قانون 72 مقابل 159، ضوابط الحصة العينية
                457/2026، والأنشطة التأسيسية أكتوبر 2025.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-6 space-y-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-blue-700 text-xs font-extrabold text-white">
                2
              </span>
              <h3 className="text-base font-extrabold text-slate-900">اكتب الجمعية آلياً</h3>
              <p className="text-xs leading-6 text-slate-600">
                ارفع السجل التجاري والعقد للقراءة الذكية (OCR) مع شاشة مراجعة بشرية، ثم ولّد ملفات
                Word قابلة للتعديل والطباعة فوراً.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-6 space-y-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-blue-700 text-xs font-extrabold text-white">
                3
              </span>
              <h3 className="text-base font-extrabold text-slate-900">احفظ ملفات شركاتك بأمان</h3>
              <p className="text-xs leading-6 text-slate-600">
                ملف مستقل لكل شركة يضم شركاءها وتعديلاتها التاريخية دون إعادة رفع المستندات، مع
                تشفير كامل وإمكانية الحذف النهائي في أي وقت.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Free Knowledge Base Strip */}
      <section className="py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 space-y-6">
          <div>
            <h2 className="text-2xl font-extrabold text-slate-900">
              قاعدة المعرفة القانونية (متاحة مجاناً بدون حساب)
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              اختر الدليل المطلوب للوصول إلى الخطوات، المستندات، الرسوم، والكيانات المترابطة
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Link
              href="/knowledge/incorporation"
              className="group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition-all hover:border-blue-300 hover:shadow-md"
            >
              <div className="space-y-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                  <Building2 className="h-5 w-5" />
                </div>
                <h3 className="font-extrabold text-slate-900 group-hover:text-blue-700">
                  دليل التأسيس
                </h3>
                <p className="text-xs leading-5 text-slate-600">
                  6 أشكال شركات + رسوم 72/159 + قرار الحصة العينية 457/2026
                </p>
              </div>
              <span className="mt-4 text-xs font-bold text-blue-700">تصفح الدليل ←</span>
            </Link>

            <Link
              href="/knowledge/assemblies"
              className="group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition-all hover:border-blue-300 hover:shadow-md"
            >
              <div className="space-y-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
                  <BookOpen className="h-5 w-5" />
                </div>
                <h3 className="font-extrabold text-slate-900 group-hover:text-blue-700">
                  دليل الجمعيات
                </h3>
                <p className="text-xs leading-5 text-slate-600">
                  العادية وغير العادية + مسار GAFI + دفتر الحصص الإجباري
                </p>
              </div>
              <span className="mt-4 text-xs font-bold text-blue-700">تصفح الدليل ←</span>
            </Link>

            <Link
              href="/knowledge/activities"
              className="group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition-all hover:border-blue-300 hover:shadow-md"
            >
              <div className="space-y-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                  <Factory className="h-5 w-5" />
                </div>
                <h3 className="font-extrabold text-slate-900 group-hover:text-blue-700">
                  الأنشطة والغرف
                </h3>
                <p className="text-xs leading-5 text-slate-600">
                  الأنشطة التأسيسية أكتوبر 2025 + الغرف الصناعية والتجارية
                </p>
              </div>
              <span className="mt-4 text-xs font-bold text-blue-700">ابحث في الأنشطة ←</span>
            </Link>

            <Link
              href="/assemblies/new"
              className="group flex flex-col justify-between rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50 to-indigo-50/70 p-5 shadow-sm transition-all hover:border-blue-400 hover:shadow-md"
            >
              <div className="space-y-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-700 text-white">
                  <FileText className="h-5 w-5" />
                </div>
                <h3 className="font-extrabold text-slate-900">كتابة الجمعيات آلياً</h3>
                <p className="text-xs leading-5 text-slate-700">
                  توليد حزمة Word عادية وغير عادية بضغطة زر ومراجعة بشرية
                </p>
              </div>
              <span className="mt-4 text-xs font-bold text-blue-700">ابدأ الآن ←</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Supported Packages + Privacy */}
      <section className="border-t border-slate-200/80 bg-white py-12">
        <div className="mx-auto grid max-w-7xl gap-6 px-4 sm:px-6 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6 sm:p-7 space-y-4">
            <span className="inline-block rounded-full bg-blue-50 border border-blue-200 px-3 py-1 text-xs font-bold text-blue-700">
              ذات مسئولية محدودة (ش.ذ.م.م) ومساهمة
            </span>
            <h3 className="text-xl font-extrabold text-slate-900">
              حزمة الجمعية العادية وغير العادية
            </h3>
            <ul className="space-y-2.5 text-sm text-slate-700">
              {[
                "محضر اجتماع الجمعية العامة (العادية بإقرار 270/2023 أو غير العادية)",
                "عقد التعديل متوافق مع شباك هيئة الاستثمار والشهر العقاري",
                "عقود بيع وتنازل الحصص + دفتر الحصص الإجباري",
                "كشف حضور الشركاء والمديرين + حافظة استلام الدعاوى",
                "دعوة هيئة الاستثمار + إقرار عدم مزاولة النشاط بسيناء",
                "إقرارات قبول تعيين المديرين (664/2026) + الاستعلام الأمني للأجانب",
              ].map((doc, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{doc}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/70 p-6 sm:p-7 space-y-6">
            <div className="space-y-4">
              <span className="inline-block rounded-full bg-indigo-50 border border-indigo-200 px-3 py-1 text-xs font-bold text-indigo-700">
                الخصوصية والأمان القانوني
              </span>
              <h3 className="text-xl font-extrabold text-slate-900">
                تأسيس وتعديل لـ 6 أشكال شركات ببيانات معزولة تماماً
              </h3>
              <ul className="space-y-2.5 text-sm text-slate-700">
                {[
                  "قرار مالك شركة الشخص الواحد + حد أدنى 1,000 جم (قرار 2928/2022)",
                  "ملفات التأسيس للشركات ذات المسئولية والمساهمة والأشخاص والمنشأة الفردية",
                  "ضوابط الحصة العينية وسجل خبراء التقييم (قرار 457 و567 لسنة 2026)",
                  "تشفير AES-256-GCM وعزل كامل لبيانات كل مكتب (RLS) + مصادقة ثنائية 2FA",
                  "بياناتك لصاحب الحساب فقط — إمكانية الحذف النهائي في أي وقت",
                ].map((doc, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
                    <span>{doc}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                <Lock className="h-4 w-4 text-emerald-600" />
                <span>بيانات كل مكتب معزولة ومشفرة بالكامل</span>
              </div>
              <Link
                href="/register"
                className="text-sm font-extrabold text-blue-700 hover:text-blue-800 hover:underline"
              >
                جرّب مجاناً ←
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-t border-slate-200 bg-white py-6">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 text-xs text-slate-500 sm:flex-row sm:px-6">
          <p>© 2026 جمعياتي — منصة محامي الشركات وإجراءات هيئة الاستثمار المصرية</p>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/knowledge/incorporation" className="hover:text-blue-700">دليل التأسيس</Link>
            <Link href="/knowledge/assemblies" className="hover:text-blue-700">دليل الجمعيات</Link>
            <Link href="/knowledge/activities" className="hover:text-blue-700">الأنشطة والغرف</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
