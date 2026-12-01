import { redirect } from "next/navigation";
import { createClient, getAuthenticatedContext } from "@/lib/supabase/server";
import { Sidebar } from "@/components/Sidebar";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const auth = await getAuthenticatedContext();
  if (!auth) {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    redirect(user ? "/setup" : "/login");
  }

  const { data: firm } = await auth.supabase
    .from("firms")
    .select("name")
    .eq("id", auth.profile.firm_id)
    .single();

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50">
      <Sidebar
        firmName={firm?.name || "مكتب المحاماة"}
        userName={auth.profile.full_name}
        role={auth.profile.role}
        isAdmin={auth.isAdmin}
      />
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full">
        {children}
      </main>
    </div>
  );
}