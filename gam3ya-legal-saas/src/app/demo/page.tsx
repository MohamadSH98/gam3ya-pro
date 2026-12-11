import { redirect } from "next/navigation";
import { getAuthenticatedContext } from "@/lib/supabase/server";
import { DemoWorkbench } from "./DemoWorkbench";

export default async function DemoWorkbenchPage() {
  const auth = await getAuthenticatedContext();
  if (!auth) redirect("/login");
  if (!auth.isAdmin) redirect("/dashboard");

  return <DemoWorkbench />;
}
