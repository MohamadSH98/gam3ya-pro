import { headers } from "next/headers";
import type { SupabaseClient } from "@supabase/supabase-js";

export type AuditAction =
  | "FIRM_REGISTERED"
  | "FIRM_SETTINGS_UPDATED"
  | "COMPANY_CREATED"
  | "COMPANY_UPDATED"
  | "COMPANY_DELETED"
  | "ASSEMBLY_CREATED"
  | "ASSEMBLY_APPROVED_AND_SYNCED"
  | "GENERATE_DOCS"
  | "DOWNLOAD_DOC"
  | "SHARE_LINK_CREATED"
  | "OCR_EXTRACTED";

export async function recordAuditLog(params: {
  supabase: SupabaseClient;
  firmId: string;
  userId?: string | null;
  action: AuditAction;
  entityType?: string;
  entityId?: string | null;
  details?: Record<string, unknown>;
}): Promise<void> {
  let ipAddress = "unknown";
  let userAgent = "unknown";

  try {
    const hdrs = await headers();
    ipAddress = hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() || hdrs.get("x-real-ip") || "unknown";
    userAgent = hdrs.get("user-agent") || "unknown";
  } catch {
    // Non-request context
  }

  await params.supabase.from("audit_logs").insert({
    firm_id: params.firmId,
    user_id: params.userId ?? null,
    action: params.action,
    entity_type: params.entityType ?? null,
    entity_id: params.entityId ?? null,
    ip_address: ipAddress,
    user_agent: userAgent.slice(0, 300),
    details: params.details ?? {},
  });
}
