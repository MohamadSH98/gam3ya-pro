import { PublicKnowledgeNav } from "@/components/PublicKnowledgeNav";
import { Briefcase, CalendarClock, Lock, Sparkles } from "lucide-react";

export default function ServicesComingSoonPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <PublicKnowledgeNav />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-8">
        <div className="bg-slate-950 text-white rounded-3xl p-8 shadow-xl border border-slate-800 space-y-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5" />
            المرحلة الثانية — قريباً
          </span>
          <h1 className="text-3xl font-extrabold">خدماتي القانونية (حجز استشارة وتنفيذ إجراءات)</h1>
          <p className="text-slate-300 text-sm max-w-2xl">
            يتم حالياً تجهيز شبكة محامي الشركات ونظام التسعير حسب المحافظة ونوع الإجراء والنشاط. في مرحلة الإطلاق الحالية، تظل قاعدة المعرفة القانونية وأداة كتابة الجمعيات مجانية بالكامل، بينما تظهر الخدمات البشرية أدناه للمعاينة بحالة «قريباً».
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-7 shadow-sm flex flex-col justify-between space-y-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-xl bg-amber-50 flex items-center justify-center">
                  <CalendarClock className="w-6 h-6 text-amber-700" />
                </div>
                <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-bold">
                  قريباً
                </span>
              </div>
              <h2 className="text-xl font-extrabold text-slate-900">حجز استشارة قانونية متخصصة</h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                احجز جلسة استشارية مع محامي شركات معتمد لمراجعة هيكلة الشركاء، تقييم الحصص العينية (قرار 457/2026)، أو اشتراطات الأنشطة المقيدة قبل التقديم للهيئة.
              </p>
            </div>
            <button
              type="button"
              disabled
              className="w-full py-3 rounded-xl bg-slate-200 text-slate-500 font-bold text-sm cursor-not-allowed flex items-center justify-center gap-2"
            >
              <Lock className="w-4 h-4" />
              <span>الحجز غير متاح حالياً — قريباً</span>
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-7 shadow-sm flex flex-col justify-between space-y-6">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="w-12 h-12 rounded-xl bg-slate-100 flex items-center justify-center">
                  <Briefcase className="w-6 h-6 text-slate-800" />
                </div>
                <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-bold">
                  قريباً
                </span>
              </div>
              <h2 className="text-xl font-extrabold text-slate-900">طلب محامٍ لتنفيذ الإجراءات بالهيئة</h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                إسناد إنهاء إجراءات التأسيس أو اعتماد الجمعية والشهر العقاري والسجل التجاري لمكتب محاماة معتمد حسب محافظتك ونوع النشاط مع تتبع مراحل الطلب خطوة بخطوة.
              </p>
            </div>
            <button
              type="button"
              disabled
              className="w-full py-3 rounded-xl bg-slate-200 text-slate-500 font-bold text-sm cursor-not-allowed flex items-center justify-center gap-2"
            >
              <Lock className="w-4 h-4" />
              <span>التقديم غير متاح حالياً — قريباً</span>
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
