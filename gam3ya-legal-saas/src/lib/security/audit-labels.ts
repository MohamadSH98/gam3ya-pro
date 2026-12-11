const ACTION_LABELS_AR: Record<string, string> = {
  OCR_EXTRACTED: "قراءة مستند بالذكاء الاصطناعي (OCR)",
  COMPANY_CREATED: "إضافة شركة جديدة",
  COMPANY_UPDATED: "تحديث بيانات شركة",
  COMPANY_DELETED: "حذف شركة",
  ASSEMBLY_GENERATED: "توليد حزمة مستندات جمعية",
  ASSEMBLY_SYNCED: "تحديث سجل الشركة بعد اعتماد الجمعية",
  INCORPORATION_SAVED: "حفظ مسودة تأسيس",
  INCORPORATION_GENERATED: "توليد حزمة تأسيس",
  INCORPORATION_CONVERTED: "نقل التأسيس إلى الشركات المسجلة",
  DOCUMENT_DOWNLOADED: "تحميل حزمة مستندات",
  SHARE_LINK_CREATED: "إنشاء رابط مشاركة مؤقت",
  FIRM_SETTINGS_UPDATED: "تحديث ثوابت المكتب والتفويضات",
  LOGIN_SUCCESS: "تسجيل دخول ناجح",
  PAYMENT_SUBMITTED: "تسجيل طلب اشتراك",
  PAYMENT_APPROVED: "اعتماد طلب اشتراك",
};

const ENTITY_LABELS_AR: Record<string, string> = {
  company: "شركة",
  companies: "الشركات",
  assembly: "جمعية",
  assemblies: "الجمعيات",
  incorporation: "ملف تأسيس",
  incorporations: "التأسيس",
  document: "مستند",
  documents: "المستندات",
  firm: "المكتب",
  firms: "المكتب",
  payment: "اشتراك",
};

export function formatAuditActionAr(action: string): string {
  return ACTION_LABELS_AR[action] || action.replace(/_/g, " ");
}

export function formatAuditEntityAr(entityType?: string | null): string {
  if (!entityType) return "—";
  return ENTITY_LABELS_AR[entityType.toLowerCase()] || entityType;
}
