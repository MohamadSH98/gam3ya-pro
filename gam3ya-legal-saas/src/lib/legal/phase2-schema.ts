export const PHASE2_MIGRATION_MESSAGE =
  "ميزة مزامنة الاعتماد وسجل التأشيرات غير مفعلة بعد. يرجى تطبيق ترحيل Phase 2A من مجلد supabase.";

export function isPhase2MigrationMissing(error: {
  code?: string;
  message?: string;
  details?: string;
} | null | undefined): boolean {
  if (!error) return false;
  const code = error.code || "";
  const message = `${error.message || ""} ${error.details || ""}`.toLowerCase();
  if (["42703", "42P01", "PGRST202", "PGRST204", "PGRST205"].includes(code)) return true;
  return (
    (message.includes("synced_to_company_at") || message.includes("company_annotations") ||
      message.includes("approve_and_sync_assembly")) &&
    (message.includes("does not exist") || message.includes("not found") ||
      message.includes("schema cache") || message.includes("could not find"))
  );
}
