import { getAuthenticatedContext } from "@/lib/supabase/server";
import { AssemblyWizard } from "@/components/AssemblyWizard";
import type { CompanyRecord, FirmFixedData, PartnerRecord } from "@/types/legal";

export default async function NewAssemblyPage({
  searchParams,
}: {
  searchParams: Promise<{ companyId?: string }>;
}) {
  const auth = await getAuthenticatedContext();
  if (!auth) return null;

  const sp = await searchParams;
  const [companiesRes, firmRes] = await Promise.all([
    auth.supabase.from("companies").select("*, partners(*)").order("created_at", { ascending: false }),
    auth.supabase.from("firms").select("fixed_data, address").eq("id", auth.profile.firm_id).single(),
  ]);

  const companies = (companiesRes.data || []) as unknown as Array<
    CompanyRecord & { partners: PartnerRecord[] }
  >;
  const firmFixedData = (firmRes.data?.fixed_data || {}) as FirmFixedData;
  const firmAddress = firmRes.data?.address || "";

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900">
          كتابة الجمعيات العامة (عادية وغير عادية)
        </h1>
        <p className="text-xs text-slate-500">
          فحص تلقائي لحظي لكل القواعد القانونية وتوليد مستندات Word جاهزة للاعتماد
        </p>
      </div>
      <AssemblyWizard
        companies={companies}
        firmFixedData={firmFixedData}
        firmAddress={firmAddress}
        initialCompanyId={sp.companyId}
      />
    </div>
  );
}
