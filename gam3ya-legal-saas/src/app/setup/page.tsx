import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient, getAuthenticatedContext } from "@/lib/supabase/server";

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
      <section className="w-full max-w-lg rounded-2xl bg-white p-8 text-center shadow-2xl">
        <h1 className="text-xl font-extrabold text-slate-900">الحساب يحتاج إلى إعداد</h1>
        <p className="mt-4 leading-7 text-slate-600">
          تم تسجيل الدخول بنجاح، لكن لم يتم العثور على ملف مستخدم نشط ومكتب قانوني مرتبط بهذا الحساب.
          لم نتمكن من تجهيز مساحة المكتب تلقائياً. يرجى التواصل مع الدعم لإكمال الإعداد.
        </p>
        <Link
          href="/login"
          className="mt-6 inline-block rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-slate-800"
        >
          العودة إلى تسجيل الدخول
        </Link>
      </section>
    </main>
  );
}
