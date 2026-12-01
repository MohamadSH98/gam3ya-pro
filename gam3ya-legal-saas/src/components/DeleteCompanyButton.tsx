"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { deleteCompanyAction } from "@/app/(dashboard)/companies/actions";

export function DeleteCompanyButton({
  companyId,
  companyName,
}: {
  companyId: string;
  companyName: string;
}) {
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleDelete() {
    if (!window.confirm(`هل أنت متأكد من حذف شركة ${companyName}؟ سيتم حذف كافة بياناتها المرتبطة.`)) {
      return;
    }

    setDeleting(true);
    setError(null);
    const result = await deleteCompanyAction(companyId);
    setDeleting(false);

    if (result.error) {
      setError(result.error);
      return;
    }

    router.refresh();
  }

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button
        type="button"
        onClick={handleDelete}
        disabled={deleting}
        className="inline-flex items-center gap-1 text-xs font-bold text-rose-600 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-60"
      >
        <Trash2 className="h-3.5 w-3.5" />
        <span>{deleting ? "جاري الحذف..." : "حذف"}</span>
      </button>
      {error && (
        <span role="alert" className="max-w-56 whitespace-normal text-xs font-medium text-rose-700">
          {error}
        </span>
      )}
    </span>
  );
}
