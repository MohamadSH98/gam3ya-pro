import type { AssemblyAmendments, AssemblyType } from "@/types/legal";

export interface GafiChecklistItem {
  id: string;
  label: string;
}

type GafiChecklistAmendments = Pick<
  AssemblyAmendments,
  "modify_address" | "modify_name" | "modify_purpose" | "modify_shares" | "modify_management" | "has_in_kind_shares"
> & {
  capital_increase?: AssemblyAmendments["capital_increase"] | boolean;
  assembly_type?: AssemblyType;
};

export function getGafiChecklistItems(amendments: GafiChecklistAmendments): GafiChecklistItem[] {
  if (amendments.assembly_type === "ordinary") {
    return [
      { id: "recent_commercial_register", label: "أصل السجل التجاري الحديث (ساري خلال 3 أشهر)." },
      { id: "ordinary_notice_21", label: "ما يفيد إرسال الدعوات قبل الاجتماع بـ 21 يوماً (عدا يوم الإرسال والاجتماع) أو حضور 100%." },
      { id: "financial_statements", label: "القوائم المالية وتقرير الإدارة وتقرير مراقب الحسابات مختومين بختم الشركة والمراقب." },
      { id: "decree_270_2023", label: "محضر الجمعية مذيّلاً بالإقرار الوارد بقرار الرئيس التنفيذي للهيئة رقم 270 لسنة 2023." },
      { id: "attendee_ids", label: "كشف الحضور وبطاقات الحاضرين وتفويض المحامي." },
    ];
  }

  const items: GafiChecklistItem[] = [
    { id: "recent_commercial_register", label: "أصل السجل التجاري الحديث (ساري خلال 3 أشهر)." },
    { id: "attendee_ids", label: "بطاقات الحاضرين." },
    { id: "lawyer_authorization", label: "توكيل أو تفويض المحامي + فلاشة USB بعقد التعديل Word (عند التوثيق بالشهر العقاري)." },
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
      label: "شهادة بنكية بقيمة الزيادة (أو شهادة مراقب حسابات بالأرصدة الدائنة) + آخر ميزانية معتمدة + انتظار موافقة الرقابة المالية (FRA).",
    });
  }
  if (amendments.has_in_kind_shares) {
    items.push({
      id: "in_kind_shares_457",
      label: "تقرير تقييم خبير مقيد بسجل الهيئة 567/2026 + إجراءات التحقق بالملحق 6 لقرار 457/2026 + إقرار عدم ترتيب حقوق عينية.",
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
      label: "مراجعة الموافقات المسبقة المطلوبة للأنشطة الخاصة وشهادات الغرف الصناعية إن انطبقت.",
    });
  }
  if (amendments.modify_shares) {
    items.push({
      id: "mandatory_share_ledger",
      label: "دفتر الحصص بالشركة (إجباري اعتباراً من 8 ديسمبر 2026) + عقود بيع وتنازل الحصص موقعة على كل صفحة.",
    });
  }
  if (amendments.modify_management) {
    items.push({
      id: "transfer_manager_documents",
      label: "بطاقات المديرين الجدد + إقرار قبول التعيين وفق بدائل قرار الهيئة 664 لسنة 2026.",
    });
  }

  return items;
}
