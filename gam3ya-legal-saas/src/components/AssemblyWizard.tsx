"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeftRight,
  BadgeCheck,
  Building2,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  Download,
  FileArchive,
  LoaderCircle,
  Plus,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
  Upload,
  Users,
} from "lucide-react";
import { validateAssemblyCompliance } from "@/lib/legal/validator";
import { computeShareTransfers } from "@/lib/legal/transfers";
import { getGafiChecklistItems } from "@/lib/legal/gafi-checklist";
import {
  COMMERCIAL_REGISTER_WARNING,
  isCommercialRegisterOver90Days,
} from "@/lib/legal/commercial-register";
import { getRequiredInvitationNoticeDays } from "@/lib/legal/quorum-validator";
import { tafqeetEGP, tafqeetShares } from "@/lib/legal/tafqeet";
import { parseEgyptianNationalId } from "@/lib/legal/arabic-grammar";
import {
  getGafiSupplementalFiles,
} from "@/lib/legal/gafi-submission-pack";
import {
  buildCapTableRows,
  calculateCapitalIncreaseCapTable,
  calculateShareTransferCapTable,
  type CapTableRow,
} from "@/lib/legal/cap-table";
import { getLegalFormTerminology } from "@/lib/legal/terminology";
import { GafiChecklist } from "@/components/GafiChecklist";
import {
  ASSEMBLY_PRESETS,
  buildAssemblyResolutionText,
  type AssemblyPresetId,
  type AssemblyPresetValues,
} from "@/lib/legal/assembly-presets";
import { generateAssemblyAction } from "@/app/(dashboard)/assemblies/actions";
import { COMPANY_TYPE_LABELS, type CompanyRecord, type FirmFixedData, type PartnerRecord } from "@/types/legal";
import { formatEGP, isForeignNationality } from "@/lib/utils";
import { LegalHint } from "@/components/ui/LegalHint";

interface CompanyWithPartners extends CompanyRecord {
  partners: Array<PartnerRecord & { is_current?: boolean }>;
}

type ParsedAssemblyIntent = {
  activePresets?: AssemblyPresetId[];
  newAddress?: string;
  newCompanyName?: string;
  newCapital?: string;
  newShareCount?: string;
  capitalIncreaseMode?: "proportional" | "custom";
  addedPurpose?: string;
  managerAction?: AssemblyPresetValues["managementAction"];
  managerName?: string;
  managerNationalId?: string;
  managerNationality?: string;
  managerGender?: AssemblyPresetValues["managerGender"];
  managerIdType?: AssemblyPresetValues["managerIdType"];
  managerSigningAuthority?: AssemblyPresetValues["signingAuthority"];
  shareTransfer?: {
    transferSellerId?: string;
    buyerName?: string;
    buyerId?: string;
    buyerNationality?: string;
    buyerGender?: AssemblyPresetValues["buyerGender"];
    transferredShares?: string;
  };
  meetingDate?: string;
  meetingTime?: string;
};

function getPartnerGender(
  gender: PartnerRecord["gender"],
  idNumber?: string,
  nationality?: string,
  idType?: PartnerRecord["id_type"],
): PartnerRecord["gender"] {
  if (idType === "passport" || (nationality && isForeignNationality(nationality))) return gender;
  return parseEgyptianNationalId(idNumber || "")?.gender || gender;
}

function getTodayDate() {
  const dateParts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Africa/Cairo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const part = (type: string) => dateParts.find((item) => item.type === type)?.value || "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function getDateBefore(date: string, days: number) {
  const value = new Date(`${date}T12:00:00`);
  value.setDate(value.getDate() - days);
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
}

function amountWords(value: number) {
  return Number.isFinite(value) && Math.abs(value) <= Number.MAX_SAFE_INTEGER / 100
    ? tafqeetEGP(value)
    : "قيمة غير صالحة";
}

function shareWords(value: number, unit: "حصة" | "سهم") {
  return Number.isSafeInteger(value) && value >= 0 && value <= 999_999_999_999_999
    ? tafqeetShares(value, unit)
    : "عدد غير صالح";
}

function getRegisteredPartners(company?: CompanyWithPartners) {
  return (company?.partners || []).filter((partner) => partner.is_current !== false);
}

function getDefaultChair(partners: PartnerRecord[]) {
  return partners.find((partner) => partner.is_manager || partner.partner_role_type === "board_chairman") || partners[0];
}

function getDefaultMeetingRoles(partners: PartnerRecord[], firmFixedData: FirmFixedData) {
  const chair = getDefaultChair(partners);
  const others = partners.filter((partner) => partner.id !== chair?.id);
  return {
    secretary: firmFixedData.secretary || others[0]?.full_name || "",
    teller1: firmFixedData.teller1 || others[1]?.full_name || "",
    teller2: firmFixedData.teller2 || others[2]?.full_name || "",
  };
}

function CapTablePreview({ title, rows }: { title: string; rows: CapTableRow[] }) {
  const totalShares = rows.reduce((sum, row) => sum + row.shares, 0);
  const totalCapital = rows.reduce((sum, row) => sum + row.capital, 0);
  return (
    <div className="overflow-x-auto">
      <p className="mb-1 text-xs font-extrabold text-slate-800">{title}</p>
      <table className="w-full min-w-[420px] text-right text-[11px]">
        <thead className="bg-slate-100 text-slate-600">
          <tr><th className="p-2">الاسم</th><th className="p-2">عدد الحصص/الأسهم</th><th className="p-2">القيمة (ج.م)</th><th className="p-2">النسبة</th></tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-t border-slate-100">
              <td className="p-2">{row.name || "—"}</td>
              <td className="p-2">{formatEGP(row.shares)}</td>
              <td className="p-2">{formatEGP(row.capital)}</td>
              <td className="p-2">{row.percentage.toFixed(2)}%</td>
            </tr>
          ))}
          <tr className="border-t border-slate-300 font-extrabold">
            <td className="p-2">الإجمالي</td>
            <td className="p-2">{formatEGP(totalShares)}</td>
            <td className="p-2">{formatEGP(totalCapital)}</td>
            <td className="p-2">{rows.length ? "100.00%" : "0.00%"}</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

function buildManagementPartners(
  partners: PartnerRecord[],
  values: Pick<AssemblyPresetValues, "managementAction" | "managerName" | "managerGender" | "managerNationalId" | "managerNationality" | "managerIdType" | "signingAuthority">,
  companyId: string
): PartnerRecord[] {
  const name = values.managerName.trim();
  const idNumber = values.managerNationalId.trim();
  const parsedId = values.managerIdType === "national_id" && !isForeignNationality(values.managerNationality)
    ? parseEgyptianNationalId(idNumber)
    : null;
  const gender = parsedId?.gender || values.managerGender;
  let index = name ? partners.findIndex((partner) => partner.full_name.trim() === name) : -1;
  if (index < 0 && idNumber) index = partners.findIndex((partner) => partner.id_number === idNumber);
  const authorityType: PartnerRecord["authority_type"] = values.signingAuthority === "joint" ? "joint" : "sole";

  if (values.managementAction === "remove") {
    const remaining = partners.map((partner, partnerIndex) =>
      partnerIndex === index
        ? {
            ...partner,
            is_manager: false,
            partner_role_type: partner.partner_role_type === "board_chairman" ? ("board_member" as const) : ("partner" as const),
          }
        : partner
    );
    return authorityType === "joint"
      ? remaining.map((partner) => partner.is_manager ? { ...partner, authority_type: "joint" } : partner)
      : remaining;
  }

  let next: PartnerRecord[] = partners.map((partner, partnerIndex) => {
    if (partnerIndex !== index) return partner;
    return {
      ...partner,
      full_name: name || partner.full_name,
      gender,
      nationality: values.managerNationality,
      is_foreign: isForeignNationality(values.managerNationality),
      id_type: values.managerIdType,
      id_number: idNumber || partner.id_number,
      is_manager: true,
      has_full_authority: authorityType === "sole",
      authority_type: authorityType,
    };
  });

  if (index < 0 && name) {
    next = [
      ...next,
      {
        id: `preset-manager-${companyId}`,
        partner_type: "natural",
        partner_role_type: "partner",
        full_name: name,
        gender,
        nationality: values.managerNationality,
        is_foreign: isForeignNationality(values.managerNationality),
        id_type: values.managerIdType,
        id_number: idNumber,
        shares: 0,
        percentage: 0,
        is_manager: true,
        has_full_authority: authorityType === "sole",
        authority_type: authorityType,
      },
    ];
  }

  if (authorityType === "joint") {
    next = next.map((partner) => partner.is_manager ? { ...partner, authority_type: "joint" } : partner);
  }
  return next;
}

function buildTransferPartners(
  partners: PartnerRecord[],
  values: Pick<AssemblyPresetValues, "transferSellerId" | "buyerName" | "buyerId" | "buyerNationality" | "buyerGender" | "transferredShares">,
  companyId: string
) {
  const seller = partners.find((partner) => partner.id === values.transferSellerId);
  const shares = Number(values.transferredShares);
  const buyerName = values.buyerName.trim();
  const buyerId = values.buyerId.trim();
  const buyerNationality = values.buyerNationality.trim();
  if (!seller || !buyerName || !buyerId || !buyerNationality || !Number.isInteger(shares) || shares < 1 || shares > seller.shares) {
    return null;
  }
  if (seller.id_number === buyerId || seller.full_name.trim() === buyerName) return null;

  const next = partners.map((partner) =>
    partner.id === seller.id ? { ...partner, shares: partner.shares - shares } : { ...partner }
  );
  const updatedSeller = next.find((partner) => partner.id === seller.id);
  const retained = next.filter((partner) => partner.id !== seller.id || updatedSeller?.shares !== 0);
  const buyer = retained.find((partner) => partner.id_number === buyerId);
  if (buyer) {
    buyer.full_name = buyerName;
    buyer.gender = values.buyerGender;
    buyer.nationality = buyerNationality;
    buyer.is_foreign = isForeignNationality(buyerNationality);
    buyer.id_type = buyer.is_foreign ? "passport" : "national_id";
    buyer.shares += shares;
  } else {
    retained.push({
      id: `preset-buyer-${companyId}`,
      partner_type: "natural",
      partner_role_type: "partner",
      full_name: buyerName,
      gender: values.buyerGender,
      nationality: buyerNationality,
      is_foreign: isForeignNationality(buyerNationality),
      id_type: isForeignNationality(buyerNationality) ? "passport" : "national_id",
      id_number: buyerId,
      shares,
      percentage: 0,
      is_manager: false,
      has_full_authority: false,
      authority_type: "sole",
    });
  }

  const percentages = new Map(buildCapTableRows(
    retained.map((partner) => ({ id: partner.id, name: partner.full_name, shares: partner.shares })),
    1,
  ).map((row) => [row.id, row.percentage]));
  return retained.map((partner) => ({ ...partner, percentage: percentages.get(partner.id) || 0 }));
}

