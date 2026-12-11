import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import JSZip from "jszip";
import { COMPANY_TYPE_LABELS, type AssemblyInput, type PartnerRecord, type ValidationReport } from "@/types/legal";
import {
  formatDateDMY,
  formatEGP,
  getArabicDayName,
  sanitizeFileName,
  subtractDays,
} from "@/lib/utils";
import { LAW_CITATIONS } from "@/lib/legal/constants";
import { buildManagementGrammar, formatPartnerReference, formatPartnerShortName, getPartnerGender } from "@/lib/legal/grammar";
import { computeShareTransfers } from "@/lib/legal/transfers";
import { getGafiChecklistItems } from "@/lib/legal/gafi-checklist";
import { tafqeetEGP, tafqeetShares } from "@/lib/legal/tafqeet";
import { buildCapTableRows } from "@/lib/legal/cap-table";
import {
  formatCapacity,
  formatNationalityAdjective,
  formatSigningAuthority,
  formatTitle,
} from "@/lib/legal/arabic-grammar";
import { getLegalFormTerminology } from "@/lib/legal/terminology";
import {
  getForeignGafiIndividuals,
  getGafiSupplementalFiles,
  getNewlyAppointedManagers,
} from "@/lib/legal/gafi-submission-pack";

export interface GeneratedDocFile {
  docType: string;
  fileName: string;
  buffer: Buffer;
}

const FONT = "Traditional Arabic";

function makeRun(text: string, opts?: { bold?: boolean; size?: number; color?: string; underline?: boolean }): TextRun {
  const isStar = text === "***";
  return new TextRun({
    text,
    font: FONT,
    size: opts?.size ?? 28,
    bold: opts?.bold ?? isStar,
    color: opts?.color ?? (isStar ? "DC2626" : "0F172A"),
    underline: opts?.underline ? {} : undefined,
    rightToLeft: true,
  });
}

export function p(text: string, opts?: { bold?: boolean; center?: boolean; heading?: boolean; spaceAfter?: number }): Paragraph {
  return new Paragraph({
    bidirectional: true,
    alignment: opts?.center ? AlignmentType.CENTER : AlignmentType.RIGHT,
    heading: opts?.heading ? HeadingLevel.HEADING_2 : undefined,
    spacing: { before: 80, after: opts?.spaceAfter ?? 140, line: 320 },
    children: [
      makeRun(text, {
        bold: opts?.bold || opts?.heading,
        size: opts?.heading ? 34 : 28,
        underline: opts?.heading,
      }),
    ],
  });
}

export function buildRtlTable(headers: string[], rows: string[][]): Table {
  const border = { style: BorderStyle.SINGLE, size: 6, color: "334155" };
  const borders = { top: border, bottom: border, left: border, right: border };

  const headerRow = new TableRow({
    tableHeader: true,
    children: headers.map(
      (h) =>
        new TableCell({
          borders,
          shading: { fill: "F1F5F9" },
          children: [
            new Paragraph({
              bidirectional: true,
              alignment: AlignmentType.CENTER,
              children: [makeRun(h, { bold: true, size: 24 })],
            }),
          ],
        })
    ),
  });

  const bodyRows = rows.map(
    (cells) =>
      new TableRow({
        children: cells.map(
          (val) =>
            new TableCell({
              borders,
              children: [
                new Paragraph({
                  bidirectional: true,
                  alignment: AlignmentType.RIGHT,
                  children: [makeRun(val, { size: 24 })],
                }),
              ],
            })
        ),
      })
  );

  return new Table({
    visuallyRightToLeft: true,
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [headerRow, ...bodyRows],
  });
}

export async function packDoc(title: string, companyHeader: string, companyFooter: string, children: (Paragraph | Table)[]): Promise<Buffer> {
  const doc = new Document({
    sections: [
      {
        properties: { page: { margin: { top: 1000, bottom: 1000, left: 1000, right: 1000 } } },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                bidirectional: true,
                alignment: AlignmentType.RIGHT,
                border: { bottom: { style: BorderStyle.SINGLE, size: 8, color: "0F172A" } },
                children: [makeRun(companyHeader, { size: 22, color: "334155", bold: true })],
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                bidirectional: true,
                alignment: AlignmentType.CENTER,
                border: { top: { style: BorderStyle.SINGLE, size: 4, color: "CBD5E1" } },
                children: [makeRun(companyFooter, { size: 20, color: "64748B" })],
              }),
            ],
          }),
        },
        children: [p(title, { center: true, heading: true, spaceAfter: 240 }), ...children],
      },
    ],
  });

  return Buffer.from(await Packer.toBuffer(doc));
}

function legalMoney(value: number, blank: boolean): string {
  if (blank) return "***";
  if (!Number.isFinite(value) || Math.abs(value) > Number.MAX_SAFE_INTEGER / 100) {
    return `${String(value)} ج.م (قيمة خارج نطاق التفقيط)`;
  }
  return `${formatEGP(value)} ج.م (${tafqeetEGP(value)})`;
}

function legalShareCount(value: number, unit: "حصة" | "سهم", blank: boolean): string {
  if (blank) return "***";
  if (!Number.isSafeInteger(value) || value < 0 || value > 999_999_999_999_999) {
    return `${formatEGP(value)} ${unit} (عدد غير صالح)`;
  }
  return `${formatEGP(value)} ${unit} (${tafqeetShares(value, unit)})`;
}

function buildSharesTable(partners: PartnerRecord[], totalShares: number, shareValue: number, blank: boolean, unitLabel = "عدد الحصص"): Table {
  const s = (v: string | number) => (blank ? "***" : String(v));
  const shareUnit = unitLabel.includes("سهم") ? "سهم" : "حصة";
  const percentages = new Map(buildCapTableRows(
    partners.map((pt) => ({ id: pt.id, name: pt.full_name, shares: pt.shares })),
    shareValue,
  ).map((row) => [row.id, row.percentage]));
  const rows = partners.map((pt, i) => [
    String(i + 1),
    s(pt.full_name),
    s(pt.partner_type === "legal" ? "شخص اعتباري" : formatNationalityAdjective(pt.nationality, getPartnerGender(pt))),
    legalShareCount(pt.shares, shareUnit, blank),
    legalMoney(pt.shares * shareValue, blank),
    `${s((percentages.get(pt.id) ?? 0).toFixed(2))}%`,
  ]);
  const actualTotalShares = partners.reduce((sum, partner) => sum + partner.shares, 0);
  const displayedTotalShares = totalShares || actualTotalShares;
  rows.push(["-", "الإجمالي", "-", legalShareCount(displayedTotalShares, shareUnit, blank), legalMoney(displayedTotalShares * shareValue, blank), "100.00%"]);
  return buildRtlTable(["م", "الاسم", "الصفة / الجنسية", unitLabel, "القيمة (ج.م)", "النسبة"], rows);
}

/**
 * مولّد المستندات القانونية الشامل بصيغة Word أصلية (.docx) لكافة الأشكال القانونية الـ 7 في مصر
 */
