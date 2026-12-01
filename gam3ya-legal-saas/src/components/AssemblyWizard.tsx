"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, Download, FileArchive, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { validateAssemblyCompliance } from "@/lib/legal/validator";
import { computeShareTransfers } from "@/lib/legal/transfers";
import { getGafiChecklistItems } from "@/lib/legal/gafi-checklist";
import { getRequiredInvitationNoticeDays } from "@/lib/legal/quorum-validator";
import { tafqeetEGP, tafqeetShares } from "@/lib/legal/tafqeet";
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

interface CompanyWithPartners extends CompanyRecord {
  partners: Array<PartnerRecord & { is_current?: boolean }>;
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

function buildManagementPartners(
  partners: PartnerRecord[],
  values: Pick<AssemblyPresetValues, "managementAction" | "managerName" | "managerGender" | "managerNationalId" | "signingAuthority">,
  companyId: string
): PartnerRecord[] {
  const name = values.managerName.trim();
  const idNumber = values.managerNationalId.trim();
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
      gender: values.managerGender,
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
        gender: values.managerGender,
        nationality: "مصري",
        is_foreign: false,
        id_type: "national_id",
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
  values: Pick<AssemblyPresetValues, "transferSellerId" | "buyerName" | "buyerId" | "buyerNationality" | "transferredShares">,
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
  const buyer = next.find((partner) => partner.id_number === buyerId);
  if (buyer) {
    buyer.full_name = buyerName;
    buyer.nationality = buyerNationality;
    buyer.is_foreign = isForeignNationality(buyerNationality);
    buyer.shares += shares;
  } else {
    next.push({
      id: `preset-buyer-${companyId}`,
      partner_type: "natural",
      partner_role_type: "partner",
      full_name: buyerName,
      gender: "male",
      nationality: buyerNationality,
      is_foreign: isForeignNationality(buyerNationality),
      id_type: "national_id",
      id_number: buyerId,
      shares,
      percentage: 0,
      is_manager: false,
      has_full_authority: false,
      authority_type: "sole",
    });
  }

  const totalShares = next.reduce((sum, partner) => sum + partner.shares, 0);
  return next.map((partner) => ({
    ...partner,
    percentage: totalShares > 0 ? Math.round((partner.shares / totalShares) * 100000) / 1000 : 0,
  }));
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
  const [managerGender, setManagerGender] = useState<AssemblyPresetValues["managerGender"]>(initialChair?.gender || "male");
  const [managerNationalId, setManagerNationalId] = useState(initialChair?.id_number || "");
  const [signingAuthority, setSigningAuthority] = useState<AssemblyPresetValues["signingAuthority"]>("sole");
  const [newCapital, setNewCapital] = useState(String(initialCompany?.capital || ""));
  const [newShareCount, setNewShareCount] = useState(String(initialCompany?.total_shares || ""));
  const [transferSellerId, setTransferSellerId] = useState(initialPartners[0]?.id || "");
  const [buyerName, setBuyerName] = useState("");
  const [buyerId, setBuyerId] = useState("");
  const [buyerNationality, setBuyerNationality] = useState("مصري");
  const [transferredShares, setTransferredShares] = useState("");
  const [newPartners, setNewPartners] = useState<PartnerRecord[]>(initialPartners);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generatedDocId, setGeneratedDocId] = useState<string | null>(null);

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
    setManagementAction("appoint");
    setManagerName(chair?.full_name || "");
    setManagerGender(chair?.gender || "male");
    setManagerNationalId(chair?.id_number || "");
    setSigningAuthority("sole");
    setNewCapital(String(found.capital || ""));
    setNewShareCount(String(found.total_shares || ""));
    setTransferSellerId(partners[0]?.id || "");
    setBuyerName("");
    setBuyerId("");
    setBuyerNationality("مصري");
    setTransferredShares("");
    setMeetingNumber(1);
    setGeneratedDocId(null);
  }

  function syncPresetPartners(
    presetIds: AssemblyPresetId[],
    managementValues: Pick<AssemblyPresetValues, "managementAction" | "managerName" | "managerGender" | "managerNationalId" | "signingAuthority"> = {
      managementAction,
      managerName,
      managerGender,
      managerNationalId,
      signingAuthority,
    },
    transferValues: Pick<AssemblyPresetValues, "transferSellerId" | "buyerName" | "buyerId" | "buyerNationality" | "transferredShares"> = {
      transferSellerId,
      buyerName,
      buyerId,
      buyerNationality,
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
    patch: Partial<Pick<AssemblyPresetValues, "managementAction" | "managerName" | "managerGender" | "managerNationalId" | "signingAuthority">>
  ) {
    const values = { managementAction, managerName, managerGender, managerNationalId, signingAuthority, ...patch };
    setManagementAction(values.managementAction);
    setManagerName(values.managerName);
    setManagerGender(values.managerGender);
    setManagerNationalId(values.managerNationalId);
    setSigningAuthority(values.signingAuthority);
    syncPresetPartners(selectedPresets, values);
    setModifyManagement(true);
    setResolutionOverride(null);
  }

  function updateTransferValues(
    patch: Partial<Pick<AssemblyPresetValues, "transferSellerId" | "buyerName" | "buyerId" | "buyerNationality" | "transferredShares">>
  ) {
    const values = { transferSellerId, buyerName, buyerId, buyerNationality, transferredShares, ...patch };
    setTransferSellerId(values.transferSellerId);
    setBuyerName(values.buyerName);
    setBuyerId(values.buyerId);
    setBuyerNationality(values.buyerNationality);
    setTransferredShares(values.transferredShares);
    syncPresetPartners(selectedPresets, undefined, values);
    setModifyShares(true);
    setResolutionOverride(null);
  }

  const effectiveNewPartners = modifyShares || modifyManagement ? newPartners : registeredPartners;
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
  const newShareValue = newShareCountValue > 0 ? newCapitalValue / newShareCountValue : 0;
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
  });
  const presetValues: AssemblyPresetValues = {
    newAddress,
    newCompanyName: newName,
    newPurpose,
    managementAction,
    managerName,
    managerGender,
    managerNationalId,
    signingAuthority,
    newCapital,
    newShareCount,
    transferSellerId,
    buyerName,
    buyerId,
    buyerNationality,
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
    if (!managerName.trim() || !managerNationalId.trim()) presetInputErrors.push("أدخل اسم المدير ورقم هويته.");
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
  }
  if (selectedPresets.includes("share_transfer") &&
    !buildTransferPartners(registeredPartners, presetValues, company.id)) {
    presetInputErrors.push("أكمل بيانات المتنازل والمشتري وعدد الحصص المنقولة بصورة صحيحة.");
  }

  const liveReport = validateAssemblyCompliance({
    company,
    firmFixedData,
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
    },
    old_partners: registeredPartners,
    new_partners: effectiveNewPartners,
    attending_partners: attendingPartners,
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

  async function handleGenerate() {
    setError(null);
    setLoading(true);
    const res = await generateAssemblyAction({
      company_id: activeCompany.id,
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
      },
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
    if (res.documentId) setGeneratedDocId(res.documentId);
  }

  return (
    <div dir="rtl" className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-7 space-y-5">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <h2 className="text-sm font-extrabold text-slate-900">
            {isOpc ? "1. إعداد قرار مالك الشركة" : "1. اختيار الكيان والتواريخ والنصاب"}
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
                <div className="md:col-span-2 rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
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
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {registeredPartners.map((partner) => (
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

        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <h2 className="text-sm font-extrabold text-slate-900">2. التعديلات المطلوبة</h2>
          <div className="space-y-3">
            <div>
              <h3 className="text-xs font-extrabold text-slate-800">إجراءات التعديل الجاهزة</h3>
              <p className="mt-1 text-[11px] leading-relaxed text-slate-500">اختر إجراءً أو أكثر، ثم راجع الصياغة وبياناتها قبل التوليد. الصياغات أولية وتخضع للمراجعة القانونية.</p>
            </div>
            {availablePresets.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
                {availablePresets.map((preset) => {
                  const active = selectedPresets.includes(preset.id);
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => togglePreset(preset.id)}
                      className={`min-h-16 rounded-xl border p-3 text-start transition-colors ${active ? "border-amber-400 bg-amber-50 text-amber-950" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"}`}
                    >
                      <span className="block text-xs font-extrabold">{preset.title}</span>
                      <span className="mt-1 block text-[11px] font-medium opacity-70">{preset.article}</span>
                    </button>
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
              <label className="block text-xs font-bold text-slate-600">المركز الرئيسي الجديد</label>
              <input value={newAddress} onChange={(e) => { setNewAddress(e.target.value); setResolutionOverride(null); }} placeholder="العنوان الجديد" className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" />
            </div>
          )}

          {selectedPresets.includes("management") && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                <select value={managerGender} onChange={(e) => updateManagementValues({ managerGender: e.target.value as AssemblyPresetValues["managerGender"] })} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm">
                  <option value="male">السيد</option>
                  <option value="female">السيدة</option>
                </select>
              </label>
              <label className="text-xs font-bold text-slate-600">
                الرقم القومي / رقم الهوية
                <input value={managerNationalId} onChange={(e) => updateManagementValues({ managerNationalId: e.target.value })} className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" />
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
            </div>
          )}

          {selectedPresets.includes("share_transfer") && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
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
            {company.company_type === "jsc" && (
              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-50 border border-blue-200">
                <input type="checkbox" checked={hasInKindShares} onChange={(e) => setHasInKindShares(e.target.checked)} />
                <span>حصص عينية (تقييم خبراء نوفمبر 2026)</span>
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
        </div>

        <GafiChecklist items={gafiChecklistItems} />

        {error && <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-bold">{error}</div>}

        {generatedDocId ? (
          <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-emerald-800 font-bold text-sm">
              <CheckCircle2 className="w-5 h-5" />
              <span>تم توليد وتشفير كافة مستندات الملف بنجاح!</span>
            </div>
            <a href={`/api/documents/download/${generatedDocId}`} className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-2">
              <Download className="w-4 h-4" />
              <span>تحميل الحزمة المشفرة (.ZIP)</span>
            </a>
          </div>
        ) : (
          <button
            type="button"
            disabled={loading || !liveReport.isValid || presetInputErrors.length > 0}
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
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3 sticky top-6">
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
  );
}
