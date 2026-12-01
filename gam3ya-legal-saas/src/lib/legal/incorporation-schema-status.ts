export const INCORPORATION_MIGRATION_MESSAGE =
  "ميزة التأسيس غير مفعلة بعد. يرجى تطبيق الملف supabase/phase3_incorporations.sql على قاعدة البيانات ثم إعادة تحميل الصفحة.";

export function isIncorporationsMigrationMissing(error: {
  code?: string;
  message?: string;
  details?: string;
} | null | undefined): boolean {
  if (!error) return false;
  const code = error.code || "";
  const message = `${error.message || ""} ${error.details || ""}`.toLowerCase();
  return ["42P01", "42703", "PGRST204", "PGRST205"].includes(code) ||
    (message.includes("incorporations") &&
      (message.includes("does not exist") || message.includes("schema cache") ||
        message.includes("could not find") || message.includes("missing")));
}
