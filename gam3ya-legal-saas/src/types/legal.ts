export type UserRole = "owner" | "lawyer" | "secretary";
export type CompanyType =
  | "llc"                 // شركة ذات مسئولية محدودة (ش.ذ.م.م)
  | "opc"                 // شركة الشخص الواحد (ش.ش.و)
  | "jsc"                 // شركة المساهمة المصرية (ش.م.م)
  | "partnership_general" // شركة التضامن
  | "partnership_limited" // شركة التوصية البسيطة
  | "sole_to_corp"        // تحول منشأة فردية إلى شركة أموال (تعديلات نوفمبر 2026)
  | "foreign_branch";     // فرع شركة أجنبية / مكتب تمثيل

export type LawType = "law_159_1981" | "law_72_2017" | "law_17_1999";
export type PartnerType = "natural" | "legal";
export type PartnerRoleType =
  | "partner"
  | "owner"
  | "shareholder"
  | "board_chairman"
  | "board_member"
  | "general_partner"
  | "limited_partner"
  | "branch_manager";

export type Gender = "male" | "female";
export type AuthorityType = "sole" | "joint" | "limited";
export type AssemblyStatus = "draft" | "validated" | "generated" | "archived";
export type AssemblyType = "extraordinary" | "ordinary";

export const COMPANY_TYPE_LABELS: Record<CompanyType, string> = {
  llc: "شركة ذات مسئولية محدودة (ش.ذ.م.م)",
  opc: "شركة الشخص الواحد (ش.ش.و)",
  jsc: "شركة مساهمة مصرية (ش.م.م)",
  partnership_general: "شركة تضامن (قانون التجارة)",
  partnership_limited: "شركة توصية بسيطة (قانون التجارة)",
  sole_to_corp: "تحول منشأة فردية لشركة أموال (تعديلات 2026)",
  foreign_branch: "فرع شركة أجنبية / مكتب تمثيل",
};

export interface ArticleMapping {
  name: number;
  purpose: number;
  address: number;
  duration: number;
  capital: number;
  management_appointment: number;
  management_powers: number;
  auditor: number;
}

export const DEFAULT_ARTICLE_MAPPING: ArticleMapping = {
  name: 2,
  purpose: 3,
  address: 4,
  duration: 5,
  capital: 6,
  management_appointment: 12,
  management_powers: 13,
  auditor: 38,
};

export interface FirmFixedData {
  secretary: string;
  teller1: string;
  teller2: string;
  delegates: string;
  default_new_auditor: string;
  security_agent: string;
  bar_card_number?: string;
  lawyer_names?: string;
  lawyer_bar_card_numbers?: string;
  lawyer_addresses?: string;
  firm_name?: string;
  firm_address?: string;
}

export interface PartnerRecord {
  id: string;
  partner_type: PartnerType;
  partner_role_type?: PartnerRoleType;
  full_name: string;
  gender: Gender;
  nationality: string;
  is_foreign: boolean;
  id_type?: "national_id" | "passport";
  id_number?: string;
  id_expiry_date?: string | null;
  birth_date?: string | null;
  address?: string;
  commercial_register_number?: string;
  legal_representative_name?: string;
  legal_representative_title?: string;
  legal_representative_id?: string;
  legal_representative_nationality?: string;
  is_beneficial_owner?: boolean;
  beneficial_owner_name?: string;
  beneficial_owner_id?: string;
  shares: number;
  percentage: number;
  is_manager: boolean;
  has_full_authority: boolean;
  authority_type: AuthorityType;
  authority_details?: string;
  is_current?: boolean;
}

export interface CompanyRecord {
  id: string;
  firm_id: string;
  name_ar: string;
  name_en?: string | null;
  company_type: CompanyType;
  law_type: LawType;
  is_public_subscription?: boolean;
  is_holding_company?: boolean;
  is_rep_office?: boolean;
  target_transformed_type?: "llc" | "jsc";
  register_number: string;
  unified_register_num?: string | null;
  entity_national_num?: string | null;
  register_office: string;
  register_date?: string | null;
  register_expiry_date?: string | null;
  address: string;
  contract_date?: string | null;
  notarization_number?: string | null;
  capital: number;
  authorized_capital?: number | null;
  paid_up_percentage?: number | null;
  total_shares: number;
  share_value: number;
  current_auditor?: string | null;
  purpose_text: string;
  purpose_activities: string[];
  article_mapping: ArticleMapping;
  invitation_notice_days: number;
}

export interface CompanyAnnotationRecord {
  id: string;
  firm_id: string;
  company_id: string;
  assembly_id: string;
  annotation_date: string;
  summary_ar: string;
  amendment_types: unknown;
  before_snapshot: unknown;
  after_snapshot: unknown;
  approved_by: string | null;
  created_at: string;
}

export interface AssemblyAmendments {
  modify_name: boolean;
  new_name_ar?: string;
  modify_purpose: boolean;
  new_purpose_text?: string;
  modify_address: boolean;
  new_address?: string;
  modify_shares: boolean;
  modify_management: boolean;
  modify_auditor: boolean;
  new_auditor?: string;
  change_nationality?: boolean;
  increase_obligations?: boolean;
  dissolution_or_merger?: boolean;
  capital_modification?: boolean;
  legal_form_transformation?: boolean;
  has_in_kind_shares?: boolean; // تقييم الحصص العينية (م 25 وقرار 457 لسنة 2026)
  resolution_text?: string;
  custom_clauses?: Record<string, { before?: string; after?: string }>;
  capital_increase?: {
    new_capital: number;
    new_share_count: number;
    new_share_value: number;
  };
}

export interface ShareTransferItem {
  seller_name: string;
  seller_nationality: string;
  seller_id_number: string;
  seller_type: PartnerType;
  seller_legal_rep?: string;
  buyer_name: string;
  buyer_nationality: string;
  buyer_id_number: string;
  buyer_address: string;
  buyer_type: PartnerType;
  buyer_legal_rep?: string;
  shares: number;
  nominal_value: number;
  actual_price: number;
  is_to_third_party: boolean;
}

export interface VotingSummary {
  attending_partners_count: number;
  total_partners_count: number;
  attending_shares_percentage: number;
  approval_shares_percentage: number;
  quorum_met: boolean;
}

export interface AssemblyInput {
  company: CompanyRecord;
  firmFixedData: FirmFixedData;
  assembly_type?: AssemblyType;
  fiscal_year?: string;
  user_confirmed?: boolean;
  assembly_date: string;
  assembly_time: string;
  assembly_location?: string;
  meeting_number: 1 | 2;
  invitation_date?: string;
  is_100_percent_waiver: boolean;
  is_blank_template: boolean;
  include_incorporation_pack?: boolean;
  calling_manager_id?: string;
  amendments: AssemblyAmendments;
  old_partners: PartnerRecord[];
  new_partners: PartnerRecord[];
  attending_partners?: PartnerRecord[];
  custom_transfers?: ShareTransferItem[];
  voting_summary: VotingSummary;
}

export type ValidationLevel = "error" | "warning" | "info";

export interface ValidationIssue {
  code: string;
  level: ValidationLevel;
  title: string;
  message: string;
  legal_reference?: string;
}

export interface ValidationReport {
  isValid: boolean;
  errorsCount: number;
  warningsCount: number;
  issues: ValidationIssue[];
  foreignClearanceTargets: Array<{
    name: string;
    role: string;
    nationality: string;
    passport_number: string;
    shares_percentage: number;
    shares_count: number;
  }>;
  detectedChambers: string[];
  requiresBeneficialOwnershipUpdate: boolean;
}
