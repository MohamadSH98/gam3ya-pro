import Link from "next/link";
import { Plus } from "lucide-react";
import { IncorporationList, type IncorporationListRecord } from "@/components/IncorporationList";
import { INCORPORATION_MIGRATION_MESSAGE, isIncorporationsMigrationMissing } from "@/lib/legal/incorporation-schema-status";
import { getAuthenticatedContext } from "@/lib/supabase/server";

export default async function IncorporationsPage() {
  const auth = await getAuthenticatedContext();
  if (!auth) return null;
  const { data, error } = await auth.supabase.from("incorporations")
    .select("id, entity_type, law_type, proposed_name_ar, trade_name_ar, status, converted_company_id, payload, zip_storage_path, created_at")
    .order("created_at", { ascending: false });
  const migrationMissing = isIncorporationsMigrationMissing(error);

  return (
    <div className="space-y-5">
      {migrationMissing && <div role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm font-bold leading-6 text-amber-900">{INCORPORATION_MIGRATION_MESSAGE}</div>}
      {error && !migrationMissing && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm font-bold text-rose-800">تعذر تحميل ملفات التأسيس. يرجى المحاولة مرة أخرى أو مراجعة مسؤول النظام.</div>}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-xl font-extrabold text-slate-900">ملفات التأسيس</h1><p className="mt-1 text-xs text-slate-500">مسودات التأسيس المحفوظة وحزم الملفات المرتبطة بكل كيان.</p></div>
        <Link href="/incorporations/new" className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-blue-700 to-indigo-700 hover:from-blue-600 hover:to-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm"><Plus className="h-4 w-4" />تأسيس جديد</Link>
      </header>
      {!migrationMissing && !error && <IncorporationList records={(data || []) as IncorporationListRecord[]} />}
    </div>
  );
}
