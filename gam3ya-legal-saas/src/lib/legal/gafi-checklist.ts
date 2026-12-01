import type { AssemblyAmendments } from "@/types/legal";

export interface GafiChecklistItem {
  id: string;
  label: string;
}

type GafiChecklistAmendments = Pick<
  AssemblyAmendments,
  "modify_address" | "modify_name" | "modify_purpose" | "modify_shares" | "modify_management"
> & {
  capital_increase?: AssemblyAmendments["capital_increase"] | boolean;
};

export function getGafiChecklistItems(amendments: GafiChecklistAmendments): GafiChecklistItem[] {
  const items: GafiChecklistItem[] = [
    { id: "recent_commercial_register", label: "أصل السجل التجاري الحديث (ساري خلال 3 أشهر)." },
    { id: "attendee_ids", label: "بطاقات الحاضرين." },
    { id: "lawyer_authorization", label: "توكيل أو تفويض المحامي." },
  ];

  if (amendments.modify_address) {
    items.push({
      id: "headquarters_proof",
      label: "عقد الإيجار أو التمليك مثبت التاريخ + إيصال مرافق حديث.",
    });
  }
  if (amendments.capital_increase) {
    items.push({
      id: "capital_increase_documents",
      label: "شهادة بنكية بقيمة الزيادة (أو شهادة مراقب حسابات بالأرصدة الدائنة) + آخر ميزانية معتمدة.",
    });
  }
  if (amendments.modify_name) {
    items.push({
      id: "name_non_confusion_certificate",
      label: "شهادة عدم التباس سارية من السجل التجاري.",
    });
  }
  if (amendments.modify_purpose) {
    items.push({
      id: "purpose_prior_approvals",
      label: "مراجعة الموافقات المسبقة المطلوبة للأنشطة الخاصة.",
    });
  }
  if (amendments.modify_shares || amendments.modify_management) {
    items.push({
      id: "transfer_manager_documents",
      label: "عقد التنازل وبطاقات الأطراف + إقرار قبول التعيين وعدم وجود مانع قانوني للمدير الجديد.",
    });
  }

  return items;
}
