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
    <div className="min-h-screen bg-slate-950 text-white flex flex-col">
      <PublicKnowledgeNav dark />

      {/* Hero Section */}
      <section className="relative overflow-hidden pt-16 pb-24">
        {/* Background glow */}
        <div className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 w-[800px] h-[420px] rounded-full bg-blue-600/20 blur-3xl" />

        <div className="relative max-w-7xl mx-auto px-6 grid lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-7 text-center lg:text-right">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-blue-500/10 border border-blue-400/20 text-blue-300 text-xs font-semibold">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span>مصمم خصيصاً لمحامي الشركات وهيئة الاستثمار (GAFI)</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold leading-[1.2] tracking-tight">
              جهّز ملفات الجمعيات العامة
              <span className="block text-transparent bg-clip-text bg-gradient-to-l from-amber-300 via-amber-400 to-yellow-200 mt-2">
                في دقائق بدل ساعات
              </span>
            </h1>

            <p className="text-lg text-slate-300 leading-relaxed max-w-2xl mx-auto lg:mx-0">
              منصة ذكية لمكاتب المحاماة لتوليد كافة مستندات التأسيس والجمعيات
              العامة العادية وغير العادية للشركات ذات المسئولية المحدودة وشركات
              الشخص الواحد والمساهمة بصياغة قانونية منضبطة، مع فحص تلقائي
              للغرف الصناعية والتواريخ والاستعلام الأمني.
            </p>

            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-4 pt-2">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 px-7 py-3.5 bg-gradient-to-l from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold rounded-xl shadow-xl shadow-blue-600/25 transition-all"
              >
                <span>إنشاء حساب مكتب مجاني</span>
                <ArrowLeft className="w-4 h-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 px-7 py-3.5 bg-white/5 hover:bg-white/10 border border-white/15 text-white font-semibold rounded-xl transition-all"
              >
                لدي حساب بالفعل
              </Link>
            </div>

            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-6 pt-3 text-xs text-slate-400">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                مجاني بالكامل للبداية
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                قانون 159/1981 وقانون 72/2017
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                تشفير AES-256 + 2FA
              </span>
            </div>
          </div>

          {/* Interactive Preview Card */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-white/10 bg-slate-900/90 backdrop-blur-xl p-6 shadow-2xl space-y-5">
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/15 flex items-center justify-center">
                    <Building2 className="w-5 h-5 text-emerald-400" />
                  </div>
                  <div>
                    <p className="font-bold text-sm text-white">
                      حزمة مستندات جاهزة للطباعة
                    </p>
                    <p className="text-xs text-slate-400">
                      تعديل المواد (6، 12، 13، 38) — ش.ذ.م.م
                    </p>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 text-[11px] font-bold">
                  Word + ZIP
                </span>
              </div>

              <div className="space-y-2.5 text-sm">
                {[
                  "محضر اجتماع الجمعية العامة (عادية / غير عادية).docx",
                  "عقد التعديل (متوافق مع شباك هيئة الاستثمار).docx",
                  "عقد بيع وتنازل الحصص + دفتر الحصص الإجباري.docx",
                  "كشف حضور الشركاء + حافظة استلام الدعاوى.docx",
                  "دعوة الهيئة العامة للاستثمار + إقرار سيناء.docx",
                  "إقرارات قبول التعيين (قرار 664/2026) + استعلام أمني.docx",
                ].map((item, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-white/[0.03] border border-white/5"
                  >
                    <span className="text-slate-200 text-xs truncate">{item}</span>
                    <span className="text-[11px] text-blue-400 font-semibold shrink-0 mr-2">
                      جاهز ✓
                    </span>
                  </div>
                ))}
              </div>

              <div className="rounded-xl bg-amber-500/10 border border-amber-400/20 p-3.5 text-xs text-amber-200 flex items-start gap-2.5">
                <Zap className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>
                  تنبيه ذكي: تم فحص الغرف الصناعية الـ 19 والتأكد من أن تاريخ
                  الجمعية لا يوافق يوم جمعة أو عطلة رسمية.
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Knowledge Base Quick Strip */}
      <section className="py-12 bg-slate-900/80 border-t border-white/10">
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="text-2xl font-extrabold text-white">قاعدة المعرفة القانونية (مفتوحة مجاناً)</h2>
              <p className="text-sm text-slate-400 mt-1">
                تصفح دلائل التأسيس، مسار اعتماد الجمعيات بالهيئة، والأنشطة والغرف بدون الحاجة لتسجيل الدخول
              </p>
            </div>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Link href="/knowledge/incorporation" className="p-5 rounded-2xl bg-slate-950 border border-white/10 hover:border-blue-400/50 transition-all space-y-2">
              <Building2 className="w-6 h-6 text-blue-400" />
              <h3 className="font-bold text-white">دليل التأسيس</h3>
              <p className="text-xs text-slate-400">6 أشكال شركات + رسوم 72/159 + قرار الحصة العينية 457/2026</p>
            </Link>
            <Link href="/knowledge/assemblies" className="p-5 rounded-2xl bg-slate-950 border border-white/10 hover:border-amber-400/50 transition-all space-y-2">
              <BookOpen className="w-6 h-6 text-amber-400" />
              <h3 className="font-bold text-white">دليل الجمعيات</h3>
              <p className="text-xs text-slate-400">عادية وغير عادية + مسار GAFI + دفتر الحصص الإجباري</p>
            </Link>
            <Link href="/knowledge/activities" className="p-5 rounded-2xl bg-slate-950 border border-white/10 hover:border-emerald-400/50 transition-all space-y-2">
              <Factory className="w-6 h-6 text-emerald-400" />
              <h3 className="font-bold text-white">الأنشطة والغرف</h3>
              <p className="text-xs text-slate-400">الأنشطة التأسيسية أكتوبر 2025 + الغرف الصناعية الـ 19</p>
            </Link>
            <Link href="/assemblies/new" className="p-5 rounded-2xl bg-gradient-to-br from-blue-600/25 to-indigo-600/25 border border-blue-400/30 hover:border-blue-400 transition-all space-y-2">
              <FileText className="w-6 h-6 text-blue-300" />
              <h3 className="font-bold text-white">كتابة الجمعيات آلياً</h3>
              <p className="text-xs text-slate-300">توليد حزمة Word عادية وغير عادية بضغطة زر</p>
            </Link>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-20 bg-slate-900/50 border-y border-white/5">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <h2 className="text-3xl font-extrabold text-white mb-3">
              كل أدوات محامي الشركات في مكان واحد
            </h2>
            <p className="text-slate-400">
              صُممت المنصة لتنفيذ قواعد مكتبك القانونية بدقة متناهية ومنع الأخطاء
              الإجرائية أمام هيئة الاستثمار
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            <div className="rounded-2xl bg-slate-900 border border-white/10 p-7 hover:border-blue-500/40 transition-all">
              <div className="w-12 h-12 rounded-xl bg-blue-500/15 flex items-center justify-center mb-5">
                <FileText className="w-6 h-6 text-blue-400" />
              </div>
              <h3 className="text-lg font-bold text-white mb-2">
                توليد فوري بصيغة Word
              </h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                تحميل فردي لكل مستند أو تحميل الكل مضغوطاً في ملف ZIP، مع ضبط
                الهيدر باسم الشركة ورقم السجل التجاري والقانون تلقائياً.
              </p>
            </div>

            <div className="rounded-2xl bg-slate-900 border border-white/10 p-7 hover:border-amber-500/40 transition-all">
              <div className="w-12 h-12 rounded-xl bg-amber-500/15 flex items-center justify-center mb-5">
                <Zap className="w-6 h-6 text-amber-400" />
              </div>
              <h3 className="text-lg font-bold text-white mb-2">
                فحص قانوني وذكي مدمج
              </h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                تحذير تلقائي للأنشطة الخاضعة للغرف الصناعية الـ 19، منع يوم
                الجمعة، ضبط الصياغة (مفرد/مثنى/جمع)، واستبعاد المدير الداعي من
                كشف الاستلام.
              </p>
            </div>

            <div id="security" className="rounded-2xl bg-slate-900 border border-white/10 p-7 hover:border-emerald-500/40 transition-all">
              <div className="w-12 h-12 rounded-xl bg-emerald-500/15 flex items-center justify-center mb-5">
                <ShieldCheck className="w-6 h-6 text-emerald-400" />
              </div>
              <h3 className="text-lg font-bold text-white mb-2">
                أقصى درجات الأمان والخصوصية
              </h3>
              <p className="text-sm text-slate-400 leading-relaxed">
                تشفير AES-256-GCM لكل المستندات المخزنة، مصادقة ثنائية (2FA)،
                عزل كامل لبيانات كل مكتب (RLS)، وسجل عمليات أمني شامل.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Supported Documents */}
      <section id="documents" className="py-20">
        <div className="max-w-7xl mx-auto px-6 grid md:grid-cols-2 gap-8">
          <div className="rounded-2xl bg-slate-900 border border-white/10 p-8">
            <span className="inline-block px-3 py-1 rounded-full bg-blue-500/15 text-blue-300 text-xs font-bold mb-4">
              ذات مسئولية محدودة (ش.ذ.م.م) ومساهمة
            </span>
            <h3 className="text-xl font-bold mb-4">حزمة الجمعية العادية وغير العادية</h3>
            <ul className="space-y-2.5 text-sm text-slate-300">
              {[
                "محضر اجتماع الجمعية العامة (العادية بإقرار 270/2023 أو غير العادية)",
                "عقد التعديل (متوافق مع شباك هيئة الاستثمار والشهر العقاري)",
                "عقود بيع وتنازل الحصص + دفتر الحصص الإجباري",
                "كشف حضور الشركاء والمديرين + حافظة استلام الدعاوى",
                "دعوة هيئة الاستثمار + إقرار عدم مزاولة النشاط بسيناء",
                "إقرارات قبول تعيين المديرين (664/2026) + الاستعلام الأمني للأجانب",
              ].map((doc, idx) => (
                <li key={idx} className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0" />
                  <span>{doc}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl bg-slate-900 border border-white/10 p-8 flex flex-col justify-between">
            <div>
              <span className="inline-block px-3 py-1 rounded-full bg-amber-500/15 text-amber-300 text-xs font-bold mb-4">
                شركة الشخص الواحد وشركات الأشخاص
              </span>
              <h3 className="text-xl font-bold mb-4">تأسيس وتعديل متكامل لـ 6 أشكال شركات</h3>
              <ul className="space-y-2.5 text-sm text-slate-300">
                {[
                  "قرار مالك شركة الشخص الواحد + مشروع عقد تعديل النظام الأساسي",
                  "عقد بيع ونقل الملكية (مع حد أدنى 1000 جم بالقرار 2928/2022)",
                  "قائمة المراجعة بالهيئة + ضوابط الحصة العينية (قرار 457 و567 لسنة 2026)",
                  "إقرار عدم مزاولة النشاط في شبه جزيرة سيناء",
                  "إقرار قبول تعيين المدير + الاستعلام الأمني إن وجد أجنبي",
                ].map((doc, idx) => (
                  <li key={idx} className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>{doc}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-8 pt-5 border-t border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <Lock className="w-4 h-4 text-emerald-400" />
                <span>بيانات كل مكتب معزولة ومشفرة بالكامل</span>
              </div>
              <Link
                href="/register"
                className="text-sm font-bold text-amber-400 hover:text-amber-300"
              >
                جرّب مجاناً ←
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-t border-white/10 py-8 bg-slate-950">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>© 2026 جمعياتي — منصة توليد مستندات الشركات المصرية</p>
          <p>مبنية بأعلى معايير الأمان والتشفير لمكاتب المحاماة</p>
        </div>
      </footer>
    </div>
  );
}
