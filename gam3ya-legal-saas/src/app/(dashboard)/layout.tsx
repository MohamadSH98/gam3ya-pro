import { redirect } from "next/navigation";
import { createClient, getAuthenticatedContext } from "@/lib/supabase/server";
import { PublicKnowledgeNav } from "@/components/PublicKnowledgeNav";
import { WorkspaceSubNav } from "@/components/WorkspaceSubNav";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const auth = await getAuthenticatedContext();
  if (!auth) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    redirect(user ? "/setup" : "/login");
  }

  const { data: firm } = await auth.supabase
    .from("firms")
    .select("name")
    .eq("id", auth.profile.firm_id)
    .single();

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <PublicKnowledgeNav
        initialUser={{
          firmName: firm?.name || "مكتب المحاماة",
          userName: auth.profile.full_name,
          role: auth.profile.role,
          isAdmin: auth.isAdmin,
        }}
      />
      <WorkspaceSubNav isAdmin={auth.isAdmin} />
      <main className="flex-1 min-w-0 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {children}
      </main>
    </div>
  );
}
