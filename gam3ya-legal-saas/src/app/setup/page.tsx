import Link from "next/link";
import { redirect } from "next/navigation";
import { Scale } from "lucide-react";
import { createClient, getAuthenticatedContext } from "@/lib/supabase/server";
import { SetupWorkspaceForm } from "./SetupWorkspaceForm";
import { logoutAction } from "../(auth)/actions";

export default async function SetupPage() {
  const auth = await getAuthenticatedContext();
  if (auth) {
    redirect("/dashboard");
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    redirect("/login");
  }

  return (
    <main className="min-h-screen flex flex-col justify-center bg-slate-950 p-4 relative overflow-hidden">
      <div className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-blue-600/20 blur-3xl rounded-full" />

      <div className="relative w-full max-w-lg mx-auto">
        <div className="text-center mb-6">
          <Link href="/" className="inline-flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-500/25">
              <Scale className="w-6 h-6 text-white" />
            </div>
            <div className="text-right">
              <h1 className="text-2xl font-extrabold text-white leading-none">جمعياتي</h1>
              <span className="text-xs text-slate-400">منصة محاماة الشركات</span>
            </div>
          </Link>
        </div>

        <section className="w-full rounded-2xl bg-white p-8 shadow-2xl border border-slate-100">
          <h2 className="text-xl font-extrabold text-slate-900">الحساب يحتاج إلى إعداد</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            أكمل البيانات التالية لإنشاء مساحة المكتب وربطها بحسابك.
          </p>
          <div className="mt-6">
            <SetupWorkspaceForm />
          </div>
          <form action={logoutAction} className="mt-4">
            <button
              type="submit"
              className="w-full rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
            >
              تسجيل الخروج والعودة لتسجيل الدخول
            </button>
          </form>
        </section>
      </div>
    </main>
  );
}
