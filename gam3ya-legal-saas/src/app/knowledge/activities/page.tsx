"use client";

import { useState, useMemo } from "react";
import { PublicKnowledgeNav } from "@/components/PublicKnowledgeNav";
import {
  GAFI_ACTIVITIES_CATALOG,
  LEGAL_ENTITIES,
  type LegalEntity,
} from "@/lib/legal/knowledge-base";
import { Search, Building, ShieldAlert, CheckCircle2, X, Factory } from "lucide-react";

export default function ActivitiesKnowledgePage() {
  const [query, setQuery] = useState("");
  const [sector, setSector] = useState("الكل");
  const [selectedEntity, setSelectedEntity] = useState<LegalEntity | null>(null);

  const sectors = useMemo(
    () => ["الكل", ...Array.from(new Set(GAFI_ACTIVITIES_CATALOG.map((a) => a.sector)))],
    []
  );

  const filteredActivities = useMemo(() => {
    const q = query.trim();
    return GAFI_ACTIVITIES_CATALOG.filter((a) => {
      const matchSector = sector === "الكل" || a.sector === sector;
      const matchQuery =
        !q ||
        a.name.includes(q) ||
        a.description.includes(q) ||
        a.subSector.includes(q) ||
        a.notes.includes(q);
      return matchSector && matchQuery;
    });
  }, [query, sector]);

  const openEntityById = (entityId: string) => {
    const found = LEGAL_ENTITIES.find((e) => e.id === entityId);
    if (found) setSelectedEntity(found);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <PublicKnowledgeNav />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        <div className="bg-gradient-to-l from-slate-950 to-slate-900 text-white rounded-3xl p-8 shadow-xl border border-slate-800 space-y-3">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 text-xs font-bold">
            <Factory className="w-3.5 h-3.5" />
            الأنشطة التأسيسية (إصدار أكتوبر 2025) والغرف الصناعية والتجارية (19 غرفة)
          </span>
          <h1 className="text-3xl font-extrabold">دليل الأنشطة والغرف والجهات المختصة</h1>
          <p className="text-slate-300 text-sm max-w-3xl">
            ابحث في الأنشطة التأسيسية وفقاً لنظام الهيئة العامة للاستثمار والمناطق الحرة عبر القطاعات الستة، واضغط على أي غرفة أو هيئة لعرض خطوات القيد والمستندات المطلوبة.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="relative">
            <Search className="w-5 h-5 text-slate-400 absolute right-4 top-3.5" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث باسم النشاط أو الغرفة (مثال: برمجيات، أدوية، مواد غذائية، تطوير عقاري)..."
              className="w-full pr-12 pl-4 py-3 border border-slate-300 rounded-xl text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {sectors.map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => setSector(sec)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all border ${
                  sector === sec
                    ? "bg-slate-900 text-white border-slate-900"
                    : "bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-400"
                }`}
              >
                {sec}
              </button>
            ))}
          </div>
        </div>

        <section className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredActivities.map((act) => {
            const entity = LEGAL_ENTITIES.find((e) => e.id === act.entityId);
            return (
              <div
                key={act.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between space-y-4 hover:border-amber-400 transition-all"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-800 text-[11px] font-bold">
                      {act.sector} — {act.subSector}
                    </span>
                    {act.requiresApproval ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full">
                        <ShieldAlert className="w-3 h-3" />
                        موافقة/ترخيص
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                        <CheckCircle2 className="w-3 h-3" />
                        بدون موافقة مسبقة
                      </span>
                    )}
                  </div>
                  <h3 className="font-bold text-slate-900 text-base leading-snug">{act.name}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{act.description}</p>
                  <p className="text-xs text-slate-500 bg-slate-50 rounded-lg p-2.5">{act.notes}</p>
                </div>

                {entity && (
                  <button
                    type="button"
                    onClick={() => openEntityById(entity.id)}
                    className="w-full text-right px-3.5 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-bold flex items-center justify-between transition-all border border-amber-200"
                  >
                    <span className="flex items-center gap-1.5">
                      <Building className="w-4 h-4 shrink-0" />
                      {entity.name}
                    </span>
                    <span>تفاصيل الكيان ←</span>
                  </button>
                )}
              </div>
            );
          })}
        </section>

        <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <h2 className="text-lg font-extrabold text-slate-900">
            دليل الكيانات المترابطة (اضغط على أي كيان لعرض إجراءاته ومستنداته)
          </h2>
          <div className="flex flex-wrap gap-2">
            {LEGAL_ENTITIES.map((ent) => (
              <button
                key={ent.id}
                type="button"
                onClick={() => setSelectedEntity(ent)}
                className="px-3.5 py-2 rounded-xl bg-slate-50 hover:bg-amber-50 border border-slate-200 hover:border-amber-400 text-xs font-bold text-slate-800 transition-all"
              >
                {ent.name}
              </button>
            ))}
          </div>
        </section>
      </main>

      {selectedEntity && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <span className="text-xs font-bold text-amber-800 bg-amber-50 px-2.5 py-1 rounded-full">
                  {selectedEntity.category} — {selectedEntity.parentOrg}
                </span>
                <h3 className="text-xl font-extrabold text-slate-900 mt-2">{selectedEntity.name}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEntity(null)}
                className="p-2 rounded-xl hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-slate-700 leading-relaxed">{selectedEntity.role}</p>

            <div>
              <h4 className="font-bold text-sm text-slate-900 mb-2">إجراءات التسجيل / الاعتماد:</h4>
              <ol className="space-y-1.5 text-sm text-slate-700 list-decimal list-inside">
                {selectedEntity.registrationSteps.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            </div>

            <div>
              <h4 className="font-bold text-sm text-slate-900 mb-2">المستندات المطلوبة:</h4>
              <ul className="space-y-1.5 text-sm text-slate-700">
                {selectedEntity.requiredDocs.map((doc, i) => (
                  <li key={i} className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{doc}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-900">
              {selectedEntity.notes}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