export async function generateAssemblyDocumentsBundle(
  input: AssemblyInput,
  report: ValidationReport
): Promise<{ files: GeneratedDocFile[]; zipBuffer: Buffer; zipFileName: string }> {
  const { company, firmFixedData, amendments, old_partners, new_partners } = input;
  const blank = input.is_blank_template;
  const star = (v?: string | number | null) =>
    blank ? "***" : v !== undefined && v !== null && String(v).trim() !== "" ? String(v) : "***";

  const activePartners = amendments.modify_shares || amendments.modify_management || amendments.capital_increase
    ? new_partners
    : old_partners;
  const attendingPartners = input.attending_partners ?? old_partners;
  const newlyAppointedManagers = getNewlyAppointedManagers(old_partners, activePartners);
  const foreignGafiIndividuals = getForeignGafiIndividuals(old_partners, activePartners, company.company_type);
  const supplementalFilePlan = getGafiSupplementalFiles(old_partners, activePartners, company.company_type);
  const newManagers = activePartners.filter((pt) => pt.is_manager || pt.partner_role_type === "board_chairman" || pt.partner_role_type === "branch_manager");
  const mgmtGrammar = buildManagementGrammar(newManagers, blank);
  const art = company.article_mapping;
  const lawText = LAW_CITATIONS[company.law_type];
  const ctype = company.company_type;
  const terminology = getLegalFormTerminology(ctype, company.target_transformed_type);
  const equityUnitPlural = terminology.equityUnitSingular === "سهم" ? "الأسهم" : "الحصص";
  const totalOwnedShares = old_partners.reduce((sum, partner) => sum + partner.shares, 0);
  const presentShares = attendingPartners.reduce((sum, partner) => sum + partner.shares, 0);
  const waiverApplies = (ctype === "llc" || ctype === "jsc") &&
    totalOwnedShares > 0 &&
    presentShares >= totalOwnedShares;

  const baseName = ctype === "opc" && !company.name_ar.includes("شخص واحد")
    ? `${company.name_ar} (شركة شخص واحد ذات مسئولية محدودة)`
    : company.name_ar;

  const activeCompanyName = amendments.modify_name && amendments.new_name_ar ? amendments.new_name_ar : baseName;
  const activeAddress = amendments.modify_address && amendments.new_address ? amendments.new_address : company.address;
  const activePurpose = amendments.modify_purpose && amendments.new_purpose_text ? amendments.new_purpose_text : company.purpose_text;
  const capitalAfter = amendments.capital_increase?.new_capital ?? company.capital;
  const sharesAfter = amendments.capital_increase?.new_share_count ?? company.total_shares;
  const shareValueAfter = amendments.capital_increase?.new_share_value ?? company.share_value;
  const dayName = getArabicDayName(input.assembly_date);
  const formattedDate = formatDateDMY(input.assembly_date);
  const inviteDateIso = input.invitation_date || subtractDays(input.assembly_date, company.invitation_notice_days || 15);
  const formattedInviteDate = formatDateDMY(inviteDateIso);

  const callingManager =
    old_partners.find((pt) => pt.id === input.calling_manager_id) ||
    old_partners.find((pt) => pt.is_manager || pt.partner_role_type === "board_chairman") ||
    old_partners[0];

  const transfers = amendments.modify_shares
    ? (input.custom_transfers ?? computeShareTransfers(old_partners, new_partners, company.share_value))
    : [];

  const headerLine = `الكيان: ${star(baseName)}  |  س.ت رقم: ${star(company.register_number)} (${star(company.register_office)})`;
  const footerLine = `المركز الرئيسي: ${star(activeAddress)}  |  ${COMPANY_TYPE_LABELS[ctype]}`;
  const suffix = sanitizeFileName(blank ? "نموذج_فارغ" : company.name_ar);

  const files: GeneratedDocFile[] = [];

  // ===========================================================================
  // مسار الجمعية العامة العادية (اعتماد القوائم المالية + قرار 270 لسنة 2023)
  // ===========================================================================
  if (input.assembly_type === "ordinary") {
    const fiscalYearLabel = input.fiscal_year?.trim() || String(new Date().getFullYear() - 1);
    const auditorName = amendments.new_auditor || company.current_auditor || firmFixedData.default_new_auditor;
    const ordChecklist = getGafiChecklistItems({ ...amendments, assembly_type: "ordinary" });
    const ordMinutesBody: (Paragraph | Table)[] = [
      p(`إنه في يوم ${star(dayName)} الموافق ${star(formattedDate)}، الساعة ${star(input.assembly_time)}، انعقد اجتماع الجمعية العامة العادية لشركة ${star(baseName)} (${COMPANY_TYPE_LABELS[ctype]} خاضعة لأحكام ${lawText})، المقيدة بالسجل التجاري رقم ${star(company.register_number)} ${star(company.register_office)}، بمقر ${star(input.assembly_location ?? company.address)}.`),
      p(`ترأس الاجتماع ${callingManager ? formatPartnerShortName(callingManager, blank) : "***"}، وتولى أمانة السر ${star(firmFixedData.secretary)}، وكل من ${star(firmFixedData.teller1)} و${star(firmFixedData.teller2)} كفارزين للأصوات، وبحضور مراقب الحسابات الأستاذ/ ${star(auditorName)}.`),
      p(waiverApplies
        ? `انعقدت الجمعية بحضور 100% من رأس المال وتنازل الحاضرين عن مواعيد وإجراءات الدعوة.`
        : `وبعد التحقق من توجيه الدعوات قبل الموعد بواحد وعشرين يوماً على الأقل طبقاً للمادة (203) من اللائحة التنفيذية بموجب الحافظة المؤرخة في ${star(formattedInviteDate)}، وحضور نسبة ${star(input.voting_summary.attending_shares_percentage)}% من رأس المال، أُعلن اكتمال النصاب القانوني.`),
      p("قرارات الجمعية العامة العادية:", { bold: true }),
      p(`• القرار الأول: التصديق على تقرير الإدارة عن نشاط الشركة والقوائم المالية وحساب الأرباح والخسائر عن السنة المالية المنتهية في ${star(fiscalYearLabel)}.`),
      p(`• القرار الثاني: إبراء ذمة مديري/مجلس إدارة الشركة عن كافة أعمالهم خلال السنة المالية المنتهية في ${star(fiscalYearLabel)}.`),
      p(`• القرار الثالث: الموافقة على توزيع أو ترحيل صافي نتائج الأعمال والأرباح وفقاً للقوائم المالية المعتمدة.`),
      p(`• القرار الرابع: تجديد تعيين الأستاذ/ ${star(auditorName)} مراقباً لحسابات الشركة عن السنة المالية التالية وتحديد أتعابه.`),
      p(`• التفويض: تفويض السادة/ ${star(firmFixedData.delegates)} مجتمعين أو منفردين في تقديم هذا المحضر لاعتماده لدى الهيئة العامة للاستثمار والمناطق الحرة.`),
      p("إقرار طبقاً لقرار الرئيس التنفيذي للهيئة العامة للاستثمار والمناطق الحرة رقم 270 لسنة 2023:", { bold: true }),
      p(`أقر أنا رئيس الاجتماع بصحة كافة البيانات والمستندات المرفقة بهذا المحضر وصحة توقيعات السادة الحضور وأعضاء الإدارة ومراقب الحسابات، وتوجيه الدعوات في المواعيد القانونية، وأتحمل المسئولية القانونية الكاملة حال ثبوت خلاف ذلك.`),
      p("رئيس الاجتماع: .....................     أمين السر: .....................     فارزو الأصوات: .....................     مراقب الحسابات: ....................."),
    ];

    files.push({
      docType: "ordinary_minutes",
      fileName: `01_محضر_الجمعية_العامة_العادية_${suffix}.docx`,
      buffer: await packDoc("محضر اجتماع الجمعية العامة العادية", headerLine, footerLine, ordMinutesBody),
    });

    files.push({
      docType: "attendance_sheet",
      fileName: `04_كشف_الحضور_${suffix}.docx`,
      buffer: await packDoc("كشف حضور الجمعية العامة العادية", headerLine, footerLine, [
        p(`تاريخ الانعقاد: ${star(formattedDate)}`),
        buildRtlTable(["م", "الاسم", "الصفة", "الحصص/الأسهم", "التوقيع"], attendingPartners.map((pt, i) => [String(i + 1), star(pt.full_name), pt.is_manager ? "شريك ومدير" : "شريك/مساهم", legalShareCount(pt.shares, terminology.equityUnitSingular, blank), ""])),
      ]),
    });

    if (!waiverApplies) {
      const recipients = old_partners.filter((pt) => pt.id !== callingManager?.id);
      files.push({
        docType: "invitation_receipt",
        fileName: `05_حافظة_استلام_الدعوات_${suffix}.docx`,
        buffer: await packDoc("حافظة تسليم واستلام دعوات الجمعية العادية", headerLine, footerLine, [
          p(`المرسل الداعي للاجتماع: ${callingManager ? formatPartnerShortName(callingManager, blank) : "***"} — تاريخ التسليم (قبل 21 يوماً): ${star(formattedInviteDate)}`),
          buildRtlTable(["م", "اسم الشريك المستلم", "تاريخ الاستلام", "التوقيع"], recipients.length > 0 ? recipients.map((pt, i) => [String(i + 1), star(pt.full_name), star(formattedInviteDate), ""]) : [["-", "لا يوجد شركاء آخرون غير المدير الداعي", "-", "-"]]),
        ]),
      });
    }

    files.push({
      docType: "gafi_invitation",
      fileName: `06_دعوة_هيئة_الاستثمار_${suffix}.docx`,
      buffer: await packDoc("دعوة الهيئة العامة للاستثمار لجمعية عامة عادية", headerLine, footerLine, [
        p("السيد الأستاذ/ رئيس قطاع خدمات الاستثمار بالهيئة العامة للاستثمار والمناطق الحرة", { bold: true }),
        p(`نتشرف بدعوة سيادتكم لحضور اجتماع الجمعية العامة العادية لشركة ${star(baseName)} (س.ت ${star(company.register_number)}) يوم ${star(dayName)} الموافق ${star(formattedDate)} الساعة ${star(input.assembly_time)} بمقر ${star(input.assembly_location ?? company.address)}.`),
        p(`مرفق جدول الأعمال المقرر وفق المادة 203 من اللائحة التنفيذية.`),
        p(`مدير الشركة / رئيس المجلس: ${callingManager ? formatPartnerShortName(callingManager, blank) : "***"}`, { bold: true }),
      ]),
    });

    files.push({
      docType: "gafi_window_checklist_printable",
      fileName: "07_قائمة_مستندات_الشباك_GAFI.docx",
      buffer: await packDoc("قائمة مستندات الشباك للجمعية العادية - GAFI", headerLine, footerLine, [
        p("قائمة مراجعة قابلة للطباعة للجمعية العامة العادية (رسم الاعتماد 405 جم/نسخة وفق دليل أغسطس 2026)."),
        buildRtlTable(
          ["م", "المستند / الإجراء المطلوب", "تم التجهيز"],
          ordChecklist.map((item, index) => [String(index + 1), item.label, "☐"]),
        ),
      ]),
    });

    const zip = new JSZip();
    for (const file of files) {
      zip.file(file.fileName, file.buffer);
    }
    const zipBuffer = Buffer.from(await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
    const zipFileName = `جمعية_عادية_${ctype}_${suffix}_${input.assembly_date || "draft"}.zip`;
    return { files, zipBuffer, zipFileName };
  }

  // ===========================================================================
  // النموذج 1: الشركة ذات المسئولية المحدودة (ش.ذ.م.م) — 12 مستنداً
  // ===========================================================================
  if (ctype === "llc") {
    const minutesBody: (Paragraph | Table)[] = [
      p(`إنه في يوم ${star(dayName)} الموافق ${star(formattedDate)}، الساعة ${star(input.assembly_time)}، انعقد ${terminology.documentTitle} (الاجتماع رقم ${input.meeting_number}) لشركة ${star(baseName)} (ش.ذ.م.م خاضعة لأحكام ${lawText})، المقيدة بالسجل التجاري رقم ${star(company.register_number)} ${star(company.register_office)}، بمقر ${star(input.assembly_location ?? company.address)}.`),
      p(`ترأس الاجتماع ${callingManager ? formatPartnerShortName(callingManager, blank) : "***"}، وتولى أمانة السر ${star(firmFixedData.secretary)}، وكل من ${star(firmFixedData.teller1)} و${star(firmFixedData.teller2)} كفارزين للأصوات.`),
      p(waiverApplies
        ? `انعقاد الجمعية بحضور كامل رأس المال وتنازل الحاضرين عن مواعيد وإجراءات الدعوة.`
        : `وبعد مراجعة حافظة الدعوات المؤرخة في ${star(formattedInviteDate)} وكشف الحضور، تبين حضور شركاء يمثلون نسبة ${star(input.voting_summary.attending_shares_percentage)}% من رأس المال واكتمال النصاب القانوني.`),
      p(`${terminology.documentTitle}:`, { bold: true }),
    ];
    if (amendments.modify_name) minutesBody.push(p(`• تعديل المادة (${art.name}): تعديل اسم الشركة ليصبح «${star(amendments.new_name_ar)}».`));
    if (amendments.modify_purpose) minutesBody.push(p(`• تعديل المادة (${art.purpose}): تعديل غرض الشركة ليصبح: ${star(amendments.new_purpose_text)}.`));
    if (amendments.modify_address) minutesBody.push(p(`• تعديل المادة (${art.address}): نقل المركز الرئيسي إلى: ${star(amendments.new_address)}.`));
    if (amendments.modify_shares) {
      minutesBody.push(p(`• تعديل المادة (${art.capital}): إثبات تنازل ${terminology.equityUnitPlural} بدفتر ${terminology.equityUnitSingular} وتعديل هيكل ${terminology.equityHolderPlural}.`));
    }
    if (amendments.capital_increase) {
      minutesBody.push(p(`• تعديل المادة (${art.capital}) بـ${terminology.charterTerm}: زيادة رأس المال من ${legalMoney(company.capital, blank)} إلى ${legalMoney(capitalAfter, blank)}، وزيادة عدد ${equityUnitPlural} من ${legalShareCount(company.total_shares, terminology.equityUnitSingular, blank)} إلى ${legalShareCount(sharesAfter, terminology.equityUnitSingular, blank)}، بقيمة اسمية جديدة ${legalMoney(shareValueAfter, blank)} لكل ${terminology.equityUnitSingular}.`));
    }
    if (amendments.modify_shares || amendments.capital_increase) {
      minutesBody.push(
        p(`توزيع ${equityUnitPlural} قبل التعديل:`, { bold: true }),
        buildSharesTable(old_partners, company.total_shares, company.share_value, blank, `عدد ${equityUnitPlural}`),
        p(`توزيع ${equityUnitPlural} بعد التعديل:`, { bold: true }),
        buildSharesTable(
          new_partners,
          amendments.capital_increase ? sharesAfter : company.total_shares,
          amendments.capital_increase ? shareValueAfter : company.share_value,
          blank,
          `عدد ${equityUnitPlural}`,
        ),
      );
    }
    if (amendments.modify_management) {
      minutesBody.push(p(`• تعديل المادتين (${art.management_appointment} و ${art.management_powers}): ${mgmtGrammar.appointmentClause} ${mgmtGrammar.powersClause}`));
    }
    if (amendments.modify_auditor) {
      minutesBody.push(p(`• تعديل المادة (${art.auditor}): تعيين ${star(amendments.new_auditor || firmFixedData.default_new_auditor)} مراقباً للحسابات بدلاً من ${star(company.current_auditor)}.`));
    }
    minutesBody.push(
      p(`• التفويض: تفويض السادة/ ${star(firmFixedData.delegates)} مجتمعين أو منفردين في إنهاء كافة إجراءات الاعتماد لدى الهيئة العامة للاستثمار والتأشير بالسجل التجاري.`),
      p("رئيس الاجتماع: .....................     أمين السر: .....................     فارزو الأصوات: .....................")
    );
    files.push({ docType: "minutes", fileName: `01_محضر_الجمعية_غير_العادية_${suffix}.docx`, buffer: await packDoc(terminology.documentTitle, headerLine, footerLine, minutesBody) });

    // عقد التعديل
    const amendBody: (Paragraph | Table)[] = [
      p(`حرر هذا العقد بتاريخ ${star(formattedDate)} بين الشركاء في شركة ${star(baseName)} (عقد تأسيس مؤرخ في ${star(formatDateDMY(company.contract_date))}، تصديق رقم ${star(company.notarization_number)}).`),
    ];
    if (amendments.capital_increase) {
      amendBody.push(p(`المادة (${art.capital}) قبل التعديل: رأس المال ${legalMoney(company.capital, blank)}، موزعاً على ${legalShareCount(company.total_shares, terminology.equityUnitSingular, blank)} بقيمة اسمية ${legalMoney(company.share_value, blank)} لكل ${terminology.equityUnitSingular}.`));
      amendBody.push(p(`المادة (${art.capital}) بعد التعديل: رأس المال ${legalMoney(capitalAfter, blank)}، موزعاً على ${legalShareCount(sharesAfter, terminology.equityUnitSingular, blank)} بقيمة اسمية ${legalMoney(shareValueAfter, blank)} لكل ${terminology.equityUnitSingular}.`));
    }
    if (amendments.modify_name) amendBody.push(p(`المادة (${art.name}) بعد التعديل: اسم الشركة «${star(amendments.new_name_ar)}».`, { bold: true }));
    if (amendments.modify_purpose) amendBody.push(p(`المادة (${art.purpose}) بعد التعديل: ${star(amendments.new_purpose_text)}.`));
    if (amendments.modify_address) amendBody.push(p(`المادة (${art.address}) بعد التعديل: ${star(amendments.new_address)}.`));
    if (amendments.modify_shares) {
      amendBody.push(p(`المادة (${art.capital}) قبل التعديل:`, { bold: true }), buildSharesTable(old_partners, company.total_shares, company.share_value, blank));
      amendBody.push(p(`المادة (${art.capital}) بعد التعديل:`, { bold: true }), buildSharesTable(new_partners, company.total_shares, company.share_value, blank));
    }
    if (amendments.modify_management) {
      amendBody.push(p(`المادة (${art.management_appointment}): ${mgmtGrammar.appointmentClause}`), p(`المادة (${art.management_powers}): ${mgmtGrammar.powersClause}`));
    }
    if (amendments.modify_auditor) amendBody.push(p(`المادة (${art.auditor}): مراقب الحسابات ${star(amendments.new_auditor || firmFixedData.default_new_auditor)}.`));
    if (amendments.custom_clauses && Object.keys(amendments.custom_clauses).length > 0) {
      for (const [artKey, val] of Object.entries(amendments.custom_clauses)) {
        if (val.before?.trim()) amendBody.push(p(`المادة (${artKey}) قبل التعديل (صياغة مخصصة): ${val.before.trim()}`));
        if (val.after?.trim()) amendBody.push(p(`المادة (${artKey}) بعد التعديل (صياغة مخصصة): ${val.after.trim()}`, { bold: true }));
      }
    }
    files.push({ docType: "amendment_contract", fileName: `02_عقد_التعديل_${suffix}.docx`, buffer: await packDoc(`عقد تعديل ${terminology.charterTerm} (ش.ذ.م.م)`, headerLine, footerLine, amendBody) });

    if (amendments.modify_shares && transfers.length > 0) {
      const salesBody: (Paragraph | Table)[] = [];
      transfers.forEach((tr, idx) => {
        salesBody.push(
          p(`عقد بيع وتنازل عن حصص رقم (${idx + 1})`, { bold: true }),
          p(`بتاريخ ${star(formattedDate)}، باع وتنازل الطرف الأول (البائع): ${star(tr.seller_name)} (${star(tr.seller_nationality)} - هوية/سجل: ${star(tr.seller_id_number)}) إلى الطرف الثاني (المشتري): ${star(tr.buyer_name)} (${star(tr.buyer_nationality)} - هوية/سجل: ${star(tr.buyer_id_number)} - عنوان: ${star(tr.buyer_address)}) عن عدد ${legalShareCount(tr.shares, "حصة", blank)} بقيمة اسمية ${legalMoney(tr.nominal_value, blank)} وبثمن بيع متفق عليه قدره ${legalMoney(tr.actual_price, blank)} مقبوض بالكامل.`),
          p("توقيع البائع: ......................     توقيع المشتري: ......................", { spaceAfter: 240 })
        );
      });
      files.push({ docType: "share_transfer", fileName: `03_عقود_بيع_وتنازل_الحصص_${suffix}.docx`, buffer: await packDoc("عقود بيع وتنازل عن حصص", headerLine, footerLine, salesBody) });
      files.push({
        docType: "share_sale_declaration",
        fileName: `07_إقرار_بيع_الحصص_${suffix}.docx`,
        buffer: await packDoc("إقرار بتمام بيع وتنازل الحصص والتنازل عن حق الاسترداد", headerLine, footerLine, [
          p(`نقر نحن الشركاء في شركة ${star(baseName)} بتمام بيع الحصص الموضحة بالعقود المؤرخة في ${star(formattedDate)} والتنازل الصريح عن حق الاسترداد المقرر بالمادتين (118 و 119) من القانون 159 لسنة 1981.`),
          buildSharesTable(old_partners, company.total_shares, company.share_value, blank),
        ]),
      });
    }

    files.push({
      docType: "attendance_sheet",
      fileName: `04_كشف_الحضور_${suffix}.docx`,
      buffer: await packDoc("كشف حضور الشركاء والمديرين", headerLine, footerLine, [
        p(`تاريخ الانعقاد: ${star(formattedDate)}`),
        buildRtlTable(["م", "الاسم", "الصفة", "الحصص", "التوقيع"], attendingPartners.map((pt, i) => [String(i + 1), star(pt.full_name), pt.is_manager ? "شريك ومدير" : "شريك", legalShareCount(pt.shares, "حصة", blank), ""])),
      ]),
    });

    if (!waiverApplies) {
      const recipients = old_partners.filter((pt) => pt.id !== callingManager?.id);
      files.push({
        docType: "invitation_receipt",
        fileName: `05_حافظة_استلام_الدعوات_${suffix}.docx`,
        buffer: await packDoc("حافظة تسليم واستلام دعوات الجمعية", headerLine, footerLine, [
          p(`المرسل الداعي للاجتماع: ${callingManager ? formatPartnerShortName(callingManager, blank) : "***"} — تاريخ التسليم: ${star(formattedInviteDate)}`),
          buildRtlTable(["م", "اسم الشريك المستلم", "تاريخ الاستلام", "التوقيع"], recipients.length > 0 ? recipients.map((pt, i) => [String(i + 1), star(pt.full_name), star(formattedInviteDate), ""]) : [["-", "لا يوجد شركاء آخرون غير المدير الداعي", "-", "-"]]),
        ]),
      });
    }

    files.push({
      docType: "gafi_invitation",
      fileName: `06_دعوة_هيئة_الاستثمار_${suffix}.docx`,
      buffer: await packDoc("دعوة الهيئة العامة للاستثمار والمناطق الحرة", headerLine, footerLine, [
        p("السيد الأستاذ/ رئيس قطاع خدمات الاستثمار بالهيئة العامة للاستثمار والمناطق الحرة", { bold: true }),
        p(`نتشرف بدعوة سيادتكم لحضور اجتماع الجمعية العامة غير العادية لشركة ${star(baseName)} (س.ت ${star(company.register_number)}) يوم ${star(dayName)} الموافق ${star(formattedDate)} الساعة ${star(input.assembly_time)} بمقر ${star(input.assembly_location ?? company.address)}.`),
        p(`مدير الشركة: ${callingManager ? formatPartnerShortName(callingManager, blank) : "***"}`, { bold: true }),
      ]),
    });
  }

  // ===========================================================================
  // النموذج 2: شركة الشخص الواحد (ش.ش.و)
  // ===========================================================================
  else if (ctype === "opc") {
    const owner = new_partners[0] || old_partners[0];
    const ownerGender = owner?.gender || "male";
    files.push({
      docType: "owner_decision",
      fileName: `01_محضر_قرارات_مالك_الشركة_شخص_واحد_${suffix}.docx`,
      buffer: await packDoc(terminology.documentTitle, headerLine, footerLine, [
        p(`في يوم ${star(dayName)} الموافق ${star(formattedDate)}، حرر ${owner ? `${formatTitle(ownerGender)}/ ${star(owner.full_name)}` : "مالك الشركة"} ${formatCapacity(ownerGender, 1)} مالك شركة ${star(baseName)} الخاضعة لأحكام ${lawText} القرار الآتي:`),
        ...(amendments.modify_name ? [p(`• تعديل المادة (${art.name}): تعديل الاسم إلى «${star(amendments.new_name_ar)} (شركة شخص واحد ذات مسئولية محدودة)».`)] : []),
        ...(amendments.modify_purpose ? [p(`• تعديل المادة (${art.purpose}): تعديل الغرض إلى: ${star(amendments.new_purpose_text)}.`)] : []),
        ...(amendments.modify_address ? [p(`• تعديل المادة (${art.address}): نقل المقر إلى: ${star(amendments.new_address)}.`)] : []),
        ...(amendments.modify_shares ? [p(`• نقل ملكية كامل رأس المال (${legalMoney(company.capital, blank)}) إلى ${owner ? formatPartnerReference(owner, blank) : "***"}، والتأشير خلال 90 يوماً وفق المادة 129 مكرراً (6).`)] : []),
        ...(amendments.capital_increase ? [p(`• تعديل المادة (${art.capital}): زيادة رأس المال من ${legalMoney(company.capital, blank)} إلى ${legalMoney(capitalAfter, blank)}، وزيادة عدد الحصص من ${legalShareCount(company.total_shares, "حصة", blank)} إلى ${legalShareCount(sharesAfter, "حصة", blank)}، بقيمة اسمية ${legalMoney(shareValueAfter, blank)} للحصة.`)] : []),
        ...(amendments.modify_shares || amendments.capital_increase ? [
          p(`توزيع ${equityUnitPlural} قبل التعديل:`, { bold: true }),
          buildSharesTable(old_partners, company.total_shares, company.share_value, blank, `عدد ${equityUnitPlural}`),
          p(`توزيع ${equityUnitPlural} بعد التعديل:`, { bold: true }),
          buildSharesTable(new_partners, amendments.capital_increase ? sharesAfter : company.total_shares, amendments.capital_increase ? shareValueAfter : company.share_value, blank, `عدد ${equityUnitPlural}`),
        ] : []),
        ...(amendments.modify_management ? [p(`• الإدارة: ${mgmtGrammar.appointmentClause} ${mgmtGrammar.powersClause}`)] : []),
        p(`• تفويض السادة/ ${star(firmFixedData.delegates)} لإنهاء الإجراءات أمام هيئة الاستثمار.`),
      ]),
    });

    files.push({
      docType: "opc_amendment",
      fileName: `02_مشروع_تعديل_شخص_واحد_${suffix}.docx`,
      buffer: await packDoc(`مشروع تعديل ${terminology.charterTerm} (شركة شخص واحد)`, headerLine, footerLine, [
        p(`شركة: ${star(activeCompanyName)} | المقر: ${star(activeAddress)} | الغرض: ${star(activePurpose)}`),
        ...(amendments.capital_increase ? [
          p(`المادة (${art.capital}) قبل التعديل: رأس المال ${legalMoney(company.capital, blank)} على ${legalShareCount(company.total_shares, terminology.equityUnitSingular, blank)} بقيمة اسمية ${legalMoney(company.share_value, blank)} لكل ${terminology.equityUnitSingular}.`),
          p(`المادة (${art.capital}) بعد التعديل: رأس المال ${legalMoney(capitalAfter, blank)} على ${legalShareCount(sharesAfter, terminology.equityUnitSingular, blank)} بقيمة اسمية ${legalMoney(shareValueAfter, blank)} لكل ${terminology.equityUnitSingular}.`),
        ] : []),
        ...(amendments.modify_shares || amendments.capital_increase ? [
          p(`توزيع ${equityUnitPlural} قبل التعديل:`, { bold: true }),
          buildSharesTable(old_partners, company.total_shares, company.share_value, blank, `عدد ${equityUnitPlural}`),
          p(`توزيع ${equityUnitPlural} بعد التعديل:`, { bold: true }),
          buildSharesTable(new_partners, amendments.capital_increase ? sharesAfter : company.total_shares, amendments.capital_increase ? shareValueAfter : company.share_value, blank, `عدد ${equityUnitPlural}`),
        ] : [buildSharesTable(activePartners, company.total_shares, company.share_value, blank)]),
        p(mgmtGrammar.appointmentClause),
        p(mgmtGrammar.powersClause),
      ]),
    });

    if (amendments.modify_shares && old_partners[0] && new_partners[0]) {
      files.push({
        docType: "opc_sale",
        fileName: `03_عقد_بيع_كامل_ملكية_شخص_واحد_${suffix}.docx`,
        buffer: await packDoc("عقد بيع وتنازل عن كامل رأس مال شركة شخص واحد", headerLine, footerLine, [
          p(`بتاريخ ${star(formattedDate)}، تنازل ${formatPartnerReference(old_partners[0], blank)} إلى ${formatPartnerReference(new_partners[0], blank)} عن كامل رأس مال الشركة (${legalMoney(company.capital, blank)}).`),
        ]),
      });
    }
  }

  // ===========================================================================
  // النموذج 3: شركة المساهمة المصرية (ش.م.م) — تعديلات نوفمبر 2026
  // ===========================================================================
  else if (ctype === "jsc") {
    const boardMembers = activePartners.filter((pt) => pt.is_manager || pt.partner_role_type === "board_member" || pt.partner_role_type === "board_chairman");
    const chairman = boardMembers.find((m) => m.partner_role_type === "board_chairman") || boardMembers[0];

    if (!waiverApplies) {
      files.push({
        docType: "jsc_board_call",
        fileName: `01_قرار_مجلس_الإدارة_بدعوة_الجمعية_${suffix}.docx`,
        buffer: await packDoc("محضر اجتماع مجلس إدارة شركة مساهمة مصرية (دعوة للجمعية غير العادية)", headerLine, footerLine, [
          p(`بتاريخ ${star(formattedInviteDate)}، اجتمع مجلس إدارة شركة ${star(baseName)} برئاسة ${chairman ? formatPartnerShortName(chairman, blank) : "***"} وقرر توجيه الدعوة لانعقاد الجمعية العامة غير العادية يوم ${star(dayName)} الموافق ${star(formattedDate)} الساعة ${star(input.assembly_time)} بمقر ${star(input.assembly_location ?? company.address)} للنظر في جدول الأعمال المرفق.`),
        ]),
      });
    }

    files.push({
      docType: "jsc_egm_minutes",
      fileName: `02_محضر_الجمعية_غير_العادية_شركة_مساهمة_${suffix}.docx`,
      buffer: await packDoc("محضر اجتماع الجمعية العامة غير العادية لشركة مساهمة مصرية", headerLine, footerLine, [
        p(`إنه في يوم ${star(dayName)} الموافق ${star(formattedDate)}، انعقدت الجمعية العامة غير العادية لشركة ${star(baseName)} (ش.م.م خاضعة لأحكام ${lawText}) برأس مال مصدر ${amendments.capital_increase ? `قبل الزيادة ${legalMoney(company.capital, blank)}، ويصبح ${legalMoney(capitalAfter, blank)}` : legalMoney(company.capital, blank)}${company.authorized_capital ? ` ومرخص به ${legalMoney(company.authorized_capital, blank)}` : ""}، في ${star(input.assembly_location ?? company.address)}، وبحضور مساهمين يمثلون ${star(input.voting_summary.attending_shares_percentage)}% من الأسهم.`),
        p(waiverApplies
          ? "انعقاد الجمعية بحضور كامل رأس المال وتنازل الحاضرين عن مواعيد وإجراءات الدعوة."
          : `تم توجيه الدعوة بتاريخ ${star(formattedInviteDate)}، وتحقق حضور مساهمين يمثلون ${star(input.voting_summary.attending_shares_percentage)}% من رأس المال.`),
        p(`ترأس الاجتماع ${chairman ? formatPartnerShortName(chairman, blank) : "***"}، وأمين السر ${star(firmFixedData.secretary)}، وفارزو الأصوات ${star(firmFixedData.teller1)} و${star(firmFixedData.teller2)}.`),
        ...(amendments.modify_name ? [p(`• تعديل المادة (${art.name}): تعديل الاسم إلى «${star(amendments.new_name_ar)}» (ش.م.م).`)] : []),
        ...(amendments.modify_purpose ? [p(`• تعديل المادة (${art.purpose}): تعديل الغرض إلى: ${star(amendments.new_purpose_text)}.`)] : []),
        ...(amendments.modify_address ? [p(`• تعديل المادة (${art.address}): نقل المقر الرئيسي إلى: ${star(amendments.new_address)}.`)] : []),
        ...(amendments.has_in_kind_shares ? [p(`• اعتماد تقرير تقييم الحصص العينية المعد من خبير تقييم مقيد لدى الهيئة العامة للرقابة المالية / البنك المركزي المصري وفق المادة (25) وتعديلات اللائحة التنفيذية في نوفمبر 2026.`)] : []),
        ...(amendments.modify_shares || amendments.capital_increase ? [
          p(`توزيع ${equityUnitPlural} قبل التعديل:`, { bold: true }),
          buildSharesTable(old_partners, company.total_shares, company.share_value, blank, `عدد ${equityUnitPlural}`),
          p(`توزيع ${equityUnitPlural} بعد التعديل:`, { bold: true }),
          buildSharesTable(new_partners, amendments.capital_increase ? sharesAfter : company.total_shares, amendments.capital_increase ? shareValueAfter : company.share_value, blank, `عدد ${equityUnitPlural}`),
        ] : [
          p(`هيكل ${terminology.equityHolderPlural} المعتمد:`, { bold: true }),
          buildSharesTable(activePartners, company.total_shares, company.share_value, blank, `عدد ${equityUnitPlural}`),
        ]),
        p(`• تشكيل مجلس الإدارة: يتكون المجلس من (${boardMembers.length}) أعضاء طبقاً للمادة (77)، مع الالتزام بالإفصاح عن تعارض المصالح (المادة 97).`),
        p(`• تفويض السادة/ ${star(firmFixedData.delegates)} في اعتماد المحضر لدى الهيئة العامة للاستثمار ومصر للمقاصة والسجل التجاري.`),
      ]),
    });

    files.push({
      docType: "jsc_amendment",
      fileName: `03_مشروع_تعديل_النظام_الأساسي_مساهمة_${suffix}.docx`,
      buffer: await packDoc("مشروع تعديل النظام الأساسي لشركة مساهمة مصرية", headerLine, footerLine, [
        p(`تعديل ${terminology.charterTerm} لشركة ${star(activeCompanyName)} (ش.م.م) بتاريخ ${star(formattedDate)}:`),
        ...(amendments.capital_increase ? [
          p(`المادة (${art.capital}) قبل التعديل: رأس المال ${legalMoney(company.capital, blank)} على ${legalShareCount(company.total_shares, terminology.equityUnitSingular, blank)} بقيمة اسمية ${legalMoney(company.share_value, blank)} لكل ${terminology.equityUnitSingular}.`),
          p(`المادة (${art.capital}) بعد التعديل: رأس المال ${legalMoney(capitalAfter, blank)} على ${legalShareCount(sharesAfter, terminology.equityUnitSingular, blank)} بقيمة اسمية ${legalMoney(shareValueAfter, blank)} لكل ${terminology.equityUnitSingular}.`),
        ] : []),
        p(`الغرض: ${star(activePurpose)} | المقر: ${star(activeAddress)}`),
        buildSharesTable(activePartners, company.total_shares, company.share_value, blank, `عدد ${equityUnitPlural}`),
      ]),
    });

    files.push({
      docType: "jsc_attendance",
      fileName: `04_كشف_حضور_المساهمين_ومجلس_الإدارة_${suffix}.docx`,
      buffer: await packDoc("كشف حضور المساهمين وأعضاء مجلس الإدارة", headerLine, footerLine, [
        buildRtlTable(["م", "اسم المساهم / العضو", "الصفة", "عدد الأسهم", "التوقيع"], attendingPartners.map((pt, i) => [String(i + 1), star(pt.full_name), pt.is_manager ? "عضو مجلس إدارة" : "مساهم", legalShareCount(pt.shares, "سهم", blank), ""])),
      ]),
    });

    files.push({
      docType: "jsc_gafi_invite",
      fileName: `05_دعوة_هيئة_الاستثمار_مساهمة_${suffix}.docx`,
      buffer: await packDoc("دعوة الهيئة العامة للاستثمار لحضور الجمعية العامة غير العادية", headerLine, footerLine, [
        p(`نتشرف بدعوة سيادتكم لحضور الجمعية العامة غير العادية لشركة ${star(baseName)} (ش.م.م) المقرر انعقادها يوم ${star(dayName)} الموافق ${star(formattedDate)} بمقر ${star(input.assembly_location ?? company.address)}.`),
      ]),
    });
  }

  // ===========================================================================
  // النموذج 4 و 5: شركات الأشخاص (التضامن والتوصية البسيطة — قانون التجارة 17/1999)
  // ===========================================================================
  else if (ctype === "partnership_general" || ctype === "partnership_limited") {
    const isLimited = ctype === "partnership_limited";
    const entityLabel = isLimited ? "شركة توصية بسيطة" : "شركة تضامن";

    files.push({
      docType: "partnership_addendum",
      fileName: `01_ملحق_عقد_تعديل_${isLimited ? "توصية_بسيطة" : "تضامن"}_${suffix}.docx`,
      buffer: await packDoc(`${terminology.documentTitle} (${entityLabel} - قانون التجارة رقم 17 لسنة 1999)`, headerLine, footerLine, [
        p(`إنه في يوم ${star(dayName)} الموافق ${star(formattedDate)}، اتفق الشركاء في شركة ${star(baseName)} (${entityLabel} مقيدة بسجل تجاري رقم ${star(company.register_number)} ${star(company.register_office)}) بالإجماع على التعديلات التالية:`),
        ...(amendments.modify_name ? [p(`• تعديل عنوان/اسم الشركة ليصبح: «${star(amendments.new_name_ar)}».`)] : []),
        ...(amendments.modify_purpose ? [p(`• تعديل الغرض ليصبح: ${star(amendments.new_purpose_text)}.`)] : []),
        ...(amendments.modify_address ? [p(`• نقل مقر الشركة إلى: ${star(amendments.new_address)}.`)] : []),
        ...(amendments.modify_shares || amendments.capital_increase ? [
          p(`توزيع ${equityUnitPlural} قبل التعديل:`, { bold: true }),
          buildSharesTable(old_partners, company.total_shares, company.share_value, blank, `عدد ${equityUnitPlural}`),
          p(`توزيع ${equityUnitPlural} بعد التعديل:`, { bold: true }),
          buildSharesTable(new_partners, amendments.capital_increase ? sharesAfter : company.total_shares, amendments.capital_increase ? shareValueAfter : company.share_value, blank, `عدد ${equityUnitPlural}`),
        ] : []),
        p(`توزيع ${equityUnitPlural} وصفة ${terminology.equityHolderPlural} بعد التعديل:`, { bold: true }),
        buildRtlTable(
          ["م", "اسم الشريك", "صفة الشريك", "الحصص", "المسؤولية القانونية"],
          activePartners.map((pt, i) => [
            String(i + 1),
            star(pt.full_name),
            pt.partner_role_type === "limited_partner" ? "شريك موصي" : "شريك متضامن",
            legalShareCount(pt.shares, "حصة", blank),
            pt.partner_role_type === "limited_partner" ? "محدودة بمقدار حصته (م 35)" : "شخصية وتضامنية مطلقة (م 19)",
          ])
        ),
        p(`الإدارة وحق التوقيع: ${mgmtGrammar.appointmentClause}`),
        ...(isLimited ? [p("تنبيه قانوني ملزم (المادة 41): يقر الشركاء الموصون بعدم التدخل في أعمال الإدارة الخارجية ولو بموجب توكيل.")] : []),
      ]),
    });

    files.push({
      docType: "partnership_summary",
      fileName: `02_ملخص_عقد_التعديل_للنشر_والسجل_${suffix}.docx`,
      buffer: await packDoc("ملخص عقد التعديل للقيد بالسجل التجاري والنشر", headerLine, footerLine, [
        p(`اسم الشركة: ${star(activeCompanyName)} (${entityLabel}) | س.ت: ${star(company.register_number)} ${star(company.register_office)}`),
        p(`رأس المال: ${legalMoney(company.capital, blank)} | المقر: ${star(activeAddress)} | الغرض: ${star(activePurpose)}`),
        p(`الإدارة والتوقيع للشركاء المتضامنين: ${newManagers.map((m) => formatPartnerShortName(m, blank)).join(" و ")}.`),
      ]),
    });

    if (amendments.modify_shares && transfers.length > 0) {
      files.push({
        docType: "partnership_exit",
        fileName: `03_عقد_تخارج_وتنازل_بالإجماع_${suffix}.docx`,
        buffer: await packDoc("عقد تخارج وتنازل عن حصة بموافقة جميع الشركاء (المادة 23)", headerLine, footerLine, [
          p(`بتاريخ ${star(formattedDate)}، وبموافقة كافة الشركاء بالإجماع إعمالاً للمادة (23) من قانون التجارة رقم 17 لسنة 1999، أُثبتت عمليات التخارج والتنازل التالية:`),
          ...transfers.map((t, i) => p(`${i + 1}. تنازل ${star(t.seller_name)} إلى ${star(t.buyer_name)} عن عدد ${legalShareCount(t.shares, "حصة", blank)} بمبلغ ${legalMoney(t.actual_price, blank)}.`)),
        ]),
      });
    }
  }

  // ===========================================================================
  // النموذج 6: تحول منشأة فردية إلى شركة أموال (تعديلات نوفمبر 2026)
  // ===========================================================================
  else if (ctype === "sole_to_corp") {
    const targetLabel = company.target_transformed_type === "jsc" ? "شركة مساهمة مصرية (ش.م.م)" : "شركة ذات مسئولية محدودة (ش.ذ.م.م)";

    files.push({
      docType: "transformation_decision",
      fileName: `01_قرار_تحول_منشأة_فردية_لشركة_أموال_2026_${suffix}.docx`,
      buffer: await packDoc(`قرار تحويل منشأة فردية إلى ${targetLabel} (تعديلات نوفمبر 2026)`, headerLine, footerLine, [
        p(`إنه في يوم ${star(dayName)} الموافق ${star(formattedDate)}، وبمقتضى التعديلات التنظيمية للائحة التنفيذية لقانون الشركات رقم 159 لسنة 1981 المعلنة في 25 نوفمبر 2026، قرر مالك المنشأة الفردية «${star(baseName)}» المقيدة بالسجل التجاري رقم ${star(company.register_number)} ${star(company.register_office)} التحول المباشر إلى ${targetLabel} باسم «${star(activeCompanyName)}» دون تصفية.`),
        p(`• الاحتفاظ برقم السجل التجاري: تحتفظ الشركة الناتجة عن التحول برقم السجل التجاري ذاته (${star(company.register_number)}) وبكافة عقودها وتراخيصها وسجلها الضريبي والتاريخي.`),
        p(`• صافي الأصول ورأس المال: حُدد رأس مال الشركة الناتجة عن التحول بمبلغ ${legalMoney(company.capital, blank)} بناءً على تقرير تقييم صافي أصول المنشأة المعد من خبير تقييم معتمد (الرقابة المالية / البنك المركزي).`),
        buildSharesTable(activePartners, company.total_shares, company.share_value, blank),
      ]),
    });

    files.push({
      docType: "transformation_continuity",
      fileName: `02_إقرار_استمرارية_العقود_والتراخيص_والملف_الضريبي_${suffix}.docx`,
      buffer: await packDoc("إقرار استمرارية الشخصية القانونية والعقود والملف الضريبي بعد التحول", headerLine, footerLine, [
        p(`نقر نحن الشركاء المؤسسون في شركة ${star(activeCompanyName)} (الناتجة عن تحول المنشأة الفردية س.ت ${star(company.register_number)}) بمسؤولية الشركة الكاملة عن كافة الحقوق والالتزامات والعقود والتراخيص والملفات الضريبية والتأمينية السابقة على التحول واستمرارها دون انقطاع وفق تعديلات نوفمبر 2026.`),
      ]),
    });
  }

  // ===========================================================================
  // النموذج 7: فرع شركة أجنبية / مكتب تمثيل (المواد 165-177)
  // ===========================================================================
  else if (ctype === "foreign_branch") {
    const isRep = Boolean(company.is_rep_office);
    const mgr = newManagers[0] || activePartners[0];

    files.push({
      docType: "parent_resolution",
      fileName: `01_قرار_الشركة_الأم_${isRep ? "مكتب_تمثيل" : "فرع_شركة_أجنبية"}_${suffix}.docx`,
      buffer: await packDoc(isRep ? "قرار الشركة الأم بشأن مكتب التمثيل العلمي والفني في مصر" : "قرار الشركة الأم بشأن فرع الشركة الأجنبية في مصر", headerLine, footerLine, [
        p(`بتاريخ ${star(formattedDate)}، قرر مجلس إدارة الشركة الأم «${star(baseName)}» طبقاً للمواد (${isRep ? "174 إلى 177" : "165 إلى 173"}) من القانون رقم 159 لسنة 1981:`),
        p(`1. تعيين ${mgr ? formatPartnerReference(mgr, blank) : "***"} مديراً لـ${isRep ? "مكتب التمثيل" : "الفرع"} في جمهورية مصر العربية بكافة الصلاحيات الإدارية والمصرفية.`),
        p(`2. تحديد مقر ${isRep ? "مكتب التمثيل" : "الفرع"} في: ${star(activeAddress)}.`),
        ...(!isRep ? [p(`3. تخصيص رأس مال للفرع بقيمة ${legalMoney(company.capital, blank)} (لا يقل عن ${legalMoney(5000, blank)} أو ما يعادلها بالعملة الأجنبية) لتنفيذ عقود المشروعات المبرمة في مصر.`)] : []),
      ]),
    });

    if (isRep) {
      files.push({
        docType: "rep_office_undertaking",
        fileName: `02_إقرار_ضوابط_مكتب_التمثيل_${suffix}.docx`,
        buffer: await packDoc("إقرار التزامات مكتب التمثيل (المواد 174-177)", headerLine, footerLine, [
          p(`أقر أنا مدير مكتب تمثيل شركة ${star(activeCompanyName)} بأن نشاط المكتب يقتصر حصراً على دراسة الأسواق المصرية وإمكانيات الإنتاج دون ممارسة أي نشاط تجاري أو إبرام عقود أو تحقيق أرباح، والالتزام بتقديم تقرير نشاط سنوي للهيئة العامة للاستثمار.`),
        ]),
      });
    }
  }

  // ===========================================================================
  // المستندات المشتركة الإلزامية (سيناء + إقرار مدير + تفويض + استعلام أمني + مستفيد حقيقي)
  // ===========================================================================
  files.push({
    docType: "sinai_declaration",
    fileName: `08_إقرار_شبه_جزيرة_سيناء_${suffix}.docx`,
    buffer: await packDoc("إقرار بعدم مزاولة النشاط في شبه جزيرة سيناء (قانون 14 لسنة 2012)", headerLine, footerLine, [
      p(`أقر بصفتي الممثل القانوني لـ ${star(activeCompanyName)} (س.ت ${star(company.register_number)}) بأن الكيان لا يزاول أي نشاط داخل شبه جزيرة سيناء، وفي حالة الرغبة مستقبلاً يلتزم باستصدار الموافقات المسبقة وفق القانون رقم 14 لسنة 2012.`),
      p(`المقر بما فيه: ${newManagers[0] ? formatPartnerShortName(newManagers[0], blank) : "***"} — التوقيع: ...........................`),
    ]),
  });

  if (newManagers.length > 0) {
    const mgrBlocks: (Paragraph | Table)[] = [];
    newManagers.forEach((m, i) => {
      const isFem = m.gender === "female";
      mgrBlocks.push(
        p(`إقرار قبول تعيين رقم (${i + 1})`, { bold: true }),
        p(`أقر أنا/ ${formatPartnerReference(m, blank)} بقبول تعييني ${isFem ? "مديرةً / عضوةً" : "مديراً / عضواً"} بـ ${star(activeCompanyName)}، وبأهليتي القانونية الكاملة وعدم سبق الحكم عليّ في جناية أو جنحة مخلة بالشرف أو الأمانة.`),
        p("التوقيع: .................................", { spaceAfter: 240 })
      );
    });
    files.push({ docType: "manager_acceptance", fileName: `09_إقرار_قبول_تعيين_الإدارة_${suffix}.docx`, buffer: await packDoc("إقرار قبول تعيين مدير / عضو مجلس إدارة", headerLine, footerLine, mgrBlocks) });
  }

  files.push({
    docType: "authorization",
    fileName: `10_تفويض_مقدم_الطلب_${suffix}.docx`,
    buffer: await packDoc("تفويض رسمي لإنهاء الإجراءات أمام هيئة الاستثمار والسجل التجاري", headerLine, footerLine, [
      p(`أفوض أنا الممثل القانوني لـ ${star(activeCompanyName)} السادة/ ${star(firmFixedData.delegates)} مجتمعين أو منفردين في تقديم واستلام المستندات واعتماد المحاضر والعقود والتأشير بالسجل التجاري واستلام المستخرج الرسمي.`),
    ]),
  });

  for (let i = 0; i < report.foreignClearanceTargets.length; i++) {
    const target = report.foreignClearanceTargets[i];
    files.push({
      docType: "security_clearance",
      fileName: `11_استعلام_أمني_${i + 1}_${sanitizeFileName(blank ? "أجنبي" : target.name)}.docx`,
      buffer: await packDoc("نموذج استعلام أمني لمستثمر / مدير أجنبي", headerLine, footerLine, [
        buildRtlTable(
          ["البيان", "التفاصيل"],
          [
            ["اسم الشركة / الكيان", star(activeCompanyName)],
            ["السجل التجاري", `${star(company.register_number)} — ${star(company.register_office)}`],
            ["الاسم الكامل", star(target.name)],
            ["الصفة", star(target.role)],
            ["الجنسية", star(target.nationality)],
            ["رقم جواز السفر", star(target.passport_number)],
            ["النسبة والحصص", `${star(target.shares_percentage)}% (${legalShareCount(target.shares_count, ctype === "jsc" ? "سهم" : "حصة", blank)})`],
            ["العنوان (الدولة فقط)", star(target.nationality)],
            ["الوكيل المعتمد", star(firmFixedData.security_agent)],
          ]
        ),
      ]),
    });
  }

  if (report.requiresBeneficialOwnershipUpdate) {
    const boRows = activePartners.map((pt, idx) => [
      String(idx + 1),
      star(pt.partner_type === "legal" ? (pt.beneficial_owner_name || pt.legal_representative_name || pt.full_name) : pt.full_name),
      star(pt.partner_type === "legal" ? (pt.legal_representative_nationality || pt.nationality) : pt.nationality),
      star(pt.partner_type === "legal" ? (pt.beneficial_owner_id || pt.legal_representative_id) : pt.id_number),
      `${star(company.total_shares > 0 ? Math.round((pt.shares / company.total_shares) * 10000) / 100 : 0)}%`,
      pt.is_manager ? "ملكية + سيطرة إدارية" : "ملكية",
    ]);
    files.push({
      docType: "beneficial_ownership",
      fileName: `12_سجل_المستفيدين_الحقيقيين_قرار_41_${suffix}.docx`,
      buffer: await packDoc("كشف تحديث سجل المستفيدين الحقيقيين (قرار وزير التموين 41 لسنة 2020)", headerLine, footerLine, [
        p(`إعمالاً لقرار وزير التموين والتجارة الداخلية رقم 41 لسنة 2020، تقر ${star(activeCompanyName)} بأن بيانات الأشخاص الطبيعيين أصحاب السيطرة النهائية الفعلية هي:`),
        buildRtlTable(["م", "اسم المستفيد الحقيقي", "الجنسية", "رقم الهوية/الجواز", "النسبة", "طبيعة السيطرة"], boRows),
      ]),
    });
  }

  const gafiChecklistItems = getGafiChecklistItems({ ...amendments, assembly_type: input.assembly_type });
  files.push({
    docType: "gafi_checklist",
    fileName: `13_قائمة_مستندات_الشباك_GAFI_${suffix}.docx`,
    buffer: await packDoc("قائمة مستندات الشباك المطلوبة - GAFI", headerLine, footerLine, [
      p("تُحدد المستندات التالية وفق التعديلات المختارة، ويجب مراجعة المتطلبات الإجرائية الحالية لدى الهيئة قبل التقديم."),
      buildRtlTable(
        ["م", "المستند / الإجراء المطلوب", "تم التجهيز"],
        gafiChecklistItems.map((item, index) => [String(index + 1), item.label, "☐"])
      ),
    ]),
  });

  for (const [index, manager] of newlyAppointedManagers.entries()) {
    const gender = getPartnerGender(manager);
    const signingPartners = activePartners.filter((partner) =>
      partner.is_manager ||
      partner.partner_role_type === "board_member" ||
      partner.partner_role_type === "board_chairman" ||
      partner.partner_role_type === "branch_manager"
    );
    const authorityCount = signingPartners.length;
    const authorityGender = signingPartners.length > 0 && signingPartners.every((partner) => getPartnerGender(partner) === "female")
      ? "female"
      : "male";
    const isBoardMember = manager.partner_role_type === "board_member" || manager.partner_role_type === "board_chairman";
    const role = isBoardMember
      ? gender === "female" ? "عضوةً بمجلس الإدارة" : "عضواً بمجلس الإدارة"
      : gender === "female" ? "مديرةً" : "مديراً";
    const identityLabel = manager.id_type === "passport" ? "رقم جواز السفر" : "الرقم القومي";
    const identityHolder = gender === "female" ? "حاملة" : "حامل";
    const acceptanceSignature = gender === "female" ? "المقرة بما فيها" : "المقر بما فيه";
    const impediment = gender === "female" ? "ممنوعة" : "ممنوعاً";
    const signingAuthority = manager.authority_type === "limited"
      ? manager.authority_details || "في حدود التفويض المقرر"
      : formatSigningAuthority(manager.authority_type, authorityGender, authorityCount);
    const authorityGroup = authorityGender === "female"
      ? authorityCount === 2 ? "للمخولتين" : "للمخولات"
      : "للمخولين";
    const signingClause = authorityCount > 1
      ? `${authorityGroup} ${signingAuthority}`
      : `لي ${signingAuthority}`;
    const legalText = company.law_type === "law_72_2017"
      ? "القانون رقم 159 لسنة 1981 والقانون رقم 72 لسنة 2017 ولائحتيهما التنفيذيتين"
      : company.law_type === "law_17_1999"
        ? "القانون رقم 17 لسنة 1999 ولائحته التنفيذية"
        : "القانون رقم 159 لسنة 1981 ولائحته التنفيذية";
    const file = supplementalFilePlan[index];

    files.push({
      docType: "manager_acceptance_declaration",
      fileName: file.fileName,
      buffer: await packDoc("إقرار قبول التعيين وخلو الموانع القانونية", headerLine, footerLine, [
        p(`أنا ${formatTitle(gender)}/ ${star(manager.full_name)}، ${formatNationalityAdjective(manager.nationality, gender)}، ${identityHolder} ${identityLabel} رقم (${star(manager.id_number)})، أقر بقبول تعييني ${role} لدى شركة ${star(activeCompanyName)}، وبأن حق التوقيع ${signingClause} وفقاً لأحكام ${legalText}.`),
        p("وأقر بتمتعي بكامل الأهلية القانونية، وبقبولي التعيين صراحةً، وعدم صدور حكم نهائي عليّ في جناية أو جنحة مخلة بالشرف أو الأمانة أو مخالفة لأحكام القوانين التجارية."),
        p(`كما أقر بأنني لم أشهر إفلاسي أو صدر حكم نهائي بإشهار إفلاسي دون رد اعتباري، ولست ${impediment} من إدارة الشركات بسبب تولي وظيفة عامة أو حكومية دون الحصول على التصريح القانوني اللازم.`),
        p("وأتحمل المسؤولية القانونية عن صحة البيانات الواردة بهذا الإقرار، وأتعهد بإخطار الشركة فوراً بأي تغيير يطرأ عليها."),
        p(`${acceptanceSignature}: ........................................................`),
        p(`الاسم: ${star(manager.full_name)}    ${identityLabel}: ${star(manager.id_number)}`),
        p("التوقيع: ........................................    التاريخ: .... / .... / ........"),
      ]),
    });
  }

  const availableOrBlank = (value?: string | null) => value?.trim() || "........................................................";
  const legalRepresentative =
    activePartners.find((partner) => partner.partner_role_type === "board_chairman") ||
    activePartners.find((partner) => partner.is_manager && partner.has_full_authority) ||
    newManagers[0] ||
    activePartners[0];
  const representativeGender = legalRepresentative ? getPartnerGender(legalRepresentative) : "male";
  const representativeCapacity = formatCapacity(representativeGender, 1);
  const representativeRole = legalRepresentative?.partner_role_type === "board_chairman"
    ? representativeGender === "female" ? "رئيسة مجلس الإدارة" : "رئيس مجلس الإدارة"
    : representativeGender === "female" ? "الممثلة القانونية" : "الممثل القانوني";
  const firmName = firmFixedData.firm_name || "";
  const firmAddress = firmFixedData.firm_address || "";
  const lawyerNames = firmFixedData.lawyer_names || firmFixedData.delegates;
  const lawyerCards = firmFixedData.lawyer_bar_card_numbers || firmFixedData.bar_card_number;
  const lawyerAddresses = firmFixedData.lawyer_addresses || firmAddress;
  files.push({
    docType: "accuracy_and_firm_authorization",
    fileName: "05_اقرار_صحة_البيانات_والتفويض.docx",
    buffer: await packDoc("إقرار صحة البيانات والتفويض أمام الجهات المختصة", headerLine, footerLine, [
      p("أولاً: إقرار صحة البيانات", { bold: true }),
      p(`أقر أنا ${legalRepresentative ? `${formatTitle(representativeGender)}/ ${star(legalRepresentative.full_name)}` : "........................................................"} ${representativeCapacity} ${representativeRole} عن ${star(activeCompanyName)}، بأن جميع البيانات الواردة بمحضر الجمعية وقراراتها، والتوقيعات، ونسب الحضور والتصويت، والمستندات المرفقة صحيحة ومطابقة للحقيقة، وأتحمل كامل المسؤولية المدنية والجنائية عن صحتها.`),
      p("ثانياً: التفويض", { bold: true }),
      p(`أفوض مكتب ${availableOrBlank(firmName)}، وعنوانه ${availableOrBlank(firmAddress)}، والمحامين المفوضين: ${availableOrBlank(lawyerNames)}، أرقام كارنيهاتهم: ${availableOrBlank(lawyerCards)}، وعناوينهم: ${availableOrBlank(lawyerAddresses)}، في تقديم ومتابعة الطلبات، والتصديق على المحاضر، والتوقيع على ملاحق التعديل، وسداد الرسوم، واستلام المحاضر المعتمدة والتأشيرات بالسجل التجاري، وذلك أمام الهيئة العامة للاستثمار والمناطق الحرة (GAFI)، ومكاتب الشهر العقاري والتوثيق، ومكاتب السجل التجاري.`),
      p("الممثل القانوني / رئيس الشركة: ........................................................"),
      p("الاسم: ........................................................    الصفة: ........................................................"),
      p("التوقيع: ........................................    التاريخ: .... / .... / ........"),
    ]),
  });

  if (foreignGafiIndividuals.length > 0) {
    const equityUnit = terminology.equityUnitSingular;
    files.push({
      docType: "foreign_security_clearance_data",
      fileName: "06_بيانات_الاستعلام_الامني_للاجانب.docx",
      buffer: await packDoc("بيانات الاستعلام الأمني للمستثمرين والمسؤولين الأجانب", headerLine, footerLine, [
        p(`بيانات الشركة: ${star(activeCompanyName)} — السجل التجاري رقم ${star(company.register_number)} بمكتب ${star(company.register_office)}.`),
        buildRtlTable(
          ["الاسم الكامل", "الجنسية", "رقم جواز السفر", "تاريخ الميلاد", "الصفة بالشركة", `عدد ${equityUnit === "سهم" ? "الأسهم" : "الحصص"}`, "النسبة"],
          foreignGafiIndividuals.map((person) => [
            star(person.name),
            star(person.nationality),
            star(person.passportNumber || "........................"),
            star(person.birthDate || "........................"),
            star(person.companyRole),
            legalShareCount(person.shares, equityUnit, blank),
            `${star(person.percentage.toFixed(2))}%`,
          ]),
        ),
        p("تنبيه: يرجى إرفاق صور ملونة واضحة وسارية لجوازات سفر جميع الأشخاص الواردة أسماؤهم لاستكمال إجراءات الاستعلام الأمني لدى الهيئة العامة للاستثمار والمناطق الحرة."),
      ]),
    });
  }

  files.push({
    docType: "gafi_window_checklist_printable",
    fileName: "07_قائمة_مستندات_الشباك_GAFI.docx",
    buffer: await packDoc("قائمة مستندات الشباك المطلوبة - GAFI", headerLine, footerLine, [
      p("قائمة مراجعة قابلة للطباعة، محسوبة وفق التعديلات المحددة لهذا الملف. يرجى التحقق من أي تحديثات إجرائية لدى الهيئة قبل التقديم."),
      buildRtlTable(
        ["م", "المستند / الإجراء المطلوب", "تم التجهيز"],
        gafiChecklistItems.map((item, index) => [String(index + 1), item.label, "☐"]),
      ),
    ]),
  });

  // ===========================================================================
  // حزمة التأسيس والمراجعة الإجرائية (اختيارية — الباب السادس من الدليل القانوني)
  // ===========================================================================
  if (input.include_incorporation_pack) {
    files.push({
      docType: "incorporation_poa_and_checklist",
      fileName: `13_صيغة_التوكيل_وقائمة_مراجعة_هيئة_الاستثمار_${suffix}.docx`,
      buffer: await packDoc("صيغة التوكيل الرسمي وإقرار مراقب الحسابات وقائمة مراجعة GAFI", headerLine, footerLine, [
        p("أولاً: صيغة التوكيل الرسمي بالشهر العقاري (الباب السادس):", { bold: true }),
        p(`«تأسيس الشركات بكافة أنواعها والتوقيع على عقود التأسيس وتعديلاتها أمام الهيئة العامة للاستثمار ومكتب توثيق الاستثمار والسجل التجاري، مع حق التعاقد مع النفس والغير في تأسيس الشركات وتمثيل الشركة أمام مصلحة الضرائب والغرفة التجارية والتأمينات الاجتماعية».`),
        p("ثانياً: إقرار قبول تعيين مراقب الحسابات:", { bold: true }),
        p(`أقر أنا المحاسب القانوني/ ${star(amendments.new_auditor || firmFixedData.default_new_auditor || company.current_auditor)} المقيد بسجل المحاسبين والمراجعين بقبول تعييني مراقباً لحسابات ${star(activeCompanyName)}.`),
        p("ثالثاً: قائمة مراجعة مستندات التقديم لهيئة الاستثمار (GAFI):", { bold: true }),
        buildRtlTable(
          ["المستند المطلوب", "الحالة / الملاحظة القانونية"],
          gafiChecklistItems.map((item) => [item.label, "مطلوب لهذا الملف"])
        ),
      ]),
    });
  }

  if (amendments.resolution_text?.trim()) {
    files.push({
      docType: "preset_resolutions",
      fileName: `14_قرارات_التعديلات_الجاهزة_${suffix}.docx`,
      buffer: await packDoc(
        "قرارات التعديلات الجاهزة - للمراجعة والاعتماد",
        headerLine,
        footerLine,
        amendments.resolution_text
          .split(/\n+/)
          .map((line) => line.trim())
          .filter(Boolean)
          .map((line) => p(line))
      ),
    });
  }

  const zip = new JSZip();
  for (const file of files) {
    zip.file(file.fileName, file.buffer);
  }
  const zipBuffer = Buffer.from(await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
  const zipFileName = `مستندات_${ctype}_${suffix}_${input.assembly_date || "draft"}.zip`;

  return { files, zipBuffer, zipFileName };
}
