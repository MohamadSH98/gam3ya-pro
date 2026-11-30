import { CompanyForm } from "@/components/CompanyForm";

export default function NewCompanyPage() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900">إضافة شركة جديدة</h1>
        <p className="text-xs text-slate-500">يمكنك رفع السجل التجاري أو عقد التأسيس لاستخراج البيانات تلقائياً عبر Local AI أو إدخالها يدوياً</p>
      </div>
      <CompanyForm />
    </div>
  );
}
