"use client";

import { useState } from "react";
import {
  AlertTriangle,
  ArrowLeftRight,
  BadgeCheck,
  Building2,
  CheckCircle2,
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
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
        يرجى إضافة شركة واحدة على الأقل قبل إنشاء جمعية أو تعديل قانوني.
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

  return (
    <div dir="rtl">
      <nav aria-label="مراحل إنشاء الجمعية" className="sticky top-14 z-20 mb-5 flex gap-2 overflow-x-auto rounded-2xl border border-slate-200/80 bg-white/95 p-2 shadow-sm backdrop-blur lg:top-0">
        {[
          ["assembly-stage-1", "1. الشركة والأمر السريع"],
          ["assembly-stage-2", "2. التعديلات"],
          ["assembly-stage-3", "3. الانعقاد والنصاب"],
          ["assembly-stage-4", "4. المعاينة والحزمة"],
        ].map(([id, label]) => (
          <a key={id} href={`#${id}`} className="shrink-0 rounded-xl px-3 py-2 text-xs font-bold text-slate-600 transition hover:bg-amber-50 hover:text-slate-900">
            {label}
          </a>
        ))}
      </nav>
      <div className="grid grid-cols-1 gap-6 pb-20 lg:grid-cols-12 lg:pb-0">
      <div className="lg:col-span-7 space-y-5">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold text-slate-900">نوع الجمعية العامة</h2>
            <span className="text-[11px] font-bold text-slate-500">اختر عادية (سنوية) أو غير عادية (تعديلات عقد)</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setAssemblyType("extraordinary")}
              className={`p-3 rounded-xl border text-right transition ${
                assemblyType === "extraordinary"
                  ? "border-amber-500 bg-amber-50 text-slate-900"
                  : "border-slate-200 bg-slate-50 text-slate-700"
              }`}
            >
              <p className="text-xs font-extrabold">جمعية عامة غير عادية (تعديلات العقد)</p>
              <p className="text-[11px] text-slate-600 mt-0.5">تعديل الاسم، الغرض، الحصص، رأس المال، المديرين، المقر أو المراقب</p>
            </button>
            <button
              type="button"
              onClick={() => setAssemblyType("ordinary")}
              className={`p-3 rounded-xl border text-right transition ${
                assemblyType === "ordinary"
                  ? "border-emerald-600 bg-emerald-50 text-emerald-950"
                  : "border-slate-200 bg-slate-50 text-slate-700"
              }`}
            >
              <p className="text-xs font-extrabold">جمعية عامة عادية (سنوية — قرار 270/2023)</p>
              <p className="text-[11px] text-slate-600 mt-0.5">اعتماد القوائم المالية، إبراء الذمة، الأرباح، ومراقب الحسابات (مهلة 21 يوماً)</p>
            </button>
          </div>
          {assemblyType === "ordinary" && (
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <label className="text-xs font-bold text-slate-700">
                السنة المالية محل الاعتماد:
                <input
                  type="text"
                  value={fiscalYear}
                  onChange={(e) => setFiscalYear(e.target.value)}
                  dir="ltr"
                  className="mr-2 w-28 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs bg-white"
                />
              </label>
              <span className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1">
                تنبيه م 203 لائحة: دعوة الجمعية العادية قبل الانعقاد بـ 21 يوماً على الأقل (أو حضور 100%).
              </span>
            </div>
          )}
        </section>

        <section id="assembly-stage-1" className="rounded-2xl border border-violet-200 bg-gradient-to-l from-violet-50 to-white p-5 shadow-sm" aria-labelledby="quick-command-title">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-violet-700" aria-hidden="true" />
            <h2 id="quick-command-title" className="text-sm font-extrabold text-slate-900">
              شريط الأمر السريع (مساعد التعبئة الذكي)
            </h2>
          </div>
          <p className="mt-1 text-xs leading-5 text-slate-600">
            اكتب التعديل المطلوب وسيتم تعبئة الخانات المناسبة فقط، مع بقاء الصياغة القانونية ثابتة ومعتمدة.
          </p>
          <textarea
            value={quickCommand}
            onChange={(event) => setQuickCommand(event.target.value)}
            rows={2}
            maxLength={2000}
            placeholder="مثال: زوّد رأس المال لنص مليون جنيه وغيّر المقر لمدينة نصر"
            className="mt-3 w-full rounded-xl border border-violet-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100"
          />
          <div className="mt-2 flex flex-wrap gap-2" aria-label="أمثلة للأمر السريع">
            <button type="button" onClick={() => setQuickCommand("زوّد رأس المال إلى 500 ألف جنيه مع توزيع الزيادة حسب نسب الشركاء الحالية")} className="rounded-full border border-violet-200 bg-white px-3 py-1.5 text-[11px] font-bold text-violet-800 transition hover:bg-violet-100">
              زيادة رأس المال
            </button>
            <button type="button" onClick={() => setQuickCommand("غيّر مقر الشركة إلى مدينة نصر - القاهرة")} className="rounded-full border border-violet-200 bg-white px-3 py-1.5 text-[11px] font-bold text-violet-800 transition hover:bg-violet-100">
              تغيير المقر
            </button>
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={fillFromQuickCommand}
              disabled={parsingQuickCommand}
              className="inline-flex items-center gap-2 rounded-xl bg-violet-700 px-4 py-2 text-xs font-extrabold text-white transition-colors hover:bg-violet-800 disabled:cursor-wait disabled:opacity-60"
            >
              {parsingQuickCommand
                ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                : <Sparkles className="h-4 w-4" aria-hidden="true" />}
              تعبئة الخانات تلقائياً
            </button>
            <span className="text-[11px] text-slate-500">ستتم مراجعة البيانات قبل توليد الملفات.</span>
          </div>
          {quickCommandError && <p role="alert" className="mt-2 text-xs font-bold text-rose-700">{quickCommandError}</p>}
          {attachmentScanError && <p role="alert" className="mt-2 text-xs font-bold text-rose-700">{attachmentScanError}</p>}
          {showAutoFillNotice && (
            <p role="status" className="mt-3 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-bold leading-relaxed text-amber-900">
              تمت تعبئة الخانات آلياً من الأمر السريع — يرجى مراجعة الأرقام والأسماء بدقة قبل توليد الملفات
            </p>
          )}
        </section>
        {isCommercialRegisterOver90Days(activeCompany.register_date) ? (
          <div role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm font-bold leading-6 text-amber-900">
            {COMMERCIAL_REGISTER_WARNING}
          </div>
        ) : activeCompany.register_date ? (
          <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-bold text-emerald-800">
            مستخرج السجل التجاري ضمن مدة 90 يوماً من تاريخ إصداره.
          </div>
        ) : (
          <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-bold text-amber-900">
            تاريخ مستخرج السجل التجاري غير مسجل؛ حدّث بيانات الشركة للتحقق من مدة 90 يوماً.
          </div>
        )}
        <div id="assembly-company" className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm space-y-4">
          <h2 className="text-sm font-extrabold text-slate-900">
            {isOpc ? "المرحلة 1: اختيار الشركة والأمر السريع — قرار مالك الشركة" : "المرحلة 1: اختيار الشركة والأمر السريع"}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-slate-600 mb-1">الشركة / الكيان القانوني</label>
              <select value={selectedId} onChange={(e) => handleSelectCompany(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name_ar} — {COMPANY_TYPE_LABELS[c.company_type]}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
              <h3 className="text-xs font-extrabold text-slate-800">
                {isOpc ? "المرحلة 3: تفاصيل قرار مالك الشركة" : "المرحلة 3: تفاصيل الانعقاد والحضور والنصاب"}
              </h3>
              <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-blue-800">تعبئة تلقائية — قابل للتعديل</span>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">{isOpc ? "تاريخ القرار" : "تاريخ الانعقاد"}</label>
              <input type="date" value={assemblyDate} onBlur={() => { if (!assemblyDate) setAssemblyDate(getTodayDate()); }} onChange={(e) => setAssemblyDate(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            {!isOpc && (
              <>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">وقت الاجتماع</label>
                  <input type="time" value={assemblyTime} onBlur={() => { if (!assemblyTime) setAssemblyTime("12:00"); }} onChange={(e) => setAssemblyTime(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
                </div>
                {isMeetingCompany && !fullCapitalAttendance && (
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">تاريخ توجيه الدعوات</label>
                    <input type="date" value={invitationDate} onChange={(e) => setInvitationDate(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
                  </div>
                )}
                {activeCompany.company_type === "jsc" && (
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">نوع الاجتماع</label>
                    <select value={meetingNumber} onChange={(e) => setMeetingNumber(Number(e.target.value) as 1 | 2)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
                      <option value={1}>الاجتماع الأول</option>
                      <option value={2}>الاجتماع الثاني</option>
                    </select>
                  </div>
                )}
                <div className="md:col-span-2 space-y-2">
                  <label className="block text-xs font-bold text-slate-600">مكان انعقاد الاجتماع</label>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" aria-pressed={locationType === "company"} onClick={() => { setLocationType("company"); setMeetingLocation(company.address || ""); }} className={`rounded-lg px-3 py-1.5 text-xs font-bold ${locationType === "company" ? "bg-amber-100 text-amber-900" : "bg-slate-100 text-slate-600"}`}>
                      مقر الشركة الرئيسي
                    </button>
                    <button type="button" disabled={!firmAddress} aria-pressed={locationType === "firm"} onClick={() => { setLocationType("firm"); setMeetingLocation(firmAddress); }} className={`rounded-lg px-3 py-1.5 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-50 ${locationType === "firm" ? "bg-amber-100 text-amber-900" : "bg-slate-100 text-slate-600"}`}>
                      مقر مكتب المحاماة
                    </button>
                  </div>
                  <input value={meetingLocation} onChange={(e) => setMeetingLocation(e.target.value)} placeholder="عنوان مكان انعقاد الاجتماع" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">رئيس الاجتماع</label>
                  <select value={callingManagerId} onChange={(e) => setCallingManagerId(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">
                    {registeredPartners.map((partner) => <option key={partner.id} value={partner.id}>{partner.full_name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">أمين السر</label>
                  <input value={secretary} onChange={(e) => setSecretary(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">فارز الأصوات الأول</label>
                  <input value={teller1} onChange={(e) => setTeller1(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">فارز الأصوات الثاني</label>
                  <input value={teller2} onChange={(e) => setTeller2(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
                </div>
                <div id="assembly-stage-3" className="md:col-span-2 rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-slate-700">الحضور: {attendingPct}% ({attendingPartners.length} من {registeredPartners.length})</p>
                    {registeredPartners.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          const nextIds = attendingPartnerIds.length === registeredPartners.length
                            ? []
                            : registeredPartners.map((partner) => partner.id);
                          setAttendingPartnerIds(nextIds);
                          setApprovingPartnerIds(nextIds);
                        }}
                        className="text-xs font-bold text-amber-700 hover:underline"
                      >
                        {attendingPartnerIds.length === registeredPartners.length ? "إلغاء تحديد الجميع" : "تحديد الجميع"}
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-slate-600">تعبئة تلقائية — قابل للتعديل</span>
                    <span className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold ${
                      quorumMet ? "bg-emerald-100 text-emerald-800" :
                        quorumIssue?.level === "error" ? "bg-rose-100 text-rose-800" : "bg-amber-100 text-amber-900"
                    }`}>
                      {quorumMet ? "النصاب مستوفى" : quorumIssue?.level === "error" ? "النصاب غير مستوفى" : "النصاب يحتاج مراجعة"}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-200" role="progressbar" aria-label="نسبة الحضور مقارنة بالحد القانوني" aria-valuenow={Math.min(100, attendingPct)} aria-valuemin={0} aria-valuemax={100}>
                    <div className={`h-full rounded-full transition-all duration-500 ${
                      quorumMet ? "bg-emerald-500" : quorumIssue?.level === "error" ? "bg-rose-500" : "bg-amber-500"
                    }`} style={{ width: `${Math.min(100, attendingPct)}%` }} />
                  </div>
                  <p className="text-[11px] leading-5 text-slate-500">
                    {activeCompany.company_type === "llc"
                      ? "النصاب يتطلب حضور أغلبية الشركاء عدداً، على أن يمثل الحضور 75% على الأقل من رأس المال."
                      : `الحد القانوني للحضور: ${quorumTarget}% من الأسهم للاجتماع ${meetingNumber === 1 ? "الأول" : "الثاني"}.`}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {baseEffectiveNewPartners.map((partner) => (
                      <label key={partner.id} className="flex min-w-0 items-center gap-2 rounded-lg bg-white px-2.5 py-2 text-xs text-slate-700">
                        <input
                          type="checkbox"
                          checked={attendingPartnerIds.includes(partner.id)}
                          onChange={(event) => {
                            if (event.target.checked) {
                              setAttendingPartnerIds((current) => [...current, partner.id]);
                              setApprovingPartnerIds((current) => current.includes(partner.id) ? current : [...current, partner.id]);
                            } else {
                              setAttendingPartnerIds((current) => current.filter((id) => id !== partner.id));
                              setApprovingPartnerIds((current) => current.filter((id) => id !== partner.id));
                            }
                          }}
                        />
                        <span className="truncate">{partner.full_name}</span>
                      </label>
                    ))}
                    {registeredPartners.length === 0 && <p className="text-xs text-slate-500">لا يوجد شركاء/مساهمون مسجلون.</p>}
                  </div>
                  {attendingPartners.length > 0 && (
                    <div className="border-t border-slate-200 pt-2">
                      <p className="mb-2 text-xs font-bold text-slate-700">
                        الموافقون: {approvalPct}% {activeCompany.company_type === "jsc" ? "من الأسهم الحاضرة" : "من رأس المال"} ({approvingPartners.length} شريك/مساهم)
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {attendingPartners.map((partner) => (
                          <label key={partner.id} className="flex min-w-0 items-center gap-2 rounded-lg bg-white px-2.5 py-2 text-xs text-slate-700">
                            <input
                              type="checkbox"
                              checked={approvingPartnerIds.includes(partner.id)}
                              onChange={(event) => setApprovingPartnerIds((current) =>
                                event.target.checked
                                  ? [...current, partner.id]
                                  : current.filter((id) => id !== partner.id)
                              )}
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
              <div id="assembly-stage-3" className="md:col-span-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                <div className="flex items-center gap-2 text-sm font-extrabold text-emerald-900"><ShieldCheck className="h-4 w-4" /> وضع مالك واحد</div>
                <p className="mt-1 text-xs leading-5 text-emerald-800">يُعدّ القرار باسم مالك الشركة؛ لا تنطبق قائمة حضور الجمعية أو نسبة النصاب الجماعي.</p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-4 pt-1 text-xs font-bold text-slate-700">
            {waiver100 && (
              <p className="w-full rounded-lg bg-emerald-50 p-2 text-emerald-800">
                حضور كامل رأس المال يفعّل تلقائياً: {waiverClause}
              </p>
            )}
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={includeIncorpPack} onChange={(e) => setIncludeIncorpPack(e.target.checked)} />
              <span>تضمين صيغة التوكيل + قائمة مراجعة GAFI</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer text-rose-700">
              <input type="checkbox" checked={blankMode} onChange={(e) => setBlankMode(e.target.checked)} />
              <span>نسخة فارغة (***)</span>
            </label>
          </div>
        </div>

        <div id="assembly-stage-2" className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm space-y-4">
          <h2 className="text-sm font-extrabold text-slate-900">المرحلة 2: التعديلات المطلوبة (إجراءات هيئة الاستثمار)</h2>
          <div className="space-y-3">
            <div>
              <h3 className="text-xs font-extrabold text-slate-800">إجراءات التعديل الجاهزة</h3>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-500">اختر إجراءً أو أكثر، ثم راجع الصياغة وبياناتها قبل التوليد. الصياغات أولية وتخضع للمراجعة القانونية.</p>
            </div>
            {availablePresets.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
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
                    headquarters: "تحقق من تطابق العنوان الجديد مع مستند مقر صالح ووروده بصياغة متسقة في قرار الجمعية وبيانات الشركة.",
                    management: "راجع اسم المدير وبيانات هويته وقرار تعيينه أو عزله وصلاحيات التوقيع الواردة بالمستندات.",
                    purpose: "راجع توافق النشاط المطلوب مع مستندات الشركة والأنشطة المقيدة أو التي تتطلب موافقات خاصة.",
                    name: "راجع الاسم المقترح ومستندات الموافقة عليه وتطابقه مع التعديل المطلوب في عقد الشركة.",
                    capital_increase: "طابق مقدار الزيادة وعدد الحصص أو الأسهم وتوزيعها، وأرفق مستندات الإيداع أو التغطية عند انطباقها.",
                    share_transfer: "طابق بيانات المتنازل والمتنازل إليه وعدد الحصص ونسب الملكية مع مستندات التنازل.",
                  }[preset.id];
                  return (
                    <div key={preset.id} className="relative">
                      <button
                        type="button"
                        aria-pressed={active}
                        onClick={() => togglePreset(preset.id)}
                        className={`min-h-16 w-full rounded-xl border p-3 pe-10 text-start transition-colors ${active ? "border-amber-500 bg-amber-50 text-slate-950 ring-1 ring-amber-200" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"}`}
                      >
                        <span className="flex items-start gap-2">
                          <PresetIcon className={`mt-0.5 h-4 w-4 shrink-0 ${active ? "text-amber-700" : "text-slate-500"}`} />
                          <span>
                            <span className="block text-xs font-extrabold">{preset.title}</span>
                            <span className="mt-1 block text-[11px] font-medium opacity-70">{preset.article}</span>
                          </span>
                        </span>
                      </button>
                      <span className="absolute start-2 top-2"><LegalHint>{guidance}</LegalHint></span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500">الإجراءات الجاهزة متاحة للشركات الخاضعة لقانوني 159 لسنة 1981 و72 لسنة 2017.</p>
            )}
          </div>

          {selectedPresets.includes("headquarters") && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
              <p className="text-xs font-bold text-slate-700">المركز الرئيسي الحالي: {company.address}</p>
              <p className="text-[11px] leading-5 text-slate-500">ارفع عقد إيجار أو تمليك واضحاً يظهر العنوان المطلوب، بصيغة PDF أو صورة كاملة الصفحة.</p>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100">
                {attachmentScanTarget === "lease"
                  ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  : <Upload className="h-3.5 w-3.5" aria-hidden="true" />}
                مسح عقد الإيجار/التمليك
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
              <label className="block text-xs font-bold text-slate-600">المركز الرئيسي الجديد</label>
              <input value={newAddress} onChange={(e) => { setNewAddress(e.target.value); setResolutionOverride(null); }} placeholder="العنوان الجديد" className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" />
            </div>
          )}

          {selectedPresets.includes("management") && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <p className="sm:col-span-2 text-[11px] leading-5 text-slate-500">ارفع صورة واضحة لوجهي بطاقة الهوية أو صفحة بيانات جواز المدير؛ ستُستخدم البيانات للمراجعة فقط.</p>
              <label className="sm:col-span-2 inline-flex w-fit cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100">
                {attachmentScanTarget === "manager"
                  ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  : <Upload className="h-3.5 w-3.5" aria-hidden="true" />}
                مسح بطاقة/جواز المدير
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
              <label className="text-xs font-bold text-slate-600">
                إجراء المدير
                <select value={managementAction} onChange={(e) => updateManagementValues({ managementAction: e.target.value as AssemblyPresetValues["managementAction"] })} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm">
                  <option value="appoint">تعيين</option>
                  <option value="remove">عزل</option>
                  <option value="powers">تعديل صلاحيات</option>
                </select>
              </label>
              <label className="text-xs font-bold text-slate-600">
                اسم المدير
                <input value={managerName} onChange={(e) => updateManagementValues({ managerName: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" />
              </label>
              <label className="text-xs font-bold text-slate-600">
                الصيغة
                <select disabled={managerIdType === "national_id" && !isForeignNationality(managerNationality) && Boolean(parseEgyptianNationalId(managerNationalId))} value={managerGender} onChange={(e) => updateManagementValues({ managerGender: e.target.value as AssemblyPresetValues["managerGender"] })} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-100">
                  <option value="male">السيد</option>
                  <option value="female">السيدة</option>
                </select>
              </label>
              <label className="text-xs font-bold text-slate-600">
                الرقم القومي / رقم الهوية أو الجواز
                <input value={managerNationalId} onChange={(e) => updateManagementValues({ managerNationalId: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" />
              </label>
              <label className="text-xs font-bold text-slate-600">
                الجنسية
                <input value={managerNationality} onChange={(e) => updateManagementValues({ managerNationality: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" />
              </label>
              <label className="text-xs font-bold text-slate-600">
                نوع الهوية
                <select value={managerIdType} onChange={(e) => updateManagementValues({ managerIdType: e.target.value as AssemblyPresetValues["managerIdType"] })} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm">
                  <option value="national_id">رقم قومي</option>
                  <option value="passport">جواز سفر</option>
                </select>
              </label>
              <label className="text-xs font-bold text-slate-600">
                حق التوقيع
                <select value={signingAuthority} onChange={(e) => updateManagementValues({ signingAuthority: e.target.value as AssemblyPresetValues["signingAuthority"] })} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm">
                  <option value="sole">منفرداً</option>
                  <option value="joint">مجتمعين</option>
                </select>
              </label>
            </div>
          )}

          {minorNames.length > 0 && (
            <p role="alert" className="rounded-xl border border-amber-300 bg-amber-100 p-3 text-xs font-bold leading-relaxed text-amber-950">
              تنبيه قانوني: السن أقل من 21 عاماً (قاصر) — يلزم إرفاق إذن محكمة الأسرة/الحسبية وتحديد بيانات الولي الطبيعي أو الوصي
              <span className="mt-1 block font-medium">الأشخاص: {minorNames.join("، ")}</span>
            </p>
          )}

          {selectedPresets.includes("purpose") && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
              <p className="text-xs font-bold text-slate-700">الغرض الحالي: {company.purpose_text}</p>
              <label className="block text-xs font-bold text-slate-600">الغرض أو النشاط بعد التعديل</label>
              <textarea rows={3} value={newPurpose} onChange={(e) => { setNewPurpose(e.target.value); setResolutionOverride(null); }} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" />
            </div>
          )}

          {selectedPresets.includes("name") && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
              <p className="text-xs font-bold text-slate-700">الاسم الحالي: {company.name_ar}</p>
              <label className="block text-xs font-bold text-slate-600">الاسم التجاري الجديد</label>
              <input value={newName} onChange={(e) => { setNewName(e.target.value); setResolutionOverride(null); }} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" />
            </div>
          )}

          {selectedPresets.includes("capital_increase") && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <p className="text-xs font-bold leading-relaxed text-slate-700 sm:col-span-2">
                رأس المال الحالي: {formatEGP(company.capital)} ج.م ({amountWords(company.capital)}) — عدد {formatEGP(company.total_shares)} {company.company_type === "jsc" ? "سهم" : "حصة"} ({shareWords(company.total_shares, company.company_type === "jsc" ? "سهم" : "حصة")})
              </p>
              <label className="text-xs font-bold text-slate-600">
                رأس المال الجديد (ج.م)
                <input type="number" min={0} value={newCapital} onChange={(e) => { setNewCapital(e.target.value); setResolutionOverride(null); }} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" />
              </label>
              <label className="text-xs font-bold text-slate-600">
                إجمالي الحصص / الأسهم الجديد
                <input type="number" min={0} value={newShareCount} onChange={(e) => { setNewShareCount(e.target.value); setResolutionOverride(null); }} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" />
              </label>
              <div className="rounded-lg bg-white p-2 text-xs text-slate-700 sm:col-span-2">
                <p>مقدار الزيادة المحسوب: {formatEGP(newCapitalValue - company.capital)} ج.م ({amountWords(newCapitalValue - company.capital)})</p>
                <p>عدد الحصص / الأسهم الجديد: {formatEGP(newShareCountValue)} ({shareWords(newShareCountValue, company.company_type === "jsc" ? "سهم" : "حصة")})</p>
                <p>قيمة الحصة / السهم الجديدة المحسوبة: {formatEGP(newShareValue)} ج.م ({amountWords(newShareValue)})</p>
              </div>
              <label className="text-xs font-bold text-slate-600 sm:col-span-2">
                طريقة توزيع رأس المال الجديد
                <select
                  value={capitalAllocationMode}
                  onChange={(e) => { setCapitalAllocationMode(e.target.value as "proportional" | "custom"); setResolutionOverride(null); }}
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="proportional">بنفس نسب الحصص الحالية</option>
                  <option value="custom">توزيع مخصص (يشمل شريكاً جديداً)</option>
                </select>
              </label>
              {capitalAllocationMode === "custom" && (
                <div className="sm:col-span-2 space-y-2 rounded-lg border border-slate-200 bg-white p-3">
                  {registeredPartners.map((partner) => (
                    <label key={partner.id} className="flex items-center justify-between gap-3 text-xs font-bold text-slate-700">
                      <span>{partner.full_name} — التوزيع الجديد</span>
                      <input
                        type="number"
                        min={0}
                        value={customCapitalAllocations[partner.id] || ""}
                        onChange={(e) => { setCustomCapitalAllocations({ ...customCapitalAllocations, [partner.id]: e.target.value }); setResolutionOverride(null); }}
                        className="w-32 rounded-lg border border-slate-300 px-2 py-1.5"
                      />
                    </label>
                  ))}
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <input placeholder="اسم الشريك الجديد (اختياري)" value={newCapitalPartnerName} onChange={(e) => { setNewCapitalPartnerName(e.target.value); setResolutionOverride(null); }} className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs" />
                    <input placeholder="رقم الهوية / الجواز" value={newCapitalPartnerId} onChange={(e) => { setNewCapitalPartnerId(e.target.value); const parsed = !isForeignNationality(newCapitalPartnerNationality) ? parseEgyptianNationalId(e.target.value) : null; if (parsed) setNewCapitalPartnerGender(parsed.gender); setResolutionOverride(null); }} className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs" />
                    <input placeholder="الجنسية" value={newCapitalPartnerNationality} onChange={(e) => { setNewCapitalPartnerNationality(e.target.value); setResolutionOverride(null); }} className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs" />
                    <select disabled={!isForeignNationality(newCapitalPartnerNationality) && Boolean(parseEgyptianNationalId(newCapitalPartnerId))} value={newCapitalPartnerGender} onChange={(e) => { setNewCapitalPartnerGender(e.target.value as "male" | "female"); setResolutionOverride(null); }} className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs disabled:bg-slate-100">
                      <option value="male">ذكر</option><option value="female">أنثى</option>
                    </select>
                    <input type="number" min={0} placeholder="عدد الحصص/الأسهم" value={newCapitalPartnerShares} onChange={(e) => { setNewCapitalPartnerShares(e.target.value); setResolutionOverride(null); }} className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs" />
                  </div>
                  {newCapitalPartnerName.trim() && (!newCapitalPartnerId.trim() || !Number(newCapitalPartnerShares)) && (
                    <p className="text-xs font-bold text-rose-700">أكمل رقم الهوية/الجواز وعدد الحصص/الأسهم للشريك الجديد.</p>
                  )}
                </div>
              )}
            </div>
          )}

          {selectedPresets.includes("share_transfer") && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <p className="sm:col-span-2 text-[11px] leading-5 text-slate-500">ارفع صورة واضحة لبطاقة الهوية أو صفحة بيانات جواز المتنازل إليه لإتمام مطابقة البيانات.</p>
              <label className="sm:col-span-2 inline-flex w-fit cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100">
                {attachmentScanTarget === "buyer"
                  ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  : <Upload className="h-3.5 w-3.5" aria-hidden="true" />}
                مسح بطاقة/جواز المتنازل إليه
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
              <label className="text-xs font-bold text-slate-600">
                الشريك المتنازل
                <select value={transferSellerId} onChange={(e) => updateTransferValues({ transferSellerId: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm">
                  {registeredPartners.map((partner) => <option key={partner.id} value={partner.id}>{partner.full_name} — {formatEGP(partner.shares)} حصة ({shareWords(partner.shares, "حصة")})</option>)}
                </select>
              </label>
              <label className="text-xs font-bold text-slate-600">
                عدد الحصص المتنازل عنها
                <input type="number" min={1} max={registeredPartners.find((partner) => partner.id === transferSellerId)?.shares || 1} value={transferredShares} onChange={(e) => updateTransferValues({ transferredShares: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" />
              </label>
              <label className="text-xs font-bold text-slate-600">
                اسم المشتري / الشريك الجديد
                <input value={buyerName} onChange={(e) => updateTransferValues({ buyerName: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" />
              </label>
              <label className="text-xs font-bold text-slate-600">
                رقم الهوية
                <input value={buyerId} onChange={(e) => updateTransferValues({ buyerId: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" />
              </label>
              <label className="text-xs font-bold text-slate-600 sm:col-span-2">
                الجنسية
                <input value={buyerNationality} onChange={(e) => updateTransferValues({ buyerNationality: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" />
              </label>
              <label className="text-xs font-bold text-slate-600 sm:col-span-2">
                جنس المشتري / الشريك الجديد
                <select disabled={!isForeignNationality(buyerNationality) && Boolean(parseEgyptianNationalId(buyerId))} value={buyerGender} onChange={(e) => updateTransferValues({ buyerGender: e.target.value as AssemblyPresetValues["buyerGender"] })} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm disabled:bg-slate-100">
                  <option value="male">ذكر</option>
                  <option value="female">أنثى</option>
                </select>
              </label>
              {computedTransfers.length > 0 && (
                <div className="sm:col-span-2 rounded-lg bg-white p-2 text-xs text-slate-700">
                  {computedTransfers.map((transfer, index) => (
                    <p key={`${transfer.seller_name}-${transfer.buyer_name}-${index}`}>
                      التنازل المحسوب: {transfer.seller_name} ← {transfer.buyer_name} ({formatEGP(transfer.shares)} حصة، {shareWords(transfer.shares, "حصة")})
                    </p>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-2.5 text-xs font-bold">
            {!selectedPresets.includes("name") && <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-50 border">
              <input type="checkbox" checked={modifyName} onChange={(e) => setModifyName(e.target.checked)} />
              <span>تعديل الاسم (مادة {company.article_mapping.name})</span>
            </label>}
            {!selectedPresets.includes("purpose") && <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-50 border">
              <input type="checkbox" checked={modifyPurpose} onChange={(e) => setModifyPurpose(e.target.checked)} />
              <span>تعديل الغرض (مادة {company.article_mapping.purpose})</span>
            </label>}
            {!selectedPresets.includes("headquarters") && <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-50 border">
              <input type="checkbox" checked={modifyAddress} onChange={(e) => setModifyAddress(e.target.checked)} />
              <span>تعديل المقر (مادة {company.article_mapping.address})</span>
            </label>}
            {!selectedPresets.includes("share_transfer") && <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900">
              <input type="checkbox" checked={modifyShares} onChange={(e) => setModifyShares(e.target.checked)} />
              <span>بيع وتنازل حصص / تعديل شركاء (مادة {company.article_mapping.capital})</span>
            </label>}
            {!selectedPresets.includes("management") && <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-50 border">
              <input type="checkbox" checked={modifyManagement} onChange={(e) => setModifyManagement(e.target.checked)} />
              <span>الإدارة والصلاحيات</span>
            </label>}
            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-50 border">
              <input type="checkbox" checked={modifyAuditor} onChange={(e) => setModifyAuditor(e.target.checked)} />
              <span>مراقب الحسابات (مادة {company.article_mapping.auditor})</span>
            </label>
            {(company.company_type === "jsc" || company.company_type === "llc" || company.company_type === "opc") && (
              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-50 border border-blue-200">
                <input type="checkbox" checked={hasInKindShares} onChange={(e) => setHasInKindShares(e.target.checked)} />
                <span>حصة عينية (قرار 457 وسجل 567 لسنة 2026)</span>
              </label>
            )}
          </div>

          {modifyName && !selectedPresets.includes("name") && <input placeholder="الاسم الجديد" value={newName} onChange={(e) => setNewName(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />}
          {modifyPurpose && !selectedPresets.includes("purpose") && <textarea rows={2} placeholder="الغرض الجديد" value={newPurpose} onChange={(e) => setNewPurpose(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />}
          {modifyAddress && !selectedPresets.includes("headquarters") && <input placeholder="المركز الرئيسي الجديد" value={newAddress} onChange={(e) => setNewAddress(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />}
          {modifyAuditor && <input placeholder="مراقب الحسابات الجديد" value={newAuditor} onChange={(e) => setNewAuditor(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />}

          {/* Interactive New Partners & Share Transfers Editor */}
          {modifyShares && !selectedPresets.includes("share_transfer") && (
            <div className="pt-3 border-t border-slate-100 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold text-slate-900">هيكل الشركاء الجديد بعد التنازل (الإجمالي المطلوب: {company.total_shares})</h3>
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
                  className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-bold flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>إضافة شريك جديد</span>
                </button>
              </div>

              {newPartners.map((p, idx) => (
                <div key={p.id} className="p-3 rounded-xl border border-slate-200 bg-slate-50 grid grid-cols-1 md:grid-cols-4 gap-2 text-xs">
                  <input placeholder="الاسم" value={p.full_name} onChange={(e) => { const n = [...newPartners]; n[idx] = { ...n[idx], full_name: e.target.value }; setNewPartners(n); }} className="rounded-lg border px-2 py-1.5 bg-white" />
                  <input placeholder="الجنسية" value={p.nationality} onChange={(e) => { const n = [...newPartners]; n[idx] = { ...n[idx], nationality: e.target.value }; setNewPartners(n); }} className="rounded-lg border px-2 py-1.5 bg-white" />
                  <input type="number" placeholder="الحصص" value={p.shares} onChange={(e) => { const n = [...newPartners]; n[idx] = { ...n[idx], shares: Number(e.target.value) }; setNewPartners(n); }} className="rounded-lg border px-2 py-1.5 bg-white font-bold" />
                  <div className="flex items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-1 font-bold">
                      <input type="checkbox" checked={p.is_manager} onChange={(e) => { const n = [...newPartners]; n[idx] = { ...n[idx], is_manager: e.target.checked }; setNewPartners(n); }} />
                      <span>مدير</span>
                    </label>
                    {newPartners.length > 1 && (
                      <button type="button" onClick={() => setNewPartners(newPartners.filter((_, i) => i !== idx))} className="text-rose-600">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}

              {computedTransfers.length > 0 && (
                <div className="p-3 rounded-xl bg-amber-50/60 border border-amber-200 text-xs space-y-1">
                  <p className="font-extrabold text-amber-900">عقود البيع والتنازل المحسوبة تلقائياً ({computedTransfers.length}):</p>
                  {computedTransfers.map((t, i) => (
                    <p key={i}>• عقد {i + 1}: {t.seller_name} ← {t.buyer_name} ({t.shares} حصة، {shareWords(t.shares, "حصة")} بقيمة {formatEGP(t.nominal_value)} ج.م، {amountWords(t.nominal_value)})</p>
                  ))}
                </div>
              )}
            </div>
          )}

        </div>

        <section id="assembly-stage-4" className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
        <div>
          <h2 className="text-sm font-extrabold text-slate-900">المرحلة 4: المعاينة القانونية وحزمة مستندات الشباك</h2>
          <p className="mt-1 text-xs leading-5 text-slate-500">راجع نص القرارات، المستندات المطلوبة، وأسماء ملفات Word الإضافية قبل التوليد.</p>
        </div>
        {(selectedPresets.includes("capital_increase") || selectedPresets.includes("share_transfer")) && (
          <div className="rounded-xl border border-slate-200 bg-white p-3">
            <h3 className="mb-3 text-sm font-extrabold text-slate-900">جدول هيكل رأس المال قبل وبعد التعديل</h3>
            {capTableResult?.error && <p role="alert" className="mb-2 text-xs font-bold text-rose-700">{capTableResult.error}</p>}
            <div className="space-y-4">
              <CapTablePreview
                title={`توزيع ${getLegalFormTerminology(company.company_type, company.target_transformed_type).equityUnitPlural === "أسهم" ? "الأسهم" : "الحصص"} قبل التعديل`}
                rows={buildCapTableRows(registeredPartners.map((partner) => ({
                  id: partner.id,
                  name: partner.full_name,
                  shares: partner.shares,
                })), company.share_value)}
              />
              {capTableResult && !capTableResult.error && (
                <CapTablePreview
                  title={`توزيع ${getLegalFormTerminology(company.company_type, company.target_transformed_type).equityUnitPlural === "أسهم" ? "الأسهم" : "الحصص"} بعد التعديل`}
                  rows={capTableResult.afterCapTable}
                />
              )}
              {capTableResult?.exitedPartners.map((id) => (
                <p key={id} className="mt-2 text-xs font-extrabold text-amber-800">
                  تخارج كلي: {registeredPartners.find((partner) => partner.id === id)?.full_name || id}
                </p>
              ))}
            </div>
          </div>
        )}
        {(selectedPresets.length > 0 || isOpc || waiver100) && (
          <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3 space-y-2">
            <label className="block text-xs font-extrabold text-slate-800">معاينة نص القرارات القانونية</label>
            <textarea
              rows={Math.min(16, Math.max(6, resolutionText.split("\n").length))}
              value={resolutionText}
              onChange={(e) => setResolutionOverride(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm leading-7"
              aria-label="معاينة نص القرارات القانونية"
            />
            {presetInputErrors.map((message) => <p key={message} role="alert" className="text-xs font-bold text-rose-700">{message}</p>)}
          </div>
        )}
        <GafiChecklist items={gafiChecklistItems} />

        {assemblyType === "extraordinary" && (
          <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-extrabold text-slate-900">تخصيص صياغة «المادة قبل التعديل / بعد التعديل» (اختياري)</p>
              <button
                type="button"
                onClick={() => setShowCustomClauses((v) => !v)}
                className="text-xs font-bold text-amber-700 hover:underline"
              >
                {showCustomClauses ? "إخفاء التخصيص" : "فتح محرر المواد"}
              </button>
            </div>
            {showCustomClauses && (
              <div className="space-y-3">
                {[
                  { key: String(company.article_mapping.name), label: `المادة (${company.article_mapping.name}) - الاسم` },
                  { key: String(company.article_mapping.purpose), label: `المادة (${company.article_mapping.purpose}) - الغرض` },
                  { key: String(company.article_mapping.capital), label: `المادة (${company.article_mapping.capital}) - رأس المال/الحصص` },
                  { key: String(company.article_mapping.management_appointment), label: `المادة (${company.article_mapping.management_appointment}) - الإدارة` },
                  { key: String(company.article_mapping.management_powers), label: `المادة (${company.article_mapping.management_powers}) - الصلاحيات` },
                  { key: String(company.article_mapping.auditor), label: `المادة (${company.article_mapping.auditor}) - مراقب الحسابات` },
                ].map((artItem) => (
                  <div key={artItem.key} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <p className="text-xs font-bold text-slate-800">{artItem.label}</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <textarea
                        rows={2}
                        value={customClauses[artItem.key]?.before || ""}
                        onChange={(e) =>
                          setCustomClauses((prev) => ({
                            ...prev,
                            [artItem.key]: { before: e.target.value, after: prev[artItem.key]?.after || "" },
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
                            [artItem.key]: { before: prev[artItem.key]?.before || "", after: e.target.value },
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

        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 space-y-2">
          <p className="text-[11px] text-amber-900">
            ⚠️ تنبيه بشري إلزامي: قد تتأثر القراءة الآلية للمستندات بالأختام أو خط اليد؛ راجع الأرقام والأسماء والصفة القانونية قبل الاعتماد.
          </p>
          <label className="flex items-start gap-2 cursor-pointer">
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

        <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-sky-950">ملفات حزمة GAFI الإضافية</h3>
            <span className="rounded-full bg-sky-100 px-2.5 py-1 text-[11px] font-bold text-sky-800">
              {generatedDocId ? "تم تضمينها في ZIP" : `سيتم تضمين ${displayedGafiSupplementalFiles.length} ملفاً`}
            </span>
          </div>
          <ul className="space-y-1.5 text-xs text-slate-700">
            {displayedGafiSupplementalFiles.map((file) => (
              <li key={file.fileName} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span dir="auto">{file.fileName}</span>
              </li>
            ))}
            {!hasDisplayedManagerAcceptance && (
              <li className="flex items-start gap-2 text-slate-500">
                <span className="mt-0.5 w-4 shrink-0 text-center">—</span>
                <span>لا يوجد تعيين مدير/عضو مجلس إدارة جديد؛ لن يُدرج إقرار قبول تعيين.</span>
              </li>
            )}
            {!hasDisplayedForeignSheet && (
              <li className="flex items-start gap-2 text-slate-500">
                <span className="mt-0.5 w-4 shrink-0 text-center">—</span>
                <span>لا توجد جنسية غير مصرية؛ لن تُدرج ورقة بيانات الاستعلام الأمني.</span>
              </li>
            )}
          </ul>
          {generatedSupplementalFileNames && (
            <p className="border-t border-sky-200 pt-2 text-[11px] font-bold text-sky-900">
              أسماء الملفات المثبتة وقت التوليد: {generatedSupplementalFileNames.join("، ")}
            </p>
          )}
        </div>
        </section>

        {error && <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-bold">{error}</div>}

        {generatedDocId ? (
          <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-emerald-800 font-bold text-sm">
              <CheckCircle2 className="w-5 h-5" />
              <span>تم توليد وتشفير كافة مستندات الملف بنجاح!</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-extrabold"
              >
                🖨️ طباعة / PDF
              </button>
              <a href={`/api/documents/download/${generatedDocId}`} className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-2">
                <Download className="w-4 h-4" />
                <span>تحميل الحزمة المشفرة (.ZIP)</span>
              </a>
            </div>
          </div>
        ) : (
          <button
            type="button"
            disabled={loading || !liveReport.isValid || presetInputErrors.length > 0 || !userConfirmed}
            onClick={handleGenerate}
            className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <FileArchive className="w-4 h-4" />
            <span>{loading ? "جاري التوليد والتشفير..." : "توليد وتشفير جميع ملفات Word وحزمها في ZIP"}</span>
          </button>
        )}
      </div>

      {/* Live Legal Compliance Panel */}
      <div className="lg:col-span-5">
        <div className="max-h-[calc(100vh-3rem)] space-y-4 overflow-y-auto rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm lg:sticky lg:top-6">
          <section className="space-y-3 border-b border-slate-100 pb-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-slate-500">الشركة المختارة</p>
                <p className="mt-1 truncate text-sm font-extrabold text-slate-900">{activeCompany.name_ar}</p>
                <span className="mt-1 inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-700">
                  {COMPANY_TYPE_LABELS[activeCompany.company_type]}
                </span>
              </div>
              <span className="shrink-0 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-extrabold text-amber-800">
                {activeAmendmentCount} تعديل
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-slate-600">حالة النصاب</p>
              <span className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold ${
                isOpc ? "bg-blue-100 text-blue-800" :
                  quorumMet ? "bg-emerald-100 text-emerald-800" :
                    quorumIssue?.level === "error" ? "bg-rose-100 text-rose-800" : "bg-amber-100 text-amber-900"
              }`}>
                {isOpc ? "مالك واحد — لا ينطبق النصاب الجماعي" : quorumMet ? "مستوفى" : "يحتاج مراجعة"}
              </span>
            </div>
            <div>
              <p className="mb-2 text-xs font-extrabold text-slate-700">ملفات .docx الإضافية في ZIP</p>
              <ul className="space-y-1.5">
                {displayedGafiSupplementalFiles.map((file) => (
                  <li key={file.fileName} className="break-all rounded-lg bg-slate-50 px-2.5 py-2 font-mono text-[10px] leading-4 text-slate-600" dir="auto">
                    {file.fileName}
                  </li>
                ))}
              </ul>
            </div>
            {generatedDocId ? (
              <a href={`/api/documents/download/${generatedDocId}`} className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-emerald-700">
                <Download className="h-4 w-4" /> تحميل حزمة ZIP
              </a>
            ) : (
              <button
                type="button"
                disabled={loading || !liveReport.isValid || presetInputErrors.length > 0 || !userConfirmed}
                onClick={handleGenerate}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <FileArchive className="h-4 w-4" />
                {loading ? "جاري التوليد والتشفير..." : "توليد حزمة المستندات"}
              </button>
            )}
          </section>
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-amber-600" />
              تقرير الفحص القانوني الفوري
            </h3>
            <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${liveReport.isValid ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-800"}`}>
              {liveReport.isValid ? "جاهز للتوليد" : `${liveReport.errorsCount} أخطاء مانعة`}
            </span>
          </div>

          <div className="space-y-2.5">
            {liveReport.issues.map((issue, idx) => (
              <div
                key={idx}
                className={`p-3 rounded-xl border text-xs ${
                  issue.level === "error"
                    ? "bg-rose-50 border-rose-200 text-rose-900"
                    : issue.level === "warning"
                    ? "bg-amber-50 border-amber-200 text-amber-900"
                    : "bg-blue-50 border-blue-200 text-blue-900"
                }`}
              >
                <p className="font-bold flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>{issue.title}</span>
                </p>
                <p className="mt-1 opacity-90 leading-relaxed">{issue.message}</p>
                {issue.legal_reference && <p className="mt-1 text-[11px] font-bold opacity-75">السند: {issue.legal_reference}</p>}
              </div>
            ))}
          </div>
        </div>
      </div>
      </div>
      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-3 border-t border-slate-200 bg-white/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(15,23,42,0.08)] backdrop-blur lg:hidden">
        <div className="min-w-0">
          <p className="truncate text-xs font-extrabold text-slate-900">{activeCompany.name_ar}</p>
          <p className="text-[10px] font-bold text-slate-500">{activeAmendmentCount} تعديلات · {quorumMet || isOpc ? "الحالة القانونية سليمة" : "راجع النصاب"}</p>
        </div>
        {generatedDocId ? (
          <a href={`/api/documents/download/${generatedDocId}`} className="shrink-0 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-extrabold text-white">تحميل ZIP</a>
        ) : (
          <button
            type="button"
            disabled={loading || !liveReport.isValid || presetInputErrors.length > 0 || !userConfirmed}
            onClick={handleGenerate}
            className="shrink-0 rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-extrabold text-white disabled:opacity-50"
          >
            {loading ? "جارٍ التوليد..." : "توليد الحزمة"}
          </button>
        )}
      </div>
    </div>
  );
}
