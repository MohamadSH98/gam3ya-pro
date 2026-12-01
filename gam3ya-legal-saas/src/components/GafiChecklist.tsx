"use client";

import { useState } from "react";
import type { GafiChecklistItem } from "@/lib/legal/gafi-checklist";

export function GafiChecklist({ items }: { items: GafiChecklistItem[] }) {
  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});

  return (
    <section className="rounded-2xl border border-sky-200 bg-sky-50 p-4" aria-labelledby="gafi-checklist-title">
      <h3 id="gafi-checklist-title" className="text-sm font-extrabold text-sky-950">
        قائمة مستندات الشباك المطلوبة
      </h3>
      <p className="mt-1 text-xs text-sky-800">حدد المستندات التي تم تجهيزها؛ تتغير القائمة حسب التعديلات المختارة.</p>
      <ul className="mt-3 space-y-2">
        {items.map((item) => (
          <li key={item.id}>
            <label className="flex items-start gap-2 rounded-lg bg-white/80 px-3 py-2 text-xs leading-relaxed text-slate-800">
              <input
                type="checkbox"
                checked={checkedItems[item.id] ?? false}
                onChange={(event) => setCheckedItems((current) => ({ ...current, [item.id]: event.target.checked }))}
                className="mt-0.5"
              />
              <span>{item.label}</span>
            </label>
          </li>
        ))}
      </ul>
    </section>
  );
}
