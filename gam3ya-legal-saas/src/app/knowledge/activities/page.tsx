"use client";

import { useMemo, useState } from "react";
import { PublicKnowledgeNav } from "@/components/PublicKnowledgeNav";
import { EntityDetailModal } from "@/components/EntityDetailModal";
import {
  GAFI_ACTIVITIES_CATALOG,
  LEGAL_ENTITIES,
  type LegalEntity,
} from "@/lib/legal/knowledge-base";
import { Building, CheckCircle2, Factory, Search, ShieldAlert } from "lucide-react";

type ApprovalFilter = "all" | "requires_approval" | "no_approval";

export default function ActivitiesKnowledgePage() {
  const [query, setQuery] = useState("");
  const [sector, setSector] = useState("الكل");
  const [subSector, setSubSector] = useState("الكل");
  const [approvalFilter, setApprovalFilter] = useState<ApprovalFilter>("all");
  const [selectedEntity, setSelectedEntity] = useState<LegalEntity | null>(null);

  const sectors = useMemo(
    () => ["الكل", ...Array.from(new Set(GAFI_ACTIVITIES_CATALOG.map((a) => a.sector)))],
    [],
  );

  const subSectors = useMemo(() => {
    if (sector === "الكل") return [];
    return [
      "الكل",
      ...Array.from(
        new Set(GAFI_ACTIVITIES_CATALOG.filter((a) => a.sector === sector).map((a) => a.subSector)),
      ),
    ];
  }, [sector]);

  const filteredActivities = useMemo(() => {
    const q = query.trim();
    return GAFI_ACTIVITIES_CATALOG.filter((a) => {
      const matchSector = sector === "الكل" || a.sector === sector;
      const matchSubSector = subSector === "الكل" || a.subSector === subSector;
      const matchApproval =
        approvalFilter === "all" ||
        (approvalFilter === "requires_approval" ? a.requiresApproval : !a.requiresApproval);
      const matchQuery =
        !q ||
        a.name.includes(q) ||
        a.description.includes(q) ||
        a.subSector.includes(q) ||
        a.sector.includes(q) ||
        a.notes.includes(q);
      return matchSector && matchSubSector && matchApproval && matchQuery;
    });
  }, [query, sector, subSector, approvalFilter]);

  const openEntityById = (entityId: string) => {
    const found = LEGAL_ENTITIES.find((e) => e.id === entityId);
    if (found) setSelectedEntity(found);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <PublicKnowledgeNav />

      <main className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6">
        {/* Unified Royal Blue Hero */}
        <section className="rounded-3xl bg-gradient-to-l from-slate-900 via-blue-950 to-indigo-950 p-6 text-white shadow-xl sm:p-8 space-y-3">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-400/20 bg-blue-500/20 px-3 py-1 text-xs font-bold text-blue-200">
            <Factory className="h-3.5 w-3.5" />
            الأنشطة التأسيسية (إصدار أكتوبر 2025) — {GAFI_ACTIVITIES_CATALOG.length} نشاطاً و
            {LEGAL_ENTITIES.length} جهة وغرفة مترابطة
          </span>
          <h1 className="text-2xl font-extrabold sm:text-3xl">
            دليل الأنشطة والغرف والجهات المختصة
          </h1>
          <p className="max-w-3xl text-sm leading-relaxed text-slate-300">
            ابحث بالاسم أو تصفح القطاعات الستة والقطاعات الفرعية وفق قائمة الأنشطة التأسيسية
            لهيئة الاستثمار (أكتوبر 2025)، واضغط على أي غرفة أو هيئة لعرض إجراءات القيد ومستنداتها.
          </p>
        </section>

        {/* Search & Filters */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
          <div className="relative">
            <Search className="absolute right-4 top-3.5 h-5 w-5 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث باسم النشاط أو الغرفة أو المادة (مثال: برمجيات، أدوية، ألبان، تطوير عقاري)..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50 py-3 pl-4 pr-12 text-sm focus:bg-white"
            />
          </div>

          <div className="space-y-2.5">
            <div className="flex flex-wrap gap-2">
              {sectors.map((sec) => {
                const active = sector === sec;
                return (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => {
                      setSector(sec);
                      setSubSector("الكل");
                    }}
                    className={`rounded-xl border px-3.5 py-2 text-xs font-bold transition-all ${
                      active
                        ? "border-blue-700 bg-blue-700 text-white shadow-sm"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-300 hover:bg-blue-50/40"
                    }`}
                  >
                    {sec}
                  </button>
                );
              })}
            </div>

            {subSectors.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5">
                <span className="text-[11px] font-bold text-slate-500">القطاع الفرعي:</span>
                {subSectors.map((sub) => (
                  <button
                    key={sub}
                    type="button"
                    onClick={() => setSubSector(sub)}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-all ${
                      subSector === sub
                        ? "border-blue-200 bg-blue-50 text-blue-700"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {sub}
                  </button>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: "all", label: "الكل" },
                    { id: "requires_approval", label: "يستلزم موافقة / ترخيص" },
                    { id: "no_approval", label: "بدون موافقة مسبقة" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setApprovalFilter(item.id)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors ${
                      approvalFilter === item.id
                        ? "bg-blue-100 text-blue-800"
                        : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <span className="text-xs font-bold tabular-nums text-slate-500">
                النتائج المعروضة: {filteredActivities.length} من {GAFI_ACTIVITIES_CATALOG.length}
              </span>
            </div>
          </div>
        </section>

        {/* Activities Grid */}
        {filteredActivities.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
            <p className="text-sm font-bold text-slate-700">لا توجد أنشطة مطابقة لبحثك الحالي.</p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setSector("الكل");
                setSubSector("الكل");
                setApprovalFilter("all");
              }}
              className="mt-3 rounded-xl bg-blue-700 px-4 py-2 text-xs font-bold text-white hover:bg-blue-800"
            >
              إعادة ضبط الفلاتر
            </button>
          </div>
        ) : (
          <section className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {filteredActivities.map((act) => {
              const entity = LEGAL_ENTITIES.find((e) => e.id === act.entityId);
              return (
                <article
                  key={act.id}
                  className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-all hover:border-blue-300"
                >
                  <div className="flex-1 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700">
                        {act.sector} — {act.subSector}
                      </span>
                      {act.requiresApproval ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                          <ShieldAlert className="h-3 w-3" />
                          موافقة/ترخيص
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" />
                          بدون موافقة مسبقة
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-extrabold leading-snug text-slate-900">
                      {act.name}
                    </h3>
                    <p className="text-xs leading-relaxed text-slate-600">{act.description}</p>
                    <p className="rounded-lg bg-slate-50 p-2.5 text-xs leading-5 text-slate-600">
                      {act.notes}
                    </p>
                  </div>

                  {entity && (
                    <button
                      type="button"
                      onClick={() => openEntityById(entity.id)}
                      className="mt-4 flex w-full items-center justify-between gap-2 rounded-xl border border-blue-100 bg-blue-50/70 px-3.5 py-2.5 text-right text-xs font-bold text-blue-800 transition-colors hover:bg-blue-100"
                    >
                      <span className="flex items-center gap-1.5 min-w-0">
                        <Building className="h-4 w-4 shrink-0" />
                        <span className="truncate">{entity.name}</span>
                      </span>
                      <span className="shrink-0">التفاصيل ←</span>
                    </button>
                  )}
                </article>
              );
            })}
          </section>
        )}

        {/* Linked Entities Index */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">
              دليل الكيانات والغرف المترابطة ({LEGAL_ENTITIES.length} جهة وغرفة)
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              اضغط على أي جهة تنظيمية أو نقابة أو غرفة صناعية لعرض خطوات القيد والمستندات المطلوبة
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {LEGAL_ENTITIES.map((ent) => (
              <button
                key={ent.id}
                type="button"
                onClick={() => setSelectedEntity(ent)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-800 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-800"
              >
                {ent.name}
              </button>
            ))}
          </div>
        </section>
      </main>

      <EntityDetailModal entity={selectedEntity} onClose={() => setSelectedEntity(null)} />
    </div>
  );
}
