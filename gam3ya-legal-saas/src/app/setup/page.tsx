import { redirect } from "next/navigation";
import { createClient, getAuthenticatedContext } from "@/lib/supabase/server";
import { SetupWorkspaceForm } from "./SetupWorkspaceForm";
import { logoutAction } from "../(auth)/actions";

export default async function SetupPage() {
  const auth = await getAuthenticatedContext();
  if (auth) {
    redirect("/");
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    redirect("/login");
  }

  return (
    <main className="min-h-screen flex items-center justify-center bg-slate-950 p-4">
      <section className="w-full max-w-lg rounded-2xl bg-white p-8 shadow-2xl">
        <h1 className="text-xl font-extrabold text-slate-900">الحساب يحتاج إلى إعداد</h1>
        <p className="mt-3 leading-7 text-slate-600">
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
    </main>
  );
}