export function AssemblyWizard({
  companies,
  firmFixedData,
  firmAddress,
  initialCompanyId,
}: {
  companies: CompanyWithPartners[];
  firmFixedData: FirmFixedData;
  firmAddress: string;
  initialCompanyId?: string;
}) {
  const initialId = initialCompanyId || companies[0]?.id || "";
  const initialCompany = companies.find((item) => item.id === initialId);
  const initialPartners = getRegisteredPartners(initialCompany);
  const initialChair = getDefaultChair(initialPartners);
  const initialRoles = getDefaultMeetingRoles(initialPartners, firmFixedData);
  const initialToday = getTodayDate();

  const [selectedId, setSelectedId] = useState(initialId);
  const [activeStep, setActiveStep] = useState<1 | 2 | 3 | 4>(1);
  const [assemblyType, setAssemblyType] = useState<"extraordinary" | "ordinary">("extraordinary");
  const [fiscalYear, setFiscalYear] = useState(String(new Date().getFullYear() - 1));
  const [userConfirmed, setUserConfirmed] = useState(false);
  const [showCustomClauses, setShowCustomClauses] = useState(false);
  const [customClauses, setCustomClauses] = useState<Record<string, { before?: string; after?: string }>>({});
  const company = companies.find((c) => c.id === selectedId);
  const registeredPartners = getRegisteredPartners(company);
  const [assemblyDate, setAssemblyDate] = useState(initialToday);
  const [assemblyTime, setAssemblyTime] = useState("12:00");
  const [invitationDate, setInvitationDate] = useState(() =>
    initialCompany
      ? getDateBefore(initialToday, getRequiredInvitationNoticeDays(initialCompany))
      : getDateBefore(initialToday, 15)
  );
  const [meetingLocation, setMeetingLocation] = useState(initialCompany?.address || "");
  const [locationType, setLocationType] = useState<"company" | "firm">("company");
  const [callingManagerId, setCallingManagerId] = useState(initialChair?.id || "");
  const [attendingPartnerIds, setAttendingPartnerIds] = useState<string[]>(initialPartners.map((partner) => partner.id));
  const [approvingPartnerIds, setApprovingPartnerIds] = useState<string[]>(initialPartners.map((partner) => partner.id));
  const [secretary, setSecretary] = useState(initialRoles.secretary);
  const [teller1, setTeller1] = useState(initialRoles.teller1);
  const [teller2, setTeller2] = useState(initialRoles.teller2);
  const [meetingNumber, setMeetingNumber] = useState<1 | 2>(1);
  const [blankMode, setBlankMode] = useState(false);
  const [includeIncorpPack, setIncludeIncorpPack] = useState(true);

  const [modifyName, setModifyName] = useState(false);
  const [newName, setNewName] = useState("");
  const [modifyPurpose, setModifyPurpose] = useState(false);
  const [newPurpose, setNewPurpose] = useState("");
  const [modifyAddress, setModifyAddress] = useState(false);
  const [newAddress, setNewAddress] = useState("");
  const [modifyShares, setModifyShares] = useState(false);
  const [modifyManagement, setModifyManagement] = useState(false);
  const [modifyCapital, setModifyCapital] = useState(false);
  const [modifyAuditor, setModifyAuditor] = useState(false);
  const [hasInKindShares, setHasInKindShares] = useState(false);
  const [newAuditor, setNewAuditor] = useState(firmFixedData.default_new_auditor || "");
  const [selectedPresets, setSelectedPresets] = useState<AssemblyPresetId[]>([]);
  const [resolutionOverride, setResolutionOverride] = useState<string | null>(null);
  const [managementAction, setManagementAction] = useState<AssemblyPresetValues["managementAction"]>("appoint");
  const [managerName, setManagerName] = useState(initialChair?.full_name || "");
  const [managerGender, setManagerGender] = useState<AssemblyPresetValues["managerGender"]>(
    getPartnerGender(initialChair?.gender || "male", initialChair?.id_number, initialChair?.nationality, initialChair?.id_type),
  );
  const [managerNationalId, setManagerNationalId] = useState(initialChair?.id_number || "");
  const [managerNationality, setManagerNationality] = useState(initialChair?.nationality || "مصري");
  const [managerIdType, setManagerIdType] = useState<AssemblyPresetValues["managerIdType"]>(initialChair?.id_type || "national_id");
  const [signingAuthority, setSigningAuthority] = useState<AssemblyPresetValues["signingAuthority"]>("sole");
  const [newCapital, setNewCapital] = useState(String(initialCompany?.capital || ""));
  const [newShareCount, setNewShareCount] = useState(String(initialCompany?.total_shares || ""));
  const [transferSellerId, setTransferSellerId] = useState(initialPartners[0]?.id || "");
  const [buyerName, setBuyerName] = useState("");
  const [buyerId, setBuyerId] = useState("");
  const [buyerNationality, setBuyerNationality] = useState("مصري");
  const [buyerGender, setBuyerGender] = useState<AssemblyPresetValues["buyerGender"]>("male");
  const [transferredShares, setTransferredShares] = useState("");
  const [capitalAllocationMode, setCapitalAllocationMode] = useState<"proportional" | "custom">("proportional");
  const [customCapitalAllocations, setCustomCapitalAllocations] = useState<Record<string, string>>({});
  const [newCapitalPartnerName, setNewCapitalPartnerName] = useState("");
  const [newCapitalPartnerId, setNewCapitalPartnerId] = useState("");
  const [newCapitalPartnerNationality, setNewCapitalPartnerNationality] = useState("مصري");
  const [newCapitalPartnerGender, setNewCapitalPartnerGender] = useState<"male" | "female">("male");
  const [newCapitalPartnerShares, setNewCapitalPartnerShares] = useState("");
  const [newPartners, setNewPartners] = useState<PartnerRecord[]>(initialPartners);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generatedDocId, setGeneratedDocId] = useState<string | null>(null);
  const [generatedSupplementalFileNames, setGeneratedSupplementalFileNames] = useState<string[] | null>(null);
  const [quickCommand, setQuickCommand] = useState("");
  const [parsingQuickCommand, setParsingQuickCommand] = useState(false);
  const [quickCommandError, setQuickCommandError] = useState<string | null>(null);
  const [showAutoFillNotice, setShowAutoFillNotice] = useState(false);
  const [attachmentScanTarget, setAttachmentScanTarget] = useState<"lease" | "manager" | "buyer" | null>(null);
  const [attachmentScanError, setAttachmentScanError] = useState<string | null>(null);

  const selectedCompany = company;
  if (!selectedCompany) {
    return (
      <div className="rounded-2xl border border-slate-200/80 bg-white p-8 shadow-sm sm:p-12">
        <div className="mx-auto flex max-w-md flex-col items-center text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-700">
            <Building2 className="h-7 w-7" />
          </span>
          <h2 className="mt-4 text-base font-extrabold text-slate-900">
            أضف شركة أولاً لبدء كتابة الجمعية
          </h2>
          <p className="mt-1.5 text-sm leading-6 text-slate-500">
            يتطلب توليد محضر الجمعية وعقد التعديل وجود ملف شركة مسجل في مكتبك (يمكنك استخراج
            بياناتها آلياً من السجل التجاري عبر OCR).
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/companies/new"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-blue-700 to-indigo-700 px-5 py-2.5 text-xs font-extrabold text-white shadow-sm hover:from-blue-600 hover:to-indigo-600"
            >
              <Plus className="h-4 w-4" />
              <span>إضافة أول شركة (قراءة ذكية OCR)</span>
            </Link>
            <Link
              href="/knowledge/assemblies"
              className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              تصفح دليل الجمعيات
            </Link>
          </div>
        </div>
      </div>
    );
  }
  const activeCompany: CompanyWithPartners = selectedCompany;
  const isOpc = activeCompany.company_type === "opc";
  const isMeetingCompany = activeCompany.company_type === "llc" || activeCompany.company_type === "jsc";
  const availablePresets = activeCompany.law_type === "law_17_1999" ? [] : ASSEMBLY_PRESETS;

  function handleSelectCompany(id: string) {
    const found = companies.find((c) => c.id === id);
    if (!found) return;

    const partners = getRegisteredPartners(found);
    const chair = getDefaultChair(partners);
    const roles = getDefaultMeetingRoles(partners, firmFixedData);
    setSelectedId(id);
    setNewPartners(partners);
    setAttendingPartnerIds(partners.map((partner) => partner.id));
    setApprovingPartnerIds(partners.map((partner) => partner.id));
    setCallingManagerId(chair?.id || "");
    setSecretary(roles.secretary);
    setTeller1(roles.teller1);
    setTeller2(roles.teller2);
    setMeetingLocation(found.address || "");
    setLocationType("company");
    if (!assemblyDate) setAssemblyDate(getTodayDate());
    if (!assemblyTime) setAssemblyTime("12:00");
    if (!invitationDate) setInvitationDate(getDateBefore(
      assemblyDate || getTodayDate(),
      getRequiredInvitationNoticeDays(found)
    ));

    setModifyName(false);
    setNewName("");
    setModifyPurpose(false);
    setNewPurpose("");
    setModifyAddress(false);
    setNewAddress("");
    setModifyShares(false);
    setModifyManagement(false);
    setModifyCapital(false);
    setModifyAuditor(false);
    setHasInKindShares(false);
    setNewAuditor(firmFixedData.default_new_auditor || "");
    setSelectedPresets([]);
    setResolutionOverride(null);
    setShowAutoFillNotice(false);
    setQuickCommandError(null);
    setAttachmentScanError(null);
    setManagementAction("appoint");
    setManagerName(chair?.full_name || "");
    setManagerGender(getPartnerGender(chair?.gender || "male", chair?.id_number, chair?.nationality, chair?.id_type));
    setManagerNationalId(chair?.id_number || "");
    setManagerNationality(chair?.nationality || "مصري");
    setManagerIdType(chair?.id_type || "national_id");
    setSigningAuthority("sole");
    setNewCapital(String(found.capital || ""));
    setNewShareCount(String(found.total_shares || ""));
    setTransferSellerId(partners[0]?.id || "");
    setBuyerName("");
    setBuyerId("");
    setBuyerNationality("مصري");
    setBuyerGender("male");
    setTransferredShares("");
    setCapitalAllocationMode("proportional");
    setCustomCapitalAllocations({});
    setNewCapitalPartnerName("");
    setNewCapitalPartnerId("");
    setNewCapitalPartnerNationality("مصري");
    setNewCapitalPartnerGender("male");
    setNewCapitalPartnerShares("");
    setMeetingNumber(1);
    setGeneratedDocId(null);
    setGeneratedSupplementalFileNames(null);
  }

  function syncPresetPartners(
    presetIds: AssemblyPresetId[],
    managementValues: Pick<AssemblyPresetValues, "managementAction" | "managerName" | "managerGender" | "managerNationalId" | "managerNationality" | "managerIdType" | "signingAuthority"> = {
      managementAction,
      managerName,
      managerGender,
      managerNationalId,
      managerNationality,
      managerIdType,
      signingAuthority,
    },
    transferValues: Pick<AssemblyPresetValues, "transferSellerId" | "buyerName" | "buyerId" | "buyerNationality" | "buyerGender" | "transferredShares"> = {
      transferSellerId,
      buyerName,
      buyerId,
      buyerNationality,
      buyerGender,
      transferredShares,
    }
  ) {
    let partners = registeredPartners;
    if (presetIds.includes("management")) {
      partners = buildManagementPartners(partners, managementValues, activeCompany.id);
    }
    if (presetIds.includes("share_transfer")) {
      partners = buildTransferPartners(partners, transferValues, activeCompany.id) || partners;
    }
    setNewPartners(partners);
  }

  function togglePreset(presetId: AssemblyPresetId) {
    const isSelected = selectedPresets.includes(presetId);
    const nextPresets = isSelected
      ? selectedPresets.filter((id) => id !== presetId)
      : [...selectedPresets, presetId];
    setSelectedPresets(nextPresets);
    setResolutionOverride(null);
    syncPresetPartners(nextPresets);

    if (presetId === "headquarters") {
      setModifyAddress(!isSelected);
    } else if (presetId === "purpose") {
      setModifyPurpose(!isSelected);
    } else if (presetId === "name") {
      setModifyName(!isSelected);
    } else if (presetId === "management") {
      setModifyManagement(!isSelected);
    } else if (presetId === "capital_increase") {
      setModifyCapital(!isSelected);
    } else if (presetId === "share_transfer") {
      setModifyShares(!isSelected);
    }
  }

  function updateManagementValues(
    patch: Partial<Pick<AssemblyPresetValues, "managementAction" | "managerName" | "managerGender" | "managerNationalId" | "managerNationality" | "managerIdType" | "signingAuthority">>
  ) {
    const values = { managementAction, managerName, managerGender, managerNationalId, managerNationality, managerIdType, signingAuthority, ...patch };
    const parsedId = values.managerIdType === "national_id" && !isForeignNationality(values.managerNationality)
      ? parseEgyptianNationalId(values.managerNationalId)
      : null;
    if (parsedId) values.managerGender = parsedId.gender;
    setManagementAction(values.managementAction);
    setManagerName(values.managerName);
    setManagerGender(values.managerGender);
    setManagerNationalId(values.managerNationalId);
    setManagerNationality(values.managerNationality);
    setManagerIdType(values.managerIdType);
    setSigningAuthority(values.signingAuthority);
    syncPresetPartners(selectedPresets, values);
    setModifyManagement(true);
    setResolutionOverride(null);
  }

  function updateTransferValues(
    patch: Partial<Pick<AssemblyPresetValues, "transferSellerId" | "buyerName" | "buyerId" | "buyerNationality" | "buyerGender" | "transferredShares">>
  ) {
    const values = { transferSellerId, buyerName, buyerId, buyerNationality, buyerGender, transferredShares, ...patch };
    const parsedId = !isForeignNationality(values.buyerNationality)
      ? parseEgyptianNationalId(values.buyerId)
      : null;
    if (parsedId) values.buyerGender = parsedId.gender;
    setTransferSellerId(values.transferSellerId);
    setBuyerName(values.buyerName);
    setBuyerId(values.buyerId);
    setBuyerNationality(values.buyerNationality);
    setBuyerGender(values.buyerGender);
    setTransferredShares(values.transferredShares);
    syncPresetPartners(selectedPresets, undefined, values);
    setModifyShares(true);
    setResolutionOverride(null);
  }

  async function fillFromQuickCommand() {
    if (!quickCommand.trim()) {
      setQuickCommandError("اكتب الأمر المطلوب أولاً.");
      return;
    }

    setParsingQuickCommand(true);
    setQuickCommandError(null);
    try {
      const response = await fetch("/api/assemblies/parse-intent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: quickCommand,
          currentCompany: {
            name: activeCompany.name_ar,
            address: activeCompany.address || "",
            capital: activeCompany.capital,
            legalForm: activeCompany.company_type,
            shareholders: registeredPartners.map((partner) => ({
              id: partner.id,
              name: partner.full_name,
              shares: partner.shares,
            })),
          },
        }),
      });
      const result = await response.json() as { data?: ParsedAssemblyIntent; error?: string };
      if (!response.ok || !result.data) {
        throw new Error(result.error || "تعذر تحليل الأمر. يرجى المحاولة مرة أخرى.");
      }

      const intent = result.data;
      const nextPresets = (intent.activePresets || [])
        .filter((presetId) => availablePresets.some((preset) => preset.id === presetId));
      const nextManagement = {
        managementAction: intent.managerAction || managementAction,
        managerName: intent.managerName ?? managerName,
        managerGender: intent.managerGender || managerGender,
        managerNationalId: intent.managerNationalId ?? managerNationalId,
        managerNationality: intent.managerNationality ?? managerNationality,
        managerIdType: intent.managerIdType || managerIdType,
        signingAuthority: intent.managerSigningAuthority || signingAuthority,
      };
      const nextTransfer = {
        transferSellerId: intent.shareTransfer?.transferSellerId || transferSellerId,
        buyerName: intent.shareTransfer?.buyerName ?? buyerName,
        buyerId: intent.shareTransfer?.buyerId ?? buyerId,
        buyerNationality: intent.shareTransfer?.buyerNationality ?? buyerNationality,
        buyerGender: intent.shareTransfer?.buyerGender || buyerGender,
        transferredShares: intent.shareTransfer?.transferredShares ?? transferredShares,
      };

      setSelectedPresets(nextPresets);
      setModifyAddress(nextPresets.includes("headquarters"));
      setModifyManagement(nextPresets.includes("management"));
      setModifyPurpose(nextPresets.includes("purpose"));
      setModifyName(nextPresets.includes("name"));
      setModifyCapital(nextPresets.includes("capital_increase"));
      setModifyShares(nextPresets.includes("share_transfer"));
      if (intent.newAddress !== undefined) setNewAddress(intent.newAddress);
      if (intent.newCompanyName !== undefined) setNewName(intent.newCompanyName);
      if (intent.addedPurpose !== undefined) setNewPurpose(intent.addedPurpose);
      if (intent.newCapital !== undefined) setNewCapital(intent.newCapital);
      if (intent.newShareCount !== undefined) setNewShareCount(intent.newShareCount);
      if (intent.capitalIncreaseMode) setCapitalAllocationMode(intent.capitalIncreaseMode);
      if (intent.meetingDate) setAssemblyDate(intent.meetingDate);
      if (intent.meetingTime) setAssemblyTime(intent.meetingTime);
      setManagementAction(nextManagement.managementAction);
      setManagerName(nextManagement.managerName);
      setManagerGender(nextManagement.managerGender);
      setManagerNationalId(nextManagement.managerNationalId);
      setManagerNationality(nextManagement.managerNationality);
      setManagerIdType(nextManagement.managerIdType);
      setSigningAuthority(nextManagement.signingAuthority);
      setTransferSellerId(nextTransfer.transferSellerId);
      setBuyerName(nextTransfer.buyerName);
      setBuyerId(nextTransfer.buyerId);
      setBuyerNationality(nextTransfer.buyerNationality);
      setBuyerGender(nextTransfer.buyerGender);
      setTransferredShares(nextTransfer.transferredShares);
      syncPresetPartners(nextPresets, nextManagement, nextTransfer);
      setResolutionOverride(null);
      setShowAutoFillNotice(true);
    } catch (error) {
      setQuickCommandError(error instanceof Error ? error.message : "تعذر تحليل الأمر السريع.");
    } finally {
      setParsingQuickCommand(false);
    }
  }

  async function scanAttachment(file: File, docType: "id_card" | "lease", target: "lease" | "manager" | "buyer") {
    setAttachmentScanTarget(target);
    setAttachmentScanError(null);
    try {
      const formData = new FormData();
      formData.set("file", file);
      formData.set("docType", docType);
      const response = await fetch("/api/ocr/extract-attachment", { method: "POST", body: formData });
      const result = await response.json() as {
        data?: {
          propertyAddress?: string;
          fullName?: string;
          nationalIdOrPassport?: string;
          nationality?: string;
          gender?: "male" | "female";
        };
        error?: string;
      };
      if (!response.ok || !result.data) {
        throw new Error(result.error || "تعذرت قراءة المستند المرفق.");
      }
      if (target === "lease") {
        setNewAddress(result.data.propertyAddress || "");
        setModifyAddress(true);
        setSelectedPresets((current) => current.includes("headquarters") ? current : [...current, "headquarters"]);
      } else if (target === "manager") {
        const nationalId = result.data.nationalIdOrPassport || "";
        updateManagementValues({
          managerName: result.data.fullName || managerName,
          managerNationalId: nationalId,
          managerNationality: result.data.nationality || managerNationality,
          managerGender: result.data.gender || managerGender,
          managerIdType: /^\d{14}$/.test(nationalId) ? "national_id" : "passport",
        });
      } else {
        const buyerIdentity = result.data.nationalIdOrPassport || "";
        updateTransferValues({
          buyerName: result.data.fullName || buyerName,
          buyerId: buyerIdentity,
          buyerNationality: result.data.nationality || buyerNationality,
          buyerGender: result.data.gender || buyerGender,
        });
      }
      setResolutionOverride(null);
    } catch (error) {
      setAttachmentScanError(error instanceof Error ? error.message : "تعذرت قراءة المستند المرفق.");
    } finally {
      setAttachmentScanTarget(null);
    }
  }

  const baseEffectiveNewPartners = modifyShares || modifyManagement ? newPartners : registeredPartners;
  const computedTransfers = modifyShares ? computeShareTransfers(registeredPartners, newPartners, company.share_value) : [];
  const attendingPartners = registeredPartners.filter((partner) => attendingPartnerIds.includes(partner.id));
  const approvingPartners = attendingPartners.filter((partner) => approvingPartnerIds.includes(partner.id));
  const totalPartnerShares = registeredPartners.reduce((sum, partner) => sum + partner.shares, 0);
  const attendingShares = attendingPartners.reduce((sum, partner) => sum + partner.shares, 0);
  const approvingShares = approvingPartners.reduce((sum, partner) => sum + partner.shares, 0);
  const fullCapitalAttendance = totalPartnerShares > 0 && attendingShares >= totalPartnerShares;
  const waiver100 = isMeetingCompany && fullCapitalAttendance;
  const attendingPct = totalPartnerShares > 0
    ? Math.round((attendingShares / totalPartnerShares) * 10000) / 100
    : registeredPartners.length > 0
      ? Math.round((attendingPartners.length / registeredPartners.length) * 10000) / 100
      : 0;
  const approvalDenominatorShares = activeCompany.company_type === "jsc" ? attendingShares : totalPartnerShares;
  const approvalDenominatorCount = activeCompany.company_type === "jsc" ? attendingPartners.length : registeredPartners.length;
  const approvalPct = approvalDenominatorShares > 0
    ? Math.round((approvingShares / approvalDenominatorShares) * 10000) / 100
    : approvalDenominatorCount > 0
      ? Math.round((approvingPartners.length / approvalDenominatorCount) * 10000) / 100
      : 0;
  const newCapitalValue = Number(newCapital);
  const newShareCountValue = Number(newShareCount);
  const newShareValue = company.share_value;
  const newCapitalPartner = newCapitalPartnerName.trim() && newCapitalPartnerId.trim() && Number(newCapitalPartnerShares) > 0
    ? {
        id: `capital-partner-${company.id}`,
        name: newCapitalPartnerName.trim(),
        shares: Number(newCapitalPartnerShares),
      }
    : undefined;
  const capTableResult = selectedPresets.includes("capital_increase")
    ? calculateCapitalIncreaseCapTable({
        partners: baseEffectiveNewPartners.map((partner) => ({
          id: partner.id,
          name: partner.full_name,
          shares: partner.shares,
        })),
        totalNewShares: newShareCountValue,
        newCapital: newCapitalValue,
        shareValue: company.share_value,
        allocationMode: capitalAllocationMode,
        allocations: capitalAllocationMode === "custom"
          ? baseEffectiveNewPartners.map((partner) => ({
              partnerId: partner.id,
              shares: Number(customCapitalAllocations[partner.id] || 0),
            }))
          : undefined,
        newPartners: capitalAllocationMode === "custom" && newCapitalPartner
          ? [newCapitalPartner]
          : undefined,
      })
    : selectedPresets.includes("share_transfer")
      ? calculateShareTransferCapTable({
          partners: registeredPartners.map((partner) => ({
            id: partner.id,
            name: partner.full_name,
            shares: partner.shares,
          })),
          sellerId: transferSellerId,
          buyerId: registeredPartners.find((partner) => partner.id_number === buyerId.trim())?.id,
          buyerName,
          transferredShares: Number(transferredShares),
          shareValue: company.share_value,
        })
      : undefined;
  const effectiveNewPartners = capTableResult && !capTableResult.error &&
    selectedPresets.includes("capital_increase")
    ? [
        ...capTableResult.afterCapTable.map((row) => {
          const partner = baseEffectiveNewPartners.find((item) => item.id === row.id) ||
            registeredPartners.find((item) => item.id === row.id);
          if (partner) return { ...partner, shares: row.shares, percentage: row.percentage };
          return {
            id: row.id,
            partner_type: "natural" as const,
            partner_role_type: "partner" as const,
            full_name: row.name,
            gender: getPartnerGender(newCapitalPartnerGender, newCapitalPartnerId, newCapitalPartnerNationality),
            nationality: newCapitalPartnerNationality,
            is_foreign: isForeignNationality(newCapitalPartnerNationality),
            id_type: isForeignNationality(newCapitalPartnerNationality) ? "passport" as const : "national_id" as const,
            id_number: newCapitalPartnerId,
            shares: row.shares,
            percentage: row.percentage,
            is_manager: false,
            has_full_authority: false,
            authority_type: "sole" as const,
          };
        }),
        ...baseEffectiveNewPartners.filter((partner) =>
          partner.shares === 0 && !capTableResult.afterCapTable.some((row) => row.id === partner.id)
        ),
      ]
    : baseEffectiveNewPartners;
  const gafiSupplementalFiles = getGafiSupplementalFiles(
    registeredPartners,
    effectiveNewPartners,
    activeCompany.company_type,
  );
  const displayedGafiSupplementalFiles = generatedSupplementalFileNames
    ? generatedSupplementalFileNames.map((fileName) => ({ fileName, label: fileName }))
    : gafiSupplementalFiles;
  const hasDisplayedManagerAcceptance = displayedGafiSupplementalFiles.some((file) =>
    file.fileName.startsWith("04_اقرار_قبول_التعيين_")
  );
  const hasDisplayedForeignSheet = displayedGafiSupplementalFiles.some((file) =>
    file.fileName === "06_بيانات_الاستعلام_الامني_للاجانب.docx"
  );
  const minorNames = Array.from(new Set([
    ...effectiveNewPartners
      .filter((partner) => partner.partner_type === "natural" && partner.id_type !== "passport" &&
        !partner.is_foreign && parseEgyptianNationalId(partner.id_number || "")?.isMinor)
      .map((partner) => partner.full_name),
    ...effectiveNewPartners
      .filter((partner) => partner.partner_type === "legal" &&
        !isForeignNationality(partner.legal_representative_nationality || "") &&
        parseEgyptianNationalId(partner.legal_representative_id || "")?.isMinor)
      .map((partner) => partner.legal_representative_name || partner.full_name),
    ...(managerIdType === "national_id" && !isForeignNationality(managerNationality) &&
      parseEgyptianNationalId(managerNationalId)?.isMinor && managerName.trim() ? [managerName.trim()] : []),
  ]));
  const capitalIncrease = modifyCapital && newCapitalValue > 0 && newShareCountValue > 0
    ? {
        new_capital: newCapitalValue,
        new_share_count: newShareCountValue,
        new_share_value: newShareValue,
      }
    : undefined;
  const gafiChecklistItems = getGafiChecklistItems({
    modify_address: modifyAddress,
    capital_increase: modifyCapital || Boolean(capitalIncrease),
    modify_name: modifyName,
    modify_purpose: modifyPurpose,
    modify_shares: modifyShares,
    modify_management: modifyManagement,
    has_in_kind_shares: hasInKindShares,
    assembly_type: assemblyType,
  });
  const presetValues: AssemblyPresetValues = {
    newAddress,
    newCompanyName: newName,
    newPurpose,
    managementAction,
    managerName,
    managerGender,
    managerNationalId,
    managerNationality,
    managerIdType,
    managerCount: effectiveNewPartners.filter((partner) => partner.is_manager).length,
    allManagersFemale: effectiveNewPartners.filter((partner) => partner.is_manager).length > 0 &&
      effectiveNewPartners.filter((partner) => partner.is_manager).every((partner) =>
        getPartnerGender(partner.gender, partner.id_number, partner.nationality, partner.id_type) === "female"
      ),
    signingAuthority,
    newCapital,
    newShareCount,
    transferSellerId,
    buyerName,
    buyerId,
    buyerNationality,
    buyerGender,
    transferredShares,
  };
  const generatedResolution = buildAssemblyResolutionText(
    { ...company, partners: registeredPartners },
    selectedPresets,
    presetValues,
    firmFixedData.delegates,
    waiver100
  );
  const waiverClause = "انعقاد الجمعية بحضور كامل رأس المال وتنازل الحاضرين عن مواعيد وإجراءات الدعوة.";
  const resolutionSource = resolutionOverride ?? generatedResolution;
  const resolutionText = waiver100 && !isOpc && !resolutionSource.includes(waiverClause)
    ? `${resolutionSource}${resolutionSource ? "\n\n" : ""}${waiverClause}`
    : resolutionSource;
  const presetInputErrors: string[] = [];

  if (selectedPresets.includes("headquarters") && !newAddress.trim()) presetInputErrors.push("أدخل عنوان المركز الرئيسي الجديد.");
  if (selectedPresets.includes("purpose") && !newPurpose.trim()) presetInputErrors.push("أدخل الغرض أو النشاط الجديد.");
  if (selectedPresets.includes("name") && !newName.trim()) presetInputErrors.push("أدخل الاسم التجاري الجديد.");
  if (selectedPresets.includes("management")) {
    if (!managerName.trim()) presetInputErrors.push("أدخل اسم المدير.");
    if (managementAction === "remove" && !registeredPartners.some((partner) =>
      partner.full_name.trim() === managerName.trim() && partner.id_number === managerNationalId.trim()
    )) {
      presetInputErrors.push("اختر بيانات مدير مسجل بالشركة لعزله.");
    }
    if (signingAuthority === "joint" && effectiveNewPartners.filter((partner) => partner.is_manager).length < 2) {
      presetInputErrors.push("التوقيع مجتمعين يتطلب تعيين مديرين اثنين على الأقل.");
    }
  }
  if (selectedPresets.includes("capital_increase")) {
    if (!Number.isFinite(newCapitalValue) || newCapitalValue <= company.capital ||
      !Number.isInteger(newShareCountValue) || newShareCountValue <= company.total_shares) {
      presetInputErrors.push("أدخل رأس مال وعدد حصص/أسهم جديدين أكبر من القيم الحالية.");
    }
    if (capTableResult?.error) presetInputErrors.push(capTableResult.error);
  }
  if (selectedPresets.includes("share_transfer") &&
    !buildTransferPartners(registeredPartners, presetValues, company.id)) {
    presetInputErrors.push("أكمل بيانات المتنازل والمشتري وعدد الحصص المنقولة بصورة صحيحة.");
  }

  const liveReport = validateAssemblyCompliance({
    company,
    firmFixedData,
    assembly_type: assemblyType,
    fiscal_year: fiscalYear,
    user_confirmed: userConfirmed,
    assembly_date: assemblyDate,
    assembly_time: assemblyTime,
    assembly_location: isOpc ? undefined : meetingLocation,
    meeting_number: meetingNumber,
    invitation_date: isMeetingCompany && !fullCapitalAttendance ? invitationDate : undefined,
    is_100_percent_waiver: waiver100,
    is_blank_template: blankMode,
    include_incorporation_pack: includeIncorpPack,
    calling_manager_id: callingManagerId,
    amendments: {
      modify_name: modifyName,
      new_name_ar: newName,
      modify_purpose: modifyPurpose,
      new_purpose_text: newPurpose,
      modify_address: modifyAddress,
      new_address: newAddress,
      modify_shares: modifyShares,
      modify_management: modifyManagement,
      modify_auditor: modifyAuditor,
      new_auditor: newAuditor,
      has_in_kind_shares: hasInKindShares,
      capital_modification: modifyCapital,
      capital_increase: capitalIncrease,
      resolution_text: resolutionText,
      custom_clauses: Object.keys(customClauses).length > 0 ? customClauses : undefined,
    },
    old_partners: registeredPartners,
    new_partners: effectiveNewPartners,
    attending_partners: attendingPartners,
    custom_transfers: modifyShares ? computedTransfers : undefined,
    voting_summary: {
      attending_partners_count: attendingPartners.length,
      total_partners_count: registeredPartners.length,
      attending_shares_percentage: attendingPct,
      approval_shares_percentage: approvalPct,
      quorum_met: isOpc || (activeCompany.company_type === "llc"
        ? attendingPartners.length > registeredPartners.length / 2 && attendingPct >= 75
        : attendingPct >= (meetingNumber === 1 ? 50 : 25)),
    },
  }, { approvingPartners });
  const quorumTarget = activeCompany.company_type === "llc" ? 75 : meetingNumber === 1 ? 50 : 25;
  const quorumIssue = liveReport.issues.find((issue) =>
    issue.code === "LLC_ATTENDANCE_THRESHOLD_WARNING" || issue.code === "QUORUM_NOT_MET"
  );
  const quorumMet = !quorumIssue;
  const activeAmendmentCount = [
    modifyName || selectedPresets.includes("name"),
    modifyPurpose || selectedPresets.includes("purpose"),
    modifyAddress || selectedPresets.includes("headquarters"),
    modifyShares || selectedPresets.includes("share_transfer"),
    modifyManagement || selectedPresets.includes("management"),
    modifyCapital || selectedPresets.includes("capital_increase"),
    modifyAuditor,
    hasInKindShares,
  ].filter(Boolean).length;

  async function handleGenerate() {
    if (!userConfirmed) {
      setError("يجب تأكيد مراجعة البيانات وتحمل المسئولية القانونية قبل التوليد.");
      return;
    }
    setError(null);
    setLoading(true);
    const res = await generateAssemblyAction({
      company_id: activeCompany.id,
      assembly_type: assemblyType,
      fiscal_year: assemblyType === "ordinary" ? fiscalYear : undefined,
      user_confirmed: userConfirmed,
      assembly_date: assemblyDate,
      assembly_time: assemblyTime,
      assembly_location: isOpc ? undefined : meetingLocation,
      calling_manager_id: isOpc ? undefined : callingManagerId || undefined,
      assembly_roles: isOpc ? undefined : { secretary, teller1, teller2 },
      meeting_number: meetingNumber,
      invitation_date: isMeetingCompany && !fullCapitalAttendance ? invitationDate : undefined,
      is_100_percent_waiver: waiver100,
      is_blank_template: blankMode,
      include_incorporation_pack: includeIncorpPack,
      amendments: {
        modify_name: modifyName,
        new_name_ar: newName,
        modify_purpose: modifyPurpose,
        new_purpose_text: newPurpose,
        modify_address: modifyAddress,
        new_address: newAddress,
        modify_shares: modifyShares,
        modify_management: modifyManagement,
        modify_auditor: modifyAuditor,
        new_auditor: newAuditor,
        has_in_kind_shares: hasInKindShares,
        capital_modification: modifyCapital,
        capital_increase: capitalIncrease,
        resolution_text: resolutionText,
        custom_clauses: Object.keys(customClauses).length > 0 ? customClauses : undefined,
      },
      custom_transfers: modifyShares ? computedTransfers : undefined,
      new_partners: effectiveNewPartners,
      attending_partner_ids: isOpc ? undefined : attendingPartnerIds,
      approving_partner_ids: isOpc ? undefined : approvingPartners.map((partner) => partner.id),
      attending_shares_percentage: attendingPct,
      approval_shares_percentage: approvalPct,
    });
    setLoading(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    if (res.documentId) {
      setGeneratedDocId(res.documentId);
      setGeneratedSupplementalFileNames(gafiSupplementalFiles.map((file) => file.fileName));
    }
  }

  const stepTitles: [string, string, string, string] = [
    "الشركة ونوع الجمعية",
    assemblyType === "ordinary" ? "بنود العادية والسنة المالية" : "التعديلات المطلوبة",
    isOpc ? "تاريخ القرار والخيارات" : "الانعقاد والحضور والنصاب",
    "المعاينة والتوليد",
  ];

  return (
    <div dir="rtl" className="space-y-5">
      {/* Clickable 4-Step Horizontal Stepper */}
      <div className="sticky top-14 z-20 space-y-1.5 rounded-2xl border border-slate-200/90 bg-white/95 p-2 shadow-sm backdrop-blur lg:top-2">
        <nav aria-label="مراحل إنشاء الجمعية" className="flex gap-1.5">
          {([1, 2, 3, 4] as const).map((stepNum) => {
            const active = activeStep === stepNum;
            const completed = stepNum < activeStep;
            return (
              <button
                key={stepNum}
                type="button"
                onClick={() => setActiveStep(stepNum)}
                className={`flex min-w-0 flex-1 items-center justify-center sm:justify-start gap-2 rounded-xl px-2.5 py-2 text-start text-xs font-bold transition ${
                  active
                    ? "bg-blue-700 text-white shadow-sm"
                    : completed
                      ? "bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                      : "bg-slate-50 text-slate-600 hover:bg-blue-50 hover:text-blue-700"
                }`}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold ${
                    active
                      ? "bg-white text-blue-700"
                      : completed
                        ? "bg-emerald-600 text-white"
                        : "bg-white text-slate-600 border border-slate-200"
                  }`}
                >
                  {completed ? <Check className="h-3.5 w-3.5" /> : stepNum}
                </span>
                <span className="hidden truncate sm:block">{stepTitles[stepNum - 1]}</span>
              </button>
            );
          })}
        </nav>
        <p className="text-center text-[11px] font-extrabold text-blue-800 sm:hidden">
          المرحلة {activeStep} من 4: {stepTitles[activeStep - 1]}
        </p>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 pb-20 lg:grid-cols-12 lg:pb-0">
        <div className="space-y-5 lg:col-span-8">
          {/* Commercial Register 90-day alert */}
          {isCommercialRegisterOver90Days(activeCompany.register_date) ? (
            <div
              role="status"
              className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs font-bold leading-6 text-amber-900"
            >
              {COMMERCIAL_REGISTER_WARNING}
            </div>
          ) : activeCompany.register_date ? (
            <div
              role="status"
              className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-800"
            >
              مستخرج السجل التجاري ضمن مدة 90 يوماً من تاريخ إصداره.
            </div>
          ) : (
            <div
              role="status"
              className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-900"
            >
              تاريخ مستخرج السجل التجاري غير مسجل؛ حدّث بيانات الشركة للتحقق من مدة 90 يوماً.
            </div>
          )}

          {/* STEP 1: Company, Type & Quick Command */}
          {activeStep === 1 && (
            <section className="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
              <header>
                <p className="text-xs font-extrabold text-blue-700">المرحلة 1 من 4</p>
                <h2 className="mt-1 text-base font-extrabold text-slate-900">
                  اختيار الشركة ونوع الجمعية العامة
                </h2>
              </header>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  الشركة / الكيان القانوني *
                </label>
                <select
                  value={selectedId}
                  onChange={(e) => handleSelectCompany(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-semibold"
                >
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name_ar} — {COMPANY_TYPE_LABELS[c.company_type]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-700">نوع الجمعية المطلوبة</p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setAssemblyType("extraordinary")}
                    className={`rounded-xl border p-4 text-right transition ${
                      assemblyType === "extraordinary"
                        ? "border-blue-600 bg-blue-50/70 text-slate-900 ring-2 ring-blue-100"
                        : "border-slate-200 bg-slate-50/70 text-slate-700 hover:border-blue-300"
                    }`}
                  >
                    <p className="text-xs font-extrabold text-slate-900 sm:text-sm">
                      جمعية عامة غير عادية (تعديلات العقد)
                    </p>
                    <p className="mt-1 text-[11px] leading-5 text-slate-600">
                      تعديل الاسم، الغرض، الحصص، رأس المال، المديرين، المقر أو مراقب الحسابات
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAssemblyType("ordinary")}
                    className={`rounded-xl border p-4 text-right transition ${
                      assemblyType === "ordinary"
                        ? "border-emerald-600 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-100"
                        : "border-slate-200 bg-slate-50/70 text-slate-700 hover:border-emerald-300"
                    }`}
                  >
                    <p className="text-xs font-extrabold text-slate-900 sm:text-sm">
                      جمعية عامة عادية (سنوية — قرار 270/2023)
                    </p>
                    <p className="mt-1 text-[11px] leading-5 text-slate-600">
                      اعتماد القوائم المالية، إبراء الذمة، توزيع الأرباح، ومراقب الحسابات (مهلة 21 يوماً)
                    </p>
                  </button>
                </div>
              </div>

              {/* Optional Collapsible Quick Command */}
              {assemblyType === "extraordinary" && (
                <details className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-xs font-extrabold text-indigo-900 [&::-webkit-details-marker]:hidden">
                    <span className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-indigo-700" />
                      <span>مساعد التعبئة الذكي السريع (اختياري)</span>
                    </span>
                    <span className="rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold text-indigo-700 border border-indigo-200">
                      اكتب التعديل بلغة طبيعية
                    </span>
                  </summary>
                  <div className="mt-3 space-y-2.5">
                    <textarea
                      value={quickCommand}
                      onChange={(event) => setQuickCommand(event.target.value)}
                      rows={2}
                      maxLength={2000}
                      placeholder="مثال: زوّد رأس المال لنص مليون جنيه وغيّر المقر لمدينة نصر"
                      className="w-full rounded-xl border border-indigo-200 bg-white px-3 py-2 text-sm"
                    />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setQuickCommand(
                            "زوّد رأس المال إلى 500 ألف جنيه مع توزيع الزيادة حسب نسب الشركاء الحالية",
                          )
                        }
                        className="rounded-full border border-indigo-200 bg-white px-3 py-1 text-[11px] font-bold text-indigo-800 hover:bg-indigo-100"
                      >
                        زيادة رأس المال
                      </button>
                      <button
                        type="button"
                        onClick={() => setQuickCommand("غيّر مقر الشركة إلى مدينة نصر - القاهرة")}
                        className="rounded-full border border-indigo-200 bg-white px-3 py-1 text-[11px] font-bold text-indigo-800 hover:bg-indigo-100"
                      >
                        تغيير المقر
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={fillFromQuickCommand}
                        disabled={parsingQuickCommand}
                        className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-4 py-2 text-xs font-extrabold text-white hover:bg-blue-800 disabled:opacity-60"
                      >
                        {parsingQuickCommand ? (
                          <LoaderCircle className="h-4 w-4 animate-spin" />
                        ) : (
                          <Sparkles className="h-4 w-4" />
                        )}
                        <span>تعبئة الخانات تلقائياً</span>
                      </button>
                      <span className="text-[11px] text-slate-500">
                        ستتم مراجعة البيانات قبل التوليد.
                      </span>
                    </div>
                    {quickCommandError && (
                      <p role="alert" className="text-xs font-bold text-rose-700">
                        {quickCommandError}
                      </p>
                    )}
                    {showAutoFillNotice && (
                      <p
                        role="status"
                        className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-bold leading-relaxed text-amber-900"
                      >
                        تمت تعبئة الخانات آلياً من الأمر السريع — يرجى الانتقال للمرحلة التالية
                        ومراجعة الأرقام والأسماء بدقة.
                      </p>
                    )}
                  </div>
                </details>
              )}

              <div className="flex justify-end border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setActiveStep(2)}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-blue-700 to-indigo-700 px-5 py-2.5 text-xs font-extrabold text-white shadow-sm hover:from-blue-600 hover:to-indigo-600"
                >
                  <span>التالي: {stepTitles[1]}</span>
                  <ChevronLeft className="h-4 w-4" />
                </button>
              </div>
            </section>
          )}

          {/* STEP 2: Amendments (Extraordinary) OR Agenda/Fiscal Year (Ordinary) */}
          {activeStep === 2 && (
            <section className="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
              {assemblyType === "ordinary" ? (
                <>
                  <header>
                    <p className="text-xs font-extrabold text-emerald-700">المرحلة 2 من 4</p>
                    <h2 className="mt-1 text-base font-extrabold text-slate-900">
                      إعدادات الجمعية العامة العادية (قرار 270 لسنة 2023)
                    </h2>
                  </header>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="text-xs font-bold text-slate-700">
                      السنة المالية محل الاعتماد *
                      <input
                        type="text"
                        value={fiscalYear}
                        onChange={(e) => setFiscalYear(e.target.value)}
                        dir="ltr"
                        className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-bold"
                      />
                    </label>
                    <div className="flex items-end">
                      <div className="w-full rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900">
                        <strong>تنبيه م 203 لائحة:</strong> دعوة الجمعية العادية قبل الانعقاد بـ 21
                        يوماً على الأقل (أو حضور 100% من رأس المال).
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
                    <p className="text-xs font-extrabold text-slate-900">
                      البنود المدرجة تلقائياً في محضر الجمعية العادية:
                    </p>
                    <ul className="space-y-1.5 text-xs text-slate-700">
                      {[
                        "اعتماد القوائم المالية والحسابات الختامية عن السنة المالية " + fiscalYear,
                        "تقرير مراقب الحسابات وتقرير الإدارة / مجلس الإدارة",
                        "إبراء ذمة المديرين / أعضاء مجلس الإدارة",
                        "تجديد تعيين مراقب الحسابات وتحديد أتعابه والموافقة على توزيع أو ترحيل الأرباح",
                        "تذييل المحضر بالإقرار الوارد بقرار الرئيس التنفيذي للهيئة رقم 270 لسنة 2023",
                      ].map((item, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </>
              ) : (
                <>
                  <header>
                    <p className="text-xs font-extrabold text-blue-700">المرحلة 2 من 4</p>
                    <h2 className="mt-1 text-base font-extrabold text-slate-900">
                      التعديلات المطلوبة (إجراءات هيئة الاستثمار)
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      اختر إجراءً أو أكثر ثم أدخل بيانات التعديل بدقة
                    </p>
                  </header>

                  {availablePresets.length > 0 ? (
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
                      {availablePresets.map((preset) => {
                        const active = selectedPresets.includes(preset.id);
                        const PresetIcon = {
                          headquarters: Building2,
                          management: Users,
                          purpose: Target,
                          name: BadgeCheck,
                          capital_increase: CircleDollarSign,
                          share_transfer: ArrowLeftRight,
                        }[preset.id];
                        const guidance = {
                          headquarters:
                            "تحقق من تطابق العنوان الجديد مع مستند مقر صالح ووروده بصياغة متسقة.",
                          management:
                            "راجع اسم المدير وبيانات هويته وقرار تعيينه أو عزله وصلاحيات التوقيع.",
                          purpose:
                            "راجع توافق النشاط المطلوب مع الأنشطة المقيدة أو الغرف الصناعية الـ 19.",
                          name: "راجع الاسم المقترح وشهادة عدم الالتباس وتطابقه مع التعديل المطلوب.",
                          capital_increase:
                            "طابق مقدار الزيادة وعدد الحصص أو الأسهم ومستندات الإيداع والرقابة المالية.",
                          share_transfer:
                            "طابق بيانات المتنازل والمتنازل إليه وعدد الحصص + دفتر الحصص الإجباري.",
                        }[preset.id];
                        return (
                          <div key={preset.id} className="relative">
                            <button
                              type="button"
                              aria-pressed={active}
                              onClick={() => togglePreset(preset.id)}
                              className={`min-h-16 w-full rounded-xl border p-3 pe-10 text-start transition-colors ${
                                active
                                  ? "border-blue-600 bg-blue-50/70 text-slate-950 ring-1 ring-blue-200"
                                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                              }`}
                            >
                              <span className="flex items-start gap-2">
                                <PresetIcon
                                  className={`mt-0.5 h-4 w-4 shrink-0 ${
                                    active ? "text-blue-700" : "text-slate-500"
                                  }`}
                                />
                                <span>
                                  <span className="block text-xs font-extrabold">{preset.title}</span>
                                  <span className="mt-1 block text-[11px] font-medium opacity-75">
                                    {preset.article}
                                  </span>
                                </span>
                              </span>
                            </button>
                            <span className="absolute start-2 top-2">
                              <LegalHint>{guidance}</LegalHint>
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500">
                      الإجراءات الجاهزة متاحة للشركات الخاضعة لقانوني 159 لسنة 1981 و72 لسنة 2017.
                    </p>
                  )}

                  {attachmentScanError && (
                    <p role="alert" className="text-xs font-bold text-rose-700">
                      {attachmentScanError}
                    </p>
                  )}

                  {selectedPresets.includes("headquarters") && (
                    <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                      <p className="text-xs font-bold text-slate-700">
                        المركز الرئيسي الحالي: {company.address}
                      </p>
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-50">
                        {attachmentScanTarget === "lease" ? (
                          <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Upload className="h-3.5 w-3.5" />
                        )}
                        <span>مسح عقد الإيجار/التمليك (OCR)</span>
                        <input
                          type="file"
                          accept="image/*,application/pdf"
                          disabled={attachmentScanTarget !== null}
                          className="sr-only"
                          onChange={(event) => {
                            const file = event.currentTarget.files?.[0];
                            event.currentTarget.value = "";
                            if (file) void scanAttachment(file, "lease", "lease");
                          }}
                        />
                      </label>
                      <label className="block text-xs font-bold text-slate-700">
                        المركز الرئيسي الجديد
                      </label>
                      <input
                        value={newAddress}
                        onChange={(e) => {
                          setNewAddress(e.target.value);
                          setResolutionOverride(null);
                        }}
                        placeholder="العنوان الجديد"
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                  )}

                  {selectedPresets.includes("management") && (
                    <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:grid-cols-2">
                      <label className="inline-flex w-fit cursor-pointer items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-50 sm:col-span-2">
                        {attachmentScanTarget === "manager" ? (
                          <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Upload className="h-3.5 w-3.5" />
                        )}
                        <span>مسح بطاقة/جواز المدير (OCR)</span>
                        <input
                          type="file"
                          accept="image/*,application/pdf"
                          disabled={attachmentScanTarget !== null}
                          className="sr-only"
                          onChange={(event) => {
                            const file = event.currentTarget.files?.[0];
                            event.currentTarget.value = "";
                            if (file) void scanAttachment(file, "id_card", "manager");
                          }}
                        />
                      </label>
                      <label className="text-xs font-bold text-slate-700">
                        إجراء المدير
                        <select
                          value={managementAction}
                          onChange={(e) =>
                            updateManagementValues({
                              managementAction: e.target.value as AssemblyPresetValues["managementAction"],
                            })
                          }
                          className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                        >
                          <option value="appoint">تعيين</option>
                          <option value="remove">عزل</option>
                          <option value="powers">تعديل صلاحيات</option>
                        </select>
                      </label>
                      <label className="text-xs font-bold text-slate-700">
                        اسم المدير
                        <input
                          value={managerName}
                          onChange={(e) => updateManagementValues({ managerName: e.target.value })}
                          className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                        />
                      </label>
                      <label className="text-xs font-bold text-slate-700">
                        الرقم القومي / الجواز
                        <input
                          value={managerNationalId}
                          onChange={(e) =>
                            updateManagementValues({ managerNationalId: e.target.value })
                          }
                          className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                        />
                      </label>
                      <label className="text-xs font-bold text-slate-700">
                        الجنسية
                        <input
                          value={managerNationality}
                          onChange={(e) =>
                            updateManagementValues({ managerNationality: e.target.value })
                          }
                          className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                        />
                      </label>
                      <label className="text-xs font-bold text-slate-700">
                        نوع الهوية
                        <select
                          value={managerIdType}
                          onChange={(e) =>
                            updateManagementValues({
                              managerIdType: e.target.value as AssemblyPresetValues["managerIdType"],
                            })
                          }
                          className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                        >
                          <option value="national_id">رقم قومي</option>
                          <option value="passport">جواز سفر</option>
                        </select>
                      </label>
                      <label className="text-xs font-bold text-slate-700">
                        حق التوقيع
                        <select
                          value={signingAuthority}
                          onChange={(e) =>
                            updateManagementValues({
                              signingAuthority: e.target.value as AssemblyPresetValues["signingAuthority"],
                            })
                          }
                          className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                        >
                          <option value="sole">منفرداً</option>
                          <option value="joint">مجتمعين</option>
                        </select>
                      </label>
                    </div>
                  )}

                  {selectedPresets.includes("purpose") && (
                    <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                      <p className="text-xs font-bold text-slate-700">
                        الغرض الحالي: {company.purpose_text}
                      </p>
                      <label className="block text-xs font-bold text-slate-700">
                        الغرض أو النشاط بعد التعديل
                      </label>
                      <textarea
                        rows={3}
                        value={newPurpose}
                        onChange={(e) => {
                          setNewPurpose(e.target.value);
                          setResolutionOverride(null);
                        }}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                  )}

                  {selectedPresets.includes("name") && (
                    <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                      <p className="text-xs font-bold text-slate-700">
                        الاسم الحالي: {company.name_ar}
                      </p>
                      <label className="block text-xs font-bold text-slate-700">
                        الاسم التجاري الجديد
                      </label>
                      <input
                        value={newName}
                        onChange={(e) => {
                          setNewName(e.target.value);
                          setResolutionOverride(null);
                        }}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                  )}

                  {selectedPresets.includes("capital_increase") && (
                    <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:grid-cols-2">
                      <p className="text-xs font-bold leading-relaxed text-slate-700 sm:col-span-2">
                        رأس المال الحالي: {formatEGP(company.capital)} ج.م (
                        {amountWords(company.capital)}) — {formatEGP(company.total_shares)}{" "}
                        {company.company_type === "jsc" ? "سهم" : "حصة"}
                      </p>
                      <label className="text-xs font-bold text-slate-700">
                        رأس المال الجديد (ج.م)
                        <input
                          type="number"
                          min={0}
                          value={newCapital}
                          onChange={(e) => {
                            setNewCapital(e.target.value);
                            setResolutionOverride(null);
                          }}
                          className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                        />
                      </label>
                      <label className="text-xs font-bold text-slate-700">
                        إجمالي الحصص / الأسهم الجديد
                        <input
                          type="number"
                          min={0}
                          value={newShareCount}
                          onChange={(e) => {
                            setNewShareCount(e.target.value);
                            setResolutionOverride(null);
                          }}
                          className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                        />
                      </label>
                      <label className="text-xs font-bold text-slate-700 sm:col-span-2">
                        طريقة توزيع رأس المال الجديد
                        <select
                          value={capitalAllocationMode}
                          onChange={(e) => {
                            setCapitalAllocationMode(
                              e.target.value as "proportional" | "custom",
                            );
                            setResolutionOverride(null);
                          }}
                          className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                        >
                          <option value="proportional">بنفس نسب الحصص الحالية</option>
                          <option value="custom">توزيع مخصص (يشمل شريكاً جديداً)</option>
                        </select>
                      </label>
                      {capitalAllocationMode === "custom" && (
                        <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-3 sm:col-span-2">
                          {registeredPartners.map((partner) => (
                            <label
                              key={partner.id}
                              className="flex items-center justify-between gap-3 text-xs font-bold text-slate-700"
                            >
                              <span>{partner.full_name} — التوزيع الجديد</span>
                              <input
                                type="number"
                                min={0}
                                value={customCapitalAllocations[partner.id] || ""}
                                onChange={(e) => {
                                  setCustomCapitalAllocations({
                                    ...customCapitalAllocations,
                                    [partner.id]: e.target.value,
                                  });
                                  setResolutionOverride(null);
                                }}
                                className="w-32 rounded-lg border border-slate-300 px-2 py-1.5"
                              />
                            </label>
                          ))}
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                            <input
                              placeholder="اسم الشريك الجديد (اختياري)"
                              value={newCapitalPartnerName}
                              onChange={(e) => {
                                setNewCapitalPartnerName(e.target.value);
                                setResolutionOverride(null);
                              }}
                              className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                            />
                            <input
                              placeholder="رقم الهوية / الجواز"
                              value={newCapitalPartnerId}
                              onChange={(e) => {
                                setNewCapitalPartnerId(e.target.value);
                                const parsed = !isForeignNationality(newCapitalPartnerNationality)
                                  ? parseEgyptianNationalId(e.target.value)
                                  : null;
                                if (parsed) setNewCapitalPartnerGender(parsed.gender);
                                setResolutionOverride(null);
                              }}
                              className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                            />
                            <input
                              type="number"
                              min={0}
                              placeholder="عدد الحصص/الأسهم"
                              value={newCapitalPartnerShares}
                              onChange={(e) => {
                                setNewCapitalPartnerShares(e.target.value);
                                setResolutionOverride(null);
                              }}
                              className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {selectedPresets.includes("share_transfer") && (
                    <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:grid-cols-2">
                      <label className="inline-flex w-fit cursor-pointer items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-50 sm:col-span-2">
                        {attachmentScanTarget === "buyer" ? (
                          <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Upload className="h-3.5 w-3.5" />
                        )}
                        <span>مسح بطاقة/جواز المتنازل إليه (OCR)</span>
                        <input
                          type="file"
                          accept="image/*,application/pdf"
                          disabled={attachmentScanTarget !== null}
                          className="sr-only"
                          onChange={(event) => {
                            const file = event.currentTarget.files?.[0];
                            event.currentTarget.value = "";
                            if (file) void scanAttachment(file, "id_card", "buyer");
                          }}
                        />
                      </label>
                      <label className="text-xs font-bold text-slate-700">
                        الشريك المتنازل
                        <select
                          value={transferSellerId}
                          onChange={(e) =>
                            updateTransferValues({ transferSellerId: e.target.value })
                          }
                          className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                        >
                          {registeredPartners.map((partner) => (
                            <option key={partner.id} value={partner.id}>
                              {partner.full_name} — {formatEGP(partner.shares)} حصة
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="text-xs font-bold text-slate-700">
                        عدد الحصص المتنازل عنها
                        <input
                          type="number"
                          min={1}
                          max={
                            registeredPartners.find((partner) => partner.id === transferSellerId)
                              ?.shares || 1
                          }
                          value={transferredShares}
                          onChange={(e) =>
                            updateTransferValues({ transferredShares: e.target.value })
                          }
                          className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                        />
                      </label>
                      <label className="text-xs font-bold text-slate-700">
                        اسم المشتري / الشريك الجديد
                        <input
                          value={buyerName}
                          onChange={(e) => updateTransferValues({ buyerName: e.target.value })}
                          className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                        />
                      </label>
                      <label className="text-xs font-bold text-slate-700">
                        رقم الهوية / الجواز
                        <input
                          value={buyerId}
                          onChange={(e) => updateTransferValues({ buyerId: e.target.value })}
                          className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                        />
                      </label>
                      <label className="text-xs font-bold text-slate-700">
                        الجنسية
                        <input
                          value={buyerNationality}
                          onChange={(e) =>
                            updateTransferValues({ buyerNationality: e.target.value })
                          }
                          className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                        />
                      </label>
                      <label className="text-xs font-bold text-slate-700">
                        النوع
                        <select
                          disabled={
                            !isForeignNationality(buyerNationality) &&
                            Boolean(parseEgyptianNationalId(buyerId))
                          }
                          value={buyerGender}
                          onChange={(e) =>
                            updateTransferValues({
                              buyerGender: e.target.value as AssemblyPresetValues["buyerGender"],
                            })
                          }
                          className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-100"
                        >
                          <option value="male">ذكر</option>
                          <option value="female">أنثى</option>
                        </select>
                      </label>
                    </div>
                  )}

                  {/* Additional Options */}
                  <div className="flex flex-wrap gap-2.5 border-t border-slate-100 pt-3 text-xs font-bold">
                    <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                      <input
                        type="checkbox"
                        checked={modifyAuditor}
                        onChange={(e) => setModifyAuditor(e.target.checked)}
                      />
                      <span>مراقب الحسابات (مادة {company.article_mapping.auditor})</span>
                    </label>
                    {(company.company_type === "jsc" ||
                      company.company_type === "llc" ||
                      company.company_type === "opc") && (
                      <label className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-blue-900">
                        <input
                          type="checkbox"
                          checked={hasInKindShares}
                          onChange={(e) => setHasInKindShares(e.target.checked)}
                        />
                        <span>حصة عينية (قرار 457 وسجل 567 لسنة 2026)</span>
                      </label>
                    )}
                    {!selectedPresets.includes("share_transfer") && (
                      <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                        <input
                          type="checkbox"
                          checked={modifyShares}
                          onChange={(e) => setModifyShares(e.target.checked)}
                        />
                        <span>تعديل هيكل الشركاء يدوياً (مادة {company.article_mapping.capital})</span>
                      </label>
                    )}
                  </div>

                  {modifyAuditor && (
                    <input
                      placeholder="مراقب الحسابات الجديد وعنوانه"
                      value={newAuditor}
                      onChange={(e) => setNewAuditor(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  )}

                  {modifyShares && !selectedPresets.includes("share_transfer") && (
                    <div className="space-y-3 border-t border-slate-100 pt-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-extrabold text-slate-900">
                          هيكل الشركاء الجديد (الإجمالي المطلوب: {company.total_shares})
                        </h3>
                        <button
                          type="button"
                          onClick={() =>
                            setNewPartners([
                              ...newPartners,
                              {
                                id: `np-${Date.now()}`,
                                partner_type: "natural",
                                partner_role_type: "partner",
                                full_name: "",
                                gender: "male",
                                nationality: "مصري",
                                is_foreign: false,
                                id_number: "",
                                address: "القاهرة",
                                shares: 0,
                                percentage: 0,
                                is_manager: false,
                                has_full_authority: false,
                                authority_type: "sole",
                              },
                            ])
                          }
                          className="flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>إضافة شريك</span>
                        </button>
                      </div>
                      {newPartners.map((p, idx) => (
                        <div
                          key={p.id}
                          className="grid grid-cols-1 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs md:grid-cols-4"
                        >
                          <input
                            placeholder="الاسم"
                            value={p.full_name}
                            onChange={(e) => {
                              const n = [...newPartners];
                              n[idx] = { ...n[idx], full_name: e.target.value };
                              setNewPartners(n);
                            }}
                            className="rounded-lg border bg-white px-2 py-1.5"
                          />
                          <input
                            placeholder="الجنسية"
                            value={p.nationality}
                            onChange={(e) => {
                              const n = [...newPartners];
                              n[idx] = { ...n[idx], nationality: e.target.value };
                              setNewPartners(n);
                            }}
                            className="rounded-lg border bg-white px-2 py-1.5"
                          />
                          <input
                            type="number"
                            placeholder="الحصص"
                            value={p.shares}
                            onChange={(e) => {
                              const n = [...newPartners];
                              n[idx] = { ...n[idx], shares: Number(e.target.value) };
                              setNewPartners(n);
                            }}
                            className="rounded-lg border bg-white px-2 py-1.5 font-bold"
                          />
                          <div className="flex items-center justify-between gap-2">
                            <label className="inline-flex items-center gap-1 font-bold">
                              <input
                                type="checkbox"
                                checked={p.is_manager}
                                onChange={(e) => {
                                  const n = [...newPartners];
                                  n[idx] = { ...n[idx], is_manager: e.target.checked };
                                  setNewPartners(n);
                                }}
                              />
                              <span>مدير</span>
                            </label>
                            {newPartners.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setNewPartners(newPartners.filter((_, i) => i !== idx))
                                }
                                className="text-rose-600"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {minorNames.length > 0 && (
                    <p
                      role="alert"
                      className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-bold leading-relaxed text-amber-950"
                    >
                      تنبيه قانوني: السن أقل من 21 عاماً (قاصر) — يلزم إذن المحكمة وبيانات الولي/الوصي
                      ({minorNames.join("، ")}).
                    </p>
                  )}
                </>
              )}

              <div className="flex items-center justify-between border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setActiveStep(1)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  <ChevronRight className="h-4 w-4" />
                  <span>السابق</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveStep(3)}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-blue-700 to-indigo-700 px-5 py-2.5 text-xs font-extrabold text-white shadow-sm hover:from-blue-600 hover:to-indigo-600"
                >
                  <span>التالي: {stepTitles[2]}</span>
                  <ChevronLeft className="h-4 w-4" />
                </button>
              </div>
            </section>
          )}

          {/* STEP 3: Attendance, Meeting Details & Quorum */}
          {activeStep === 3 && (
            <section className="space-y-5 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
              <header className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-extrabold text-blue-700">المرحلة 3 من 4</p>
                  <h2 className="mt-1 text-base font-extrabold text-slate-900">
                    {isOpc ? "تفاصيل قرار مالك الشركة" : "تفاصيل الانعقاد والحضور والنصاب"}
                  </h2>
                </div>
                <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-blue-800">
                  تعبئة تلقائية — قابل للتعديل
                </span>
              </header>

              <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    {isOpc ? "تاريخ القرار" : "تاريخ الانعقاد"}
                  </label>
                  <input
                    type="date"
                    value={assemblyDate}
                    onBlur={() => {
                      if (!assemblyDate) setAssemblyDate(getTodayDate());
                    }}
                    onChange={(e) => setAssemblyDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>

                {!isOpc && (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-700">
                        وقت الاجتماع
                      </label>
                      <input
                        type="time"
                        value={assemblyTime}
                        onBlur={() => {
                          if (!assemblyTime) setAssemblyTime("12:00");
                        }}
                        onChange={(e) => setAssemblyTime(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    {isMeetingCompany && !fullCapitalAttendance && (
                      <div>
                        <label className="mb-1 block text-xs font-bold text-slate-700">
                          تاريخ توجيه الدعوات
                        </label>
                        <input
                          type="date"
                          value={invitationDate}
                          onChange={(e) => setInvitationDate(e.target.value)}
                          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                        />
                      </div>
                    )}
                    {activeCompany.company_type === "jsc" && (
                      <div>
                        <label className="mb-1 block text-xs font-bold text-slate-700">
                          نوع الاجتماع
                        </label>
                        <select
                          value={meetingNumber}
                          onChange={(e) => setMeetingNumber(Number(e.target.value) as 1 | 2)}
                          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                        >
                          <option value={1}>الاجتماع الأول</option>
                          <option value={2}>الاجتماع الثاني</option>
                        </select>
                      </div>
                    )}

                    <div className="space-y-2 md:col-span-2">
                      <label className="block text-xs font-bold text-slate-700">
                        مكان انعقاد الاجتماع
                      </label>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          aria-pressed={locationType === "company"}
                          onClick={() => {
                            setLocationType("company");
                            setMeetingLocation(company.address || "");
                          }}
                          className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                            locationType === "company"
                              ? "bg-blue-100 text-blue-800"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          مقر الشركة الرئيسي
                        </button>
                        <button
                          type="button"
                          disabled={!firmAddress}
                          aria-pressed={locationType === "firm"}
                          onClick={() => {
                            setLocationType("firm");
                            setMeetingLocation(firmAddress);
                          }}
                          className={`rounded-lg px-3 py-1.5 text-xs font-bold disabled:opacity-50 ${
                            locationType === "firm"
                              ? "bg-blue-100 text-blue-800"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          مقر مكتب المحاماة
                        </button>
                      </div>
                      <input
                        value={meetingLocation}
                        onChange={(e) => setMeetingLocation(e.target.value)}
                        placeholder="عنوان مكان انعقاد الاجتماع"
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-700">
                        رئيس الاجتماع
                      </label>
                      <select
                        value={callingManagerId}
                        onChange={(e) => setCallingManagerId(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      >
                        {registeredPartners.map((partner) => (
                          <option key={partner.id} value={partner.id}>
                            {partner.full_name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-700">أمين السر</label>
                      <input
                        value={secretary}
                        onChange={(e) => setSecretary(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-700">
                        فارز الأصوات الأول
                      </label>
                      <input
                        value={teller1}
                        onChange={(e) => setTeller1(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-700">
                        فارز الأصوات الثاني
                      </label>
                      <input
                        value={teller2}
                        onChange={(e) => setTeller2(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>

                    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 md:col-span-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-bold text-slate-700">
                          الحضور: {attendingPct}% ({attendingPartners.length} من{" "}
                          {registeredPartners.length})
                        </p>
                        {registeredPartners.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              const nextIds =
                                attendingPartnerIds.length === registeredPartners.length
                                  ? []
                                  : registeredPartners.map((partner) => partner.id);
                              setAttendingPartnerIds(nextIds);
                              setApprovingPartnerIds(nextIds);
                            }}
                            className="text-xs font-bold text-blue-700 hover:underline"
                          >
                            {attendingPartnerIds.length === registeredPartners.length
                              ? "إلغاء تحديد الجميع"
                              : "تحديد الجميع"}
                          </button>
                        )}
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-200">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            quorumMet
                              ? "bg-emerald-500"
                              : quorumIssue?.level === "error"
                                ? "bg-rose-500"
                                : "bg-amber-500"
                          }`}
                          style={{ width: `${Math.min(100, attendingPct)}%` }}
                        />
                      </div>
                      <p className="text-[11px] leading-5 text-slate-500">
                        {activeCompany.company_type === "llc"
                          ? "النصاب يتطلب حضور أغلبية الشركاء عدداً، على أن يمثل الحضور 75% على الأقل من رأس المال."
                          : `الحد القانوني للحضور: ${quorumTarget}% من الأسهم للاجتماع ${
                              meetingNumber === 1 ? "الأول" : "الثاني"
                            }.`}
                      </p>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {baseEffectiveNewPartners.map((partner) => (
                          <label
                            key={partner.id}
                            className="flex min-w-0 items-center gap-2 rounded-lg bg-white px-2.5 py-2 text-xs text-slate-700"
                          >
                            <input
                              type="checkbox"
                              checked={attendingPartnerIds.includes(partner.id)}
                              onChange={(event) => {
                                if (event.target.checked) {
                                  setAttendingPartnerIds((current) => [...current, partner.id]);
                                  setApprovingPartnerIds((current) =>
                                    current.includes(partner.id) ? current : [...current, partner.id],
                                  );
                                } else {
                                  setAttendingPartnerIds((current) =>
                                    current.filter((id) => id !== partner.id),
                                  );
                                  setApprovingPartnerIds((current) =>
                                    current.filter((id) => id !== partner.id),
                                  );
                                }
                              }}
                            />
                            <span className="truncate">{partner.full_name}</span>
                          </label>
                        ))}
                      </div>
                      {attendingPartners.length > 0 && (
                        <div className="border-t border-slate-200 pt-2">
                          <p className="mb-2 text-xs font-bold text-slate-700">
                            الموافقون: {approvalPct}% ({approvingPartners.length} شريك/مساهم)
                          </p>
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            {attendingPartners.map((partner) => (
                              <label
                                key={partner.id}
                                className="flex min-w-0 items-center gap-2 rounded-lg bg-white px-2.5 py-2 text-xs text-slate-700"
                              >
                                <input
                                  type="checkbox"
                                  checked={approvingPartnerIds.includes(partner.id)}
                                  onChange={(event) =>
                                    setApprovingPartnerIds((current) =>
                                      event.target.checked
                                        ? [...current, partner.id]
                                        : current.filter((id) => id !== partner.id),
                                    )
                                  }
                                />
                                <span className="truncate">{partner.full_name} — موافق</span>
                              </label>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </>
                )}

                {isOpc && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 md:col-span-2">
                    <div className="flex items-center gap-2 text-sm font-extrabold text-emerald-900">
                      <ShieldCheck className="h-4 w-4" /> وضع مالك واحد
                    </div>
                    <p className="mt-1 text-xs leading-5 text-emerald-800">
                      يُعدّ القرار باسم مالك الشركة؛ لا تنطبق قائمة حضور الجمعية أو نسبة النصاب الجماعي.
                    </p>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-4 pt-1 text-xs font-bold text-slate-700">
                {waiver100 && (
                  <p className="w-full rounded-lg bg-emerald-50 p-2.5 text-emerald-800">
                    حضور كامل رأس المال يفعّل تلقائياً: {waiverClause}
                  </p>
                )}
                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={includeIncorpPack}
                    onChange={(e) => setIncludeIncorpPack(e.target.checked)}
                  />
                  <span>تضمين صيغة التوكيل + قائمة مراجعة GAFI</span>
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2 text-rose-700">
                  <input
                    type="checkbox"
                    checked={blankMode}
                    onChange={(e) => setBlankMode(e.target.checked)}
                  />
                  <span>نسخة فارغة (***)</span>
                </label>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setActiveStep(2)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  <ChevronRight className="h-4 w-4" />
                  <span>السابق</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveStep(4)}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-blue-700 to-indigo-700 px-5 py-2.5 text-xs font-extrabold text-white shadow-sm hover:from-blue-600 hover:to-indigo-600"
                >
                  <span>التالي: {stepTitles[3]}</span>
                  <ChevronLeft className="h-4 w-4" />
                </button>
              </div>
            </section>
          )}

          {/* STEP 4: Review, Clause Editor, Confirmation & Generate */}
          {activeStep === 4 && (
            <section className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
              <header>
                <p className="text-xs font-extrabold text-blue-700">المرحلة 4 من 4</p>
                <h2 className="mt-1 text-base font-extrabold text-slate-900">
                  المعاينة القانونية وتخصيص المواد وتوليد حزمة Word
                </h2>
              </header>

              {(selectedPresets.includes("capital_increase") ||
                selectedPresets.includes("share_transfer")) && (
                <div className="rounded-xl border border-slate-200 bg-white p-3.5">
                  <h3 className="mb-3 text-sm font-extrabold text-slate-900">
                    جدول هيكل رأس المال قبل وبعد التعديل
                  </h3>
                  {capTableResult?.error && (
                    <p role="alert" className="mb-2 text-xs font-bold text-rose-700">
                      {capTableResult.error}
                    </p>
                  )}
                  <div className="space-y-4">
                    <CapTablePreview
                      title={`توزيع ${
                        getLegalFormTerminology(company.company_type, company.target_transformed_type)
                          .equityUnitPlural === "أسهم"
                          ? "الأسهم"
                          : "الحصص"
                      } قبل التعديل`}
                      rows={buildCapTableRows(
                        registeredPartners.map((partner) => ({
                          id: partner.id,
                          name: partner.full_name,
                          shares: partner.shares,
                        })),
                        company.share_value,
                      )}
                    />
                    {capTableResult && !capTableResult.error && (
                      <CapTablePreview
                        title={`توزيع ${
                          getLegalFormTerminology(
                            company.company_type,
                            company.target_transformed_type,
                          ).equityUnitPlural === "أسهم"
                            ? "الأسهم"
                            : "الحصص"
                        } بعد التعديل`}
                        rows={capTableResult.afterCapTable}
                      />
                    )}
                  </div>
                </div>
              )}

              {(selectedPresets.length > 0 || isOpc || waiver100) && (
                <div className="space-y-2 rounded-xl border border-blue-200 bg-blue-50/40 p-3.5">
                  <label className="block text-xs font-extrabold text-slate-900">
                    معاينة نص القرارات القانونية (قابل للتعديل)
                  </label>
                  <textarea
                    rows={Math.min(14, Math.max(5, resolutionText.split("\n").length))}
                    value={resolutionText}
                    onChange={(e) => setResolutionOverride(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm leading-7"
                  />
                  {presetInputErrors.map((message) => (
                    <p key={message} role="alert" className="text-xs font-bold text-rose-700">
                      {message}
                    </p>
                  ))}
                </div>
              )}

              {assemblyType === "extraordinary" && (
                <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-extrabold text-slate-900">
                      تعديل «المادة قبل التعديل / بعد التعديل» (اختياري)
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowCustomClauses((v) => !v)}
                      className="text-xs font-bold text-blue-700 hover:underline"
                    >
                      {showCustomClauses ? "إخفاء المحرر" : "فتح محرر المواد"}
                    </button>
                  </div>
                  {showCustomClauses && (
                    <div className="space-y-3">
                      {[
                        {
                          key: String(company.article_mapping.name),
                          label: `المادة (${company.article_mapping.name}) - الاسم`,
                        },
                        {
                          key: String(company.article_mapping.purpose),
                          label: `المادة (${company.article_mapping.purpose}) - الغرض`,
                        },
                        {
                          key: String(company.article_mapping.capital),
                          label: `المادة (${company.article_mapping.capital}) - رأس المال/الحصص`,
                        },
                        {
                          key: String(company.article_mapping.management_appointment),
                          label: `المادة (${company.article_mapping.management_appointment}) - الإدارة`,
                        },
                        {
                          key: String(company.article_mapping.management_powers),
                          label: `المادة (${company.article_mapping.management_powers}) - الصلاحيات`,
                        },
                        {
                          key: String(company.article_mapping.auditor),
                          label: `المادة (${company.article_mapping.auditor}) - مراقب الحسابات`,
                        },
                      ].map((artItem) => (
                        <div
                          key={artItem.key}
                          className="space-y-2 rounded-xl border border-slate-200 bg-white p-3"
                        >
                          <p className="text-xs font-bold text-slate-800">{artItem.label}</p>
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            <textarea
                              rows={2}
                              value={customClauses[artItem.key]?.before || ""}
                              onChange={(e) =>
                                setCustomClauses((prev) => ({
                                  ...prev,
                                  [artItem.key]: {
                                    before: e.target.value,
                                    after: prev[artItem.key]?.after || "",
                                  },
                                }))
                              }
                              placeholder="النص قبل التعديل (تلقائي إذا تُرك فارغاً)"
                              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                            />
                            <textarea
                              rows={2}
                              value={customClauses[artItem.key]?.after || ""}
                              onChange={(e) =>
                                setCustomClauses((prev) => ({
                                  ...prev,
                                  [artItem.key]: {
                                    before: prev[artItem.key]?.before || "",
                                    after: e.target.value,
                                  },
                                }))
                              }
                              placeholder="النص بعد التعديل (تلقائي إذا تُرك فارغاً)"
                              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <GafiChecklist items={gafiChecklistItems} />

              <div className="space-y-2 rounded-2xl border border-amber-300 bg-amber-50 p-4">
                <p className="text-[11px] leading-5 text-amber-900">
                  تنبيه بشري إلزامي: قد تتأثر القراءة الآلية للمستندات بالأختام أو خط اليد؛ راجع
                  الأرقام والأسماء والصفة القانونية قبل الاعتماد.
                </p>
                <label className="flex cursor-pointer items-start gap-2">
                  <input
                    type="checkbox"
                    checked={userConfirmed}
                    onChange={(e) => setUserConfirmed(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span className="text-xs font-extrabold text-slate-900">
                    أقر بأنني راجعت كافة البيانات والصياغات القانونية وأتحمل مسئوليتها الكاملة *
                  </span>
                </label>
              </div>

              {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-bold text-rose-700">
                  {error}
                </div>
              )}

              {generatedDocId ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
                  <div className="flex items-center gap-2 text-sm font-bold text-emerald-800">
                    <CheckCircle2 className="h-5 w-5" />
                    <span>تم توليد وتشفير كافة مستندات الملف بنجاح!</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-extrabold text-slate-800 hover:bg-slate-50"
                    >
                      طباعة / PDF
                    </button>
                    <a
                      href={`/api/documents/download/${generatedDocId}`}
                      className="flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-emerald-700"
                    >
                      <Download className="h-4 w-4" />
                      <span>تحميل الحزمة المشفرة (.ZIP)</span>
                    </a>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => setActiveStep(3)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    <ChevronRight className="h-4 w-4" />
                    <span>السابق</span>
                  </button>
                  <button
                    type="button"
                    disabled={
                      loading || !liveReport.isValid || presetInputErrors.length > 0 || !userConfirmed
                    }
                    onClick={handleGenerate}
                    className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-blue-700 to-indigo-700 px-6 py-3 text-sm font-extrabold text-white shadow-md shadow-blue-700/20 hover:from-blue-600 hover:to-indigo-600 disabled:opacity-50"
                  >
                    <FileArchive className="h-4 w-4" />
                    <span>
                      {loading ? "جاري التوليد والتشفير..." : "توليد وتشفير حزمة Word (.ZIP)"}
                    </span>
                  </button>
                </div>
              )}
            </section>
          )}
        </div>

        {/* Clean Concise Right Sticky Compliance Panel */}
        <aside className="lg:col-span-4">
          <div className="max-h-[calc(100vh-3rem)] space-y-4 overflow-y-auto rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm lg:sticky lg:top-6">
            <section className="space-y-3 border-b border-slate-100 pb-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-slate-500">الشركة المختارة</p>
                  <p className="mt-1 truncate text-sm font-extrabold text-slate-900">
                    {activeCompany.name_ar}
                  </p>
                  <span className="mt-1 inline-flex rounded-full bg-blue-50 px-2.5 py-0.5 text-[10px] font-bold text-blue-700">
                    {COMPANY_TYPE_LABELS[activeCompany.company_type]}
                  </span>
                </div>
                <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-extrabold text-slate-700">
                  {assemblyType === "ordinary" ? "جمعية عادية" : `${activeAmendmentCount} تعديل`}
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-slate-600">حالة النصاب</p>
                <span
                  className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold ${
                    isOpc
                      ? "bg-blue-100 text-blue-800"
                      : quorumMet
                        ? "bg-emerald-100 text-emerald-800"
                        : quorumIssue?.level === "error"
                          ? "bg-rose-100 text-rose-800"
                          : "bg-amber-100 text-amber-900"
                  }`}
                >
                  {isOpc ? "مالك واحد" : quorumMet ? "مستوفى ✓" : "يحتاج مراجعة"}
                </span>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                <p className="font-extrabold text-slate-800">
                  مستندات الحزمة المشمولة ({displayedGafiSupplementalFiles.length} ملفاً إضافياً)
                </p>
                {!hasDisplayedManagerAcceptance && (
                  <p className="mt-1 text-[11px] text-slate-500">
                    • بدون إقرار تعيين مدير لعدم وجود مدير جديد
                  </p>
                )}
                {!hasDisplayedForeignSheet && (
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    • بدون استعلام أمني لعدم وجود جنسية أجنبية
                  </p>
                )}
              </div>
            </section>

            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
                <ShieldCheck className="h-5 w-5 text-blue-700" />
                <span>الفحص القانوني الفوري</span>
              </h3>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                  liveReport.isValid ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"
                }`}
              >
                {liveReport.isValid ? "جاهز" : `${liveReport.errorsCount} أخطاء`}
              </span>
            </div>

            <div className="space-y-2.5">
              {liveReport.issues.map((issue, idx) => (
                <div
                  key={idx}
                  className={`rounded-xl border p-3 text-xs ${
                    issue.level === "error"
                      ? "border-rose-200 bg-rose-50 text-rose-900"
                      : issue.level === "warning"
                        ? "border-amber-200 bg-amber-50 text-amber-900"
                        : "border-blue-200 bg-blue-50 text-blue-900"
                  }`}
                >
                  <p className="flex items-center gap-1.5 font-bold">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    <span>{issue.title}</span>
                  </p>
                  <p className="mt-1 leading-relaxed opacity-90">{issue.message}</p>
                  {issue.legal_reference && (
                    <p className="mt-1 text-[11px] font-bold opacity-75">
                      السند: {issue.legal_reference}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>

      {/* Mobile Bottom Action Bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-3 border-t border-slate-200 bg-white/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(15,23,42,0.08)] backdrop-blur lg:hidden">
        <div className="min-w-0">
          <p className="truncate text-xs font-extrabold text-slate-900">{activeCompany.name_ar}</p>
          <p className="text-[10px] font-bold text-slate-500">
            المرحلة {activeStep}/4 · {quorumMet || isOpc ? "النصاب سليم" : "راجع النصاب"}
          </p>
        </div>
        {generatedDocId ? (
          <a
            href={`/api/documents/download/${generatedDocId}`}
            className="shrink-0 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-extrabold text-white"
          >
            تحميل ZIP
          </a>
        ) : activeStep < 4 ? (
          <button
            type="button"
            onClick={() => setActiveStep((s) => Math.min(4, s + 1) as 1 | 2 | 3 | 4)}
            className="shrink-0 rounded-xl bg-blue-700 px-4 py-2.5 text-xs font-extrabold text-white"
          >
            التالي ←
          </button>
        ) : (
          <button
            type="button"
            disabled={loading || !liveReport.isValid || presetInputErrors.length > 0 || !userConfirmed}
            onClick={handleGenerate}
            className="shrink-0 rounded-xl bg-blue-700 px-4 py-2.5 text-xs font-extrabold text-white disabled:opacity-50"
          >
            {loading ? "جارٍ التوليد..." : "توليد الحزمة"}
          </button>
        )}
      </div>
    </div>
  );
}
