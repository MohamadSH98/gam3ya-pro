import { formatEGP, isForeignNationality, sanitizeFileName } from "@/lib/utils";
import JSZip from "jszip";
import {
  formatCapacity,
  formatCountedNoun,
  formatNationalityAdjective,
  formatSigningAuthority,
  formatTitle,
  parseEgyptianNationalId,
} from "@/lib/legal/arabic-grammar";
import { buildCapTableRows } from "@/lib/legal/cap-table";
import { LAW_CITATIONS } from "@/lib/legal/constants";
import {
  getIncorporationAppointmentFileNames,
  getIncorporationGafiChecklist,
} from "@/lib/legal/incorporation-validator";
import {
  type IncorporationManager,
  type IncorporationPerson,
  type IncorporationData,
} from "@/lib/legal/incorporation-validator";
import { IncorporationPayloadSchema, type IncorporationPayload } from "@/lib/legal/incorporation-schema";
import { arabicNumberToWords, tafqeetEGP, tafqeetShares } from "@/lib/legal/tafqeet";
import { getLegalFormTerminology } from "@/lib/legal/terminology";
import { buildRtlTable, packDoc, p, type GeneratedDocFile } from "@/lib/docx/generator";
import type { CompanyType, FirmFixedData } from "@/types/legal";

type IncorporationDoc = GeneratedDocFile;

const ARTICLE_ORDINALS = [
  "الأولى", "الثانية", "الثالثة", "الرابعة", "الخامسة", "السادسة", "السابعة",
  "الثامنة", "التاسعة", "العاشرة", "الحادية عشرة", "الثانية عشرة",
];

function companyTypeFor(entityType: IncorporationData["entityType"]): CompanyType {
  switch (entityType) {
    case "sole_proprietorship": return "sole_to_corp";
    case "one_person": return "opc";
    case "llc": return "llc";
    case "jsc": return "jsc";
    case "general_partnership": return "partnership_general";
    case "limited_partnership": return "partnership_limited";
  }
}

function personGender(person: IncorporationPerson): "male" | "female" {
  if (person.nationalIdOrPassport && !isForeignNationality(person.nationality)) {
    const parsed = parseEgyptianNationalId(person.nationalIdOrPassport);
    if (parsed) return parsed.gender;
  }
  return person.gender || "male";
}

function lawCitation(data: IncorporationPayload): string {
  if (data.lawType === "law_72") return LAW_CITATIONS.law_72_2017;
  if (data.lawType === "commercial_law") return LAW_CITATIONS.law_17_1999;
  return LAW_CITATIONS.law_159_1981;
}

function money(value: number): string {
  return `${formatEGP(value)} جنيه مصري (${tafqeetEGP(value)})`;
}

function counted(value: number, unit: "حصة" | "سهم"): string {
  return `${formatEGP(value)} ${unit} (${tafqeetShares(value, unit)})`;
}

function ordinal(index: number): string {
  return ARTICLE_ORDINALS[index] || arabicNumberToWords(index + 1);
}

function article(index: number, title: string, text: string | string[]): ReturnType<typeof p>[] {
  const paragraphs = Array.isArray(text) ? text : [text];
  return [
    p(`المادة ${ordinal(index)}: ${title}`, { heading: true }),
    ...paragraphs.map((paragraph) => p(paragraph)),
  ];
}

function personIdentity(person: IncorporationPerson): string {
  const gender = personGender(person);
  const foreign = isForeignNationality(person.nationality);
  const idLabel = foreign || person.idType === "passport" ? "جواز سفر رقم" : "بطاقة رقم قومي رقم";
  const nationality = formatNationalityAdjective(person.nationality || "", gender);
  const address = person.address?.trim() ? `، المقيم/ة في ${person.address.trim()}` : "";
  const identity = person.nationalIdOrPassport?.trim() || "................................";
  return `${formatTitle(gender)} ${person.fullName}، ${nationality}، ${idLabel} (${identity})${address}`;
}

function managerRole(person: IncorporationManager, entityType: IncorporationData["entityType"]): string {
  if (entityType === "jsc") {
    if (person.isChairman) return personGender(person) === "female" ? "رئيسة مجلس الإدارة" : "رئيس مجلس الإدارة";
    if (person.isManagingDirector) return personGender(person) === "female" ? "العضوة المنتدبة" : "العضو المنتدب";
    return personGender(person) === "female" ? "عضوة مجلس الإدارة" : "عضو مجلس الإدارة";
  }
  return person.role || (personGender(person) === "female" ? "مديرة" : "مدير");
}

function authorityClause(person: IncorporationManager, managers: IncorporationManager[]): string {
  const authority = person.authorityType || "sole";
  const group = managers.filter((manager) => (manager.authorityType || "sole") === authority);
  if (authority === "joint" && group.length < 2) {
    return "مجتمعاً مع مدير آخر مفوض وفقاً لقرار التعيين وعقد الشركة";
  }
  const groupGender = group.every((manager) => personGender(manager) === "female") ? "female" : "male";
  return formatSigningAuthority(authority, groupGender, group.length);
}

function foundersPreamble(founders: IncorporationPerson[]): string[] {
  return founders.map((person, index) =>
    `المؤسس ${arabicNumberToWords(index + 1)}: ${personIdentity(person)}.`,
  );
}

function capTable(
  founders: IncorporationPerson[],
  shareValue: number,
  capital: number,
  unit: "حصة" | "سهم",
): ReturnType<typeof buildRtlTable> {
  const rows = buildCapTableRows(
    founders.map((person, index) => ({
      id: person.id || person.nationalIdOrPassport || `party-${index}`,
      name: person.fullName,
      shares: person.shares || 0,
    })),
    shareValue,
  );
  const body = rows.map((row, index) => {
    const person = founders[index];
    return [
      arabicNumberToWords(index + 1),
      person.fullName,
      formatNationalityAdjective(person.nationality || "", personGender(person)),
      counted(row.shares, unit),
      money(row.capital),
      `${row.percentage.toFixed(2)}%`,
    ];
  });
  const totalShares = founders.reduce((sum, person) => sum + (person.shares || 0), 0);
  body.push([
    "الإجمالي",
    "—",
    "—",
    counted(totalShares, unit),
    money(capital),
    `${rows.reduce((sum, row) => sum + row.percentage, 0).toFixed(2)}%`,
  ]);
  return buildRtlTable(["م", "الاسم", "الجنسية", `عدد ${unit === "سهم" ? "الأسهم" : "الحصص"}`, "القيمة بالجنيه", "النسبة المئوية"], body);
}

function signatures(people: IncorporationPerson[], heading: string): ReturnType<typeof p>[] {
  const result = [p(heading, { bold: true })];
  for (const [index, person] of people.entries()) {
    result.push(p(`${arabicNumberToWords(index + 1)}. ${person.fullName || "................................"} — التوقيع: ................................................`));
  }
  if (!people.length) result.push(p("الاسم: ................................................    التوقيع: ................................................"));
  result.push(p("التاريخ: .... / .... / ........"));
  return result;
}

function terms(data: IncorporationPayload) {
  return getLegalFormTerminology(companyTypeFor(data.entityType));
}

function primaryDocument(data: IncorporationPayload, header: string, footer: string): Promise<IncorporationDoc> {
  const name = data.tradeNameAr || data.proposedNameAr;
  const founders = data.entityType === "sole_proprietorship"
    ? (data.owners.length ? data.owners : data.founders)
    : data.founders;
  const owner = founders[0] || data.owners[0] || {
    fullName: "................................",
    nationality: "",
  };
  const capital = data.issuedCapital ?? data.capital;
  const totalShares = data.totalShares ?? founders.reduce((sum, person) => sum + (person.shares || 0), 0);
  const shareValue = data.shareValue ?? 0;
  const duration = data.durationYears ?? 25;
  const purpose = data.purpose;
  const address = data.hqAddress;
  const law = lawCitation(data);
  const terminology = terms(data);
  const foundersGender = founders.every((person) => personGender(person) === "female") ? "female" : "male";
  const files: Array<ReturnType<typeof p> | ReturnType<typeof buildRtlTable>> = [];
  let title = "";
  let fileName = "";

  if (data.entityType === "sole_proprietorship") {
    title = "طلب تأسيس منشأة فردية وبيانات المالك";
    fileName = "01_طلب_تأسيس_منشأة_فردية.docx";
    files.push(
      p("أولاً: بيانات المالك", { heading: true }),
      p(personIdentity(owner)),
      p(`السمة التجارية: ${data.tradeNameAr || "................................"}`),
      p(`الاسم المقترح للمنشأة: ${data.proposedNameAr}`),
      p(`النشاط التجاري: ${purpose}`),
      p(`المركز الرئيسي: ${address}`),
      p(`رأس المال: ${money(capital)}`),
      p(`مدة النشاط: ${arabicNumberToWords(duration)} سنة (${formatEGP(duration)} سنة)، تبدأ من تاريخ القيد أو وفق ما تقرره الجهة المختصة.`),
      p("ثانياً: إقرارات المالك", { heading: true }),
      p("أقر بصحة البيانات والمستندات المقدمة، وبأن المنشأة ستباشر الأنشطة المبينة في هذا الطلب بعد استيفاء التراخيص والموافقات اللازمة."),
      p("أتعهد بإخطار الجهات المختصة بأي تغيير جوهري في بيانات المنشأة، وأتحمل المسؤولية عن صحة البيانات والتوقيع."),
      p("هذا طلب تأسيس وبيانات منشأة فردية، ولا يتضمن عقد تأسيس أو إنشاء شركة."),
      ...signatures([owner], "توقيع المالك"),
    );
  } else if (data.entityType === "one_person") {
    title = "النظام الأساسي لشركة شخص واحد";
    fileName = "01_النظام_الأساسي_لشركة_شخص_واحد.docx";
    const managers = data.managers;
    files.push(
      p(`تم إعداد هذا النظام وفقاً لأحكام ${law}.`),
      ...article(0, "التأسيس", `يؤسس مالك الشركة الوارد اسمه في هذا النظام شركة شخص واحد وفق أحكام ${law}، وتتمتع الشركة بالشخصية الاعتبارية المستقلة من تاريخ قيدها.`),
      ...article(1, "اسم الشركة", `${name} شركة شخص واحد (شركة ذات مسؤولية محدودة مملوكة لشخص واحد).`),
      ...article(2, "غرض الشركة", purpose),
      ...article(3, "المركز الرئيسي", `يكون المركز الرئيسي للشركة في ${address}، ويجوز إنشاء فروع أو مكاتب وفقاً للقانون وبعد استيفاء الموافقات.`),
      ...article(4, "مدة الشركة", `مدة الشركة ${arabicNumberToWords(duration)} سنة (${formatEGP(duration)} سنة) تبدأ من تاريخ القيد، ويجوز مدها بقرار المالك ووفقاً للقانون.`),
      ...article(5, "رأس المال", [
        `حدد رأس المال المصدر بمبلغ ${money(capital)}.`,
        `يقر المالك بسداد كامل رأس المال المصدر بنسبة 100% عند التأسيس، وبأن رأس المال المدفوع لا يقل عن الحد الأدنى المقرر قانوناً.`,
      ]),
      ...article(6, "ملكية الحصص وسلطات المالك", `${personIdentity(owner)} هو المالك الوحيد لكامل حصص الشركة، وله ممارسة سلطات الجمعية العامة وإصدار قرارات المالك كتابةً وإثباتها في سجل خاص، دون إخلال بالأحكام الآمرة.`),
      ...article(7, "الإدارة وسلطة التوقيع", managers.length
        ? managers.map((manager) => `${personIdentity(manager)} يعين ${managerRole(manager, data.entityType)}، وله التوقيع ${authorityClause(manager, managers)} في حدود أغراض الشركة وقرارات المالك.`)
        : "يتولى المالك الإدارة والتوقيع بنفسه إلى حين صدور قرار بتعيين مدير، وذلك في الحدود التي يجيزها القانون."),
      ...article(8, "السنة المالية والأرباح", `تبدأ السنة المالية في ${data.fiscalYear || "الأول من يناير وتنتهي في الحادي والثلاثين من ديسمبر"}، وتعد القوائم المالية وتوزع الأرباح بعد اعتمادها وتكوين الاحتياطيات المقررة قانوناً.`),
      ...article(9, "مراقب الحسابات", data.auditor?.name
        ? `عين مراقب الحسابات ${data.auditor.name}، رقم القيد ${data.auditor.registryNumber || "................................"}، ويباشر عمله وفقاً للقانون.`
        : "يعين مراقب الحسابات متى أوجب القانون ذلك، ويحدد المالك أتعابه ومدة تعيينه بقرار مكتوب."),
      ...article(10, "الانقضاء والتصفية", "تنقضي الشركة في الأحوال المقررة قانوناً أو بقرار من المالك، وتتم التصفية وفق أحكام القانون مع المحافظة على حقوق الدائنين."),
      ...signatures([owner], "المالك الوحيد"),
    );
  } else if (data.entityType === "llc") {
    title = `عقد تأسيس ${terminology.documentTitle}`;
    fileName = "01_عقد_تأسيس_شركة_ذات_مسئولية_محدودة.docx";
    const managers = data.managers;
    files.push(
      p(`إنه في يوم ................ الموافق .... / .... / ........، اتفق المؤسسون الآتي بيانهم على تأسيس شركة ذات مسؤولية محدودة وفقاً لأحكام ${law}:`),
      ...foundersPreamble(founders).map((text) => p(text)),
      p(`ويقر ${formatCountedNoun(founders.length, "الشريك", "الشريكان", "الشركاء")} بأهليتهم للتعاقد وباتفاقهم على أحكام هذا العقد، ويوقع المؤسسون ${formatCapacity(foundersGender, founders.length)} على هذا العقد.`),
      ...article(0, "اسم الشركة وشكلها", `اسم الشركة ${name}، وهي شركة ذات مسؤولية محدودة. ${terminology.charterTerm} هو هذا العقد.`),
      ...article(1, "غرض الشركة", purpose),
      ...article(2, "المركز الرئيسي والفروع", `المركز الرئيسي في ${address}، ويجوز إنشاء الفروع بقرار من المديرين ووفقاً للقانون.`),
      ...article(3, "مدة الشركة", `مدة الشركة ${arabicNumberToWords(duration)} سنة (${formatEGP(duration)} سنة) تبدأ من تاريخ القيد، ويجوز مدها وفقاً للقانون.`),
      ...article(4, "رأس المال وتوزيع الحصص", [
        `حدد رأس المال المصدر بمبلغ ${money(capital)}، موزعاً على ${counted(totalShares, "حصة")}، قيمة كل حصة ${money(shareValue)}.`,
        "يقر الشركاء بتوزيع الحصص وفق الجدول الآتي، وبأن مجموع نسب الملكية 100.00%:",
      ]),
      capTable(founders, shareValue, capital, "حصة"),
      ...article(5, "التنازل عن الحصص وحق الأولوية", "لا يجوز التنازل عن الحصص إلا وفقاً للقانون وهذا العقد، مع مراعاة إخطار باقي الشركاء ومنحهم حق الأولوية في الشراء بالنسبة والتوقيت والإجراءات المقررة قانوناً."),
      ...article(6, "الإدارة وسلطة التوقيع", managers.length
        ? managers.map((manager) => `${personIdentity(manager)} يعين ${managerRole(manager, data.entityType)}، ويكون توقيعه ${authorityClause(manager, managers)} في حدود صلاحياته وقرارات الشركاء.`)
        : "يتولى إدارة الشركة مدير أو أكثر يعينهم الشركاء بقرار مستقل قبل مباشرة النشاط."),
      ...article(7, "الجمعية العامة للشركاء", "تنعقد الجمعية العامة بدعوة من المدير أو وفقاً للقانون. تصدر القرارات العادية بالأغلبية المقررة قانوناً، وتصدر قرارات تعديل عقد التأسيس والمسائل المحجوزة بأغلبية لا تقل عن 75% من رأس مال الشركة، مع مراعاة النصاب والحقوق المقررة قانوناً."),
      ...article(8, "السنة المالية والأرباح ومراقب الحسابات", [
        `السنة المالية: ${data.fiscalYear || "من 1 يناير إلى 31 ديسمبر"}. توزع الأرباح الصافية بعد اعتماد القوائم المالية وتكوين الاحتياطيات القانونية.`,
        data.auditor?.name
          ? `عين مراقب الحسابات ${data.auditor.name}، رقم القيد ${data.auditor.registryNumber || "................................"}، وعنوانه ${data.auditor.address || "................................"}.`
          : "يعين مراقب حسابات متى أوجب القانون ذلك أو قرره الشركاء.",
      ]),
      ...article(9, "الانقضاء والتصفية", "تنقضي الشركة في الأحوال المقررة قانوناً أو بقرار الشركاء، وتتم التصفية وفقاً للقانون."),
      ...signatures(founders, "توقيعات الشركاء المؤسسين"),
    );
  } else if (data.entityType === "jsc") {
    title = "العقد الابتدائي والنظام الأساسي لشركة مساهمة مصرية";
    fileName = "01_العقد_الابتدائي_والنظام_الأساسي_مساهمة.docx";
    const board = data.board;
    files.push(
      p(`اتفق المؤسسون الآتي بيانهم على تأسيس شركة مساهمة مصرية وفقاً لأحكام ${law}:`),
      ...foundersPreamble(founders).map((text) => p(text)),
      ...article(0, "اسم الشركة", `${name} شركة مساهمة مصرية.`),
      ...article(1, "غرض الشركة", purpose),
      ...article(2, "المركز الرئيسي", `المركز الرئيسي للشركة في ${address}، ويجوز إنشاء الفروع وفقاً للقانون.`),
      ...article(3, "المدة", `مدة الشركة ${arabicNumberToWords(duration)} سنة (${formatEGP(duration)} سنة) تبدأ من تاريخ القيد، ويجوز مدها وفقاً للقانون.`),
      ...article(4, "رأس المال والأسهم", [
        `رأس المال المرخص به: ${data.authorizedCapital == null ? "غير محدد" : money(data.authorizedCapital)}.`,
        `رأس المال المصدر: ${money(capital)}، مقسم إلى ${counted(totalShares, "سهم")}، القيمة الاسمية للسهم ${money(shareValue)}.`,
        `نسبة المدفوع عند التأسيس ${new Intl.NumberFormat("ar-EG", { maximumFractionDigits: 2 }).format(data.paidPercentage ?? 0)}% بما لا يقل عن النسبة القانونية. ويوضح الجدول اكتتاب المؤسسين بإجمالي 100.00%.`,
      ]),
      capTable(founders, shareValue, capital, "سهم"),
      ...article(5, "مجلس الإدارة", [
        "يشكل أول مجلس إدارة من الأعضاء الواردة أسماؤهم أدناه، وتحدد مدة المجلس واختصاصاته وفقاً للقانون والنظام الأساسي:",
        ...board.map((member) => `${personIdentity(member)} — ${managerRole(member, data.entityType)} — سلطة التوقيع: ${authorityClause(member, board)}.`),
      ]),
      ...article(6, "مراقب الحسابات", `يعين مراقب الحسابات ${data.auditor?.name || "................................"}، المقيد برقم ${data.auditor?.registryNumber || "................................"}، لمراجعة الحسابات وإعداد التقارير وفقاً للقانون، مع الالتزام بالاستقلال والقيود القانونية.`),
      ...article(7, "الجمعيات العامة", "تنعقد الجمعية العامة العادية وغير العادية وتصدر قراراتها بدعوة وإجراءات ونصاب وأغلبية وفق المواد المنظمة لذلك في قانون 159 لسنة 1981 ولائحته التنفيذية والنظام الأساسي، مع تطبيق النصاب الخاص والاشتراطات الأشد حيث يوجبها القانون."),
      ...article(8, "السنة المالية والأرباح", `تبدأ السنة المالية في ${data.fiscalYear || "1 يناير"} وتنتهي في 31 ديسمبر. توزع الأرباح بعد اعتماد القوائم المالية وتكوين الاحتياطيات القانونية وقرار الجمعية المختصة.`),
      ...article(9, "الانقضاء والتصفية", "تنقضي الشركة وتصفى في الأحوال وبالإجراءات المقررة بقانون 159 لسنة 1981 ولائحته التنفيذية."),
      ...signatures(founders, "توقيعات المؤسسين"),
    );
  } else {
    const limited = data.entityType === "limited_partnership";
    title = limited ? "عقد شركة توصية بسيطة" : "عقد شركة تضامن";
    fileName = limited ? "01_عقد_شركة_توصية_بسيطة.docx" : "01_عقد_شركة_تضامن.docx";
    const managers = data.managers;
    const generalPartners = founders.filter((person) => person.partnerRole === "general_partner");
    const limitedPartners = founders.filter((person) => person.partnerRole === "limited_partner");
    files.push(
      p(`اتفق الشركاء على تأسيس ${limited ? "شركة توصية بسيطة" : "شركة تضامن"} وفقاً لأحكام ${LAW_CITATIONS.law_17_1999} والقانون المدني، على النحو الآتي:`),
      ...founders.map((person) => p(`${personIdentity(person)} — الصفة: ${person.partnerRole === "limited_partner" ? "شريك موصي" : "شريك متضامن"}.`)),
      ...article(0, "الاسم التجاري والشكل القانوني", limited
        ? `${name} شركة توصية بسيطة، ويقتصر عنوانها على اسم شريك متضامن أو أكثر متبوعاً بعبارة «وشركاه» بحسب الأحوال.`
        : `${name} شركة تضامن، ويتضمن عنوانها اسم شريك متضامن وعبارة «وشركاه».`),
      ...article(1, "غرض الشركة", purpose),
      ...article(2, "المركز الرئيسي", `المركز الرئيسي في ${address}، ويجوز نقله أو فتح فروع بقرار الشركاء المتضامنين ووفقاً للقانون.`),
      ...article(3, "مدة الشركة والتجديد", `مدة الشركة ${arabicNumberToWords(duration)} سنة (${formatEGP(duration)} سنة) تبدأ من تاريخ القيد، وتجدد أو تمدد باتفاق الشركاء وفقاً للقانون.`),
      ...article(4, "رأس المال والحصص", [
        `رأس مال الشركة ${money(capital)}، موزع إلى ${counted(totalShares, "حصة")}، قيمة الحصة ${money(shareValue)}.`,
        "يبين الجدول مساهمة كل شريك ونسبته من رأس المال:",
      ]),
      capTable(founders, shareValue, capital, "حصة"),
      ...(limited ? article(5, "صفة الشريك الموصي وحدود مسؤوليته", [
        `الشركاء المتضامنون هم: ${generalPartners.map((person) => person.fullName).join("، ")}. والشركاء الموصون هم: ${limitedPartners.map((person) => person.fullName).join("، ")}.`,
        "تقتصر مسؤولية كل شريك موصٍ على قيمة حصته في رأس المال، ولا يجوز إدخاله في عنوان الشركة أو مباشرته أعمال الإدارة الخارجية أو التوقيع نيابة عنها. ولا يخل ذلك بالآثار القانونية المترتبة إذا باشر الموصي أعمال الإدارة أو ظهر اسمه في عنوان الشركة.",
      ]) : article(5, "مسؤولية الشركاء", "الشركاء المتضامنون مسؤولون بالتضامن وبغير تحديد عن التزامات الشركة في الحدود والأحكام التي يقررها قانون التجارة.")),
      ...article(6, "الإدارة والتوقيع", managers.length
        ? managers.map((manager) => `${personIdentity(manager)} من الشركاء المتضامنين، ويتولى الإدارة والتوقيع ${authorityClause(manager, managers)}.`)
        : generalPartners.map((partner) => `${personIdentity(partner)} بصفته شريكاً متضامناً، وله إدارة الشركة والتوقيع عنها في حدود غرضها.`)),
      ...article(7, "الأرباح والخسائر", "توزع الأرباح والخسائر بين الشركاء بنسبة مساهمة كل منهم في رأس المال ما لم يتفقوا كتابةً على توزيع آخر جائز قانوناً، ولا يجوز حرمان شريك من الربح أو إعفاؤه من الخسارة بالمخالفة للقانون."),
      ...article(8, "السنة المالية والانقضاء والتصفية", `السنة المالية ${data.fiscalYear || "من 1 يناير إلى 31 ديسمبر"}. تنقضي الشركة وتصفى في الحالات وبالإجراءات المنصوص عليها في قانون التجارة والقانون المدني.`),
      ...signatures(founders, "توقيعات الشركاء"),
    );
  }

  return packDoc(title, header, footer, files).then((buffer) => ({
    docType: "primary_incorporation_contract",
    fileName,
    buffer,
  }));
}

function managerAcceptance(
  manager: IncorporationManager,
  index: number,
  data: IncorporationPayload,
  header: string,
  footer: string,
  plannedFileName?: string,
): Promise<IncorporationDoc> {
  const role = managerRole(manager, data.entityType);
  const filename = plannedFileName || `03_اقرار_قبول_التعيين_${sanitizeFileName(manager.fullName || `مسؤول_${index + 1}`)}.docx`;
  const signing = authorityClause(manager, data.entityType === "jsc" ? data.board : data.managers);
  return packDoc("إقرار قبول التعيين وخلو الموانع القانونية", header, footer, [
    p(`أنا ${personIdentity(manager)}، أقر بقبول تعييني ${role} في ${data.tradeNameAr || data.proposedNameAr}، وأوافق على مباشرة مهامي والتوقيع ${signing} وفقاً لأحكام ${lawCitation(data)}.`),
    p("أقر بتمتعي بالأهلية القانونية، وبخلو موقفي من أي مانع قانوني يحول دون قبول التعيين أو مباشرة الاختصاصات."),
    p("أقر بصحة البيانات والمستندات المقدمة، وأتعهد بإخطار الشركة والجهة المختصة بأي تغيير يطرأ عليها."),
    p(`وأتعهد بأداء واجباتي بصفتي ${role} وفقاً للقانون والنظام الأساسي وقرارات الشركة.`),
    p(`الصفة: ${role}    الاسم: ${manager.fullName}`),
    p("التوقيع: ................................................    التاريخ: .... / .... / ........"),
  ]).then((buffer) => ({ docType: "appointment_acceptance", fileName: filename, buffer }));
}

function auditorAcceptance(data: IncorporationPayload, header: string, footer: string): Promise<IncorporationDoc> {
  const auditor = data.auditor || {};
  return packDoc("قبول تعيين مراقب الحسابات وإقرار الاستقلال", header, footer, [
    p(`أقر أنا مراقب الحسابات ${auditor.name || "................................"}، المقيد بسجل مراقبي الحسابات برقم ${auditor.registryNumber || "................................"}، وعنواني ${auditor.address || "................................"}، بقبول تعييني مراقباً لحسابات ${data.tradeNameAr || data.proposedNameAr}.`),
    p(`أقر باستيفاء شروط القيد والاستقلال وعدم وجود مانع قانوني من مباشرة المراجعة، وأتعهد بأداء مهامي وفقاً لأحكام ${lawCitation(data)} والمعايير المهنية والقواعد المنظمة.`),
    p("الاسم: ................................................    رقم القيد: ................................................"),
    p("التوقيع: ................................................    التاريخ: .... / .... / ........"),
  ]).then((buffer) => ({
    docType: "auditor_acceptance",
    fileName: "04_قبول_مراقب_الحسابات.docx",
    buffer,
  }));
}

function accuracyAndAuthorization(
  data: IncorporationPayload,
  fixed: FirmFixedData,
  firmName: string,
  firmAddress: string,
  header: string,
  footer: string,
): Promise<IncorporationDoc> {
  const participants = data.entityType === "sole_proprietorship"
    ? (data.owners.length ? data.owners : data.founders)
    : data.founders;
  const lawyerNames = fixed.lawyer_names || fixed.delegates || "................................";
  const lawFirm = fixed.firm_name || firmName || "................................";
  const address = fixed.firm_address || firmAddress || "................................";
  const registrationAuthorities = data.entityType === "jsc"
    ? "والتسجيل لدى شركة مصر للمقاصة والإيداع والقيد المركزي (MCDR)"
    : "واستيفاء إجراءات الإيداع لدى الجهة المختصة";
  return packDoc("إقرار صحة البيانات وتفويض التأسيس", header, footer, [
    p("أولاً: إقرار صحة البيانات", { bold: true }),
    ...participants.map((person) => p(`أقر أنا ${personIdentity(person)} بصحة البيانات والمستندات المقدمة للتأسيس، وأتحمل المسؤولية القانونية عن صحة ما يخصني منها.`)),
    p("ثانياً: تفويض مكتب المحاماة", { bold: true }),
    p(`نفوض مكتب ${lawFirm}، وعنوانه ${address}، والمحامين المفوضين: ${lawyerNames}، في استكمال إجراءات التأسيس وتقديم ومتابعة الطلبات وسداد الرسوم والتوقيع أمام الشهر العقاري والهيئة العامة للاستثمار والجهات المختصة، و${registrationAuthorities}، واستخراج السجل التجاري والبطاقة الضريبية، في الحدود التي يجيزها التوكيل أو التفويض الرسمي.`),
    p("اسم المفوض: ................................................    الصفة: ................................................"),
    p("التوقيع: ................................................    التاريخ: .... / .... / ........"),
  ]).then((buffer) => ({
    docType: "accuracy_and_firm_authorization",
    fileName: "05_اقرار_صحة_البيانات_وتفويض_التأسيس.docx",
    buffer,
  }));
}

function foreignPersons(data: IncorporationPayload): IncorporationPerson[] {
  const all = [...data.founders, ...data.owners, ...data.managers, ...data.board];
  const seen = new Set<string>();
  return all.filter((person) => {
    if (!isForeignNationality(person.nationality)) return false;
    const key = person.nationalIdOrPassport?.trim() || person.fullName.trim();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function securityClearanceSheet(data: IncorporationPayload, header: string, footer: string): Promise<IncorporationDoc> {
  const people = foreignPersons(data);
  const rows = people.map((person, index) => [
    arabicNumberToWords(index + 1),
    person.fullName,
    person.nationality || "................................",
    person.nationalIdOrPassport || "................................",
    person.partnerRole === "limited_partner" ? "شريك موصي" :
      person.partnerRole === "general_partner" ? "شريك متضامن" :
        data.entityType === "jsc" ? managerRole(person, data.entityType) : "مؤسس / مدير",
    person.shares ? counted(person.shares, data.entityType === "jsc" ? "سهم" : "حصة") : "—",
  ]);
  return packDoc("بيانات الاستعلام الأمني للأطراف الأجانب", header, footer, [
    p(`اسم الكيان: ${data.tradeNameAr || data.proposedNameAr}`),
    buildRtlTable(["م", "الاسم", "الجنسية", "رقم جواز السفر", "الصفة", "الحصص/الأسهم"], rows),
    p("أعدت هذه البيانات لأغراض استكمال إجراءات الاستعلام الأمني عند انطباقها، ولا تعد بذاتها موافقة أو تصريحاً أمنياً."),
  ]).then((buffer) => ({
    docType: "foreign_security_clearance_data",
    fileName: "06_بيانات_الاستعلام_الامني_للاجانب.docx",
    buffer,
  }));
}

function gafiChecklist(data: IncorporationPayload, header: string, footer: string): Promise<IncorporationDoc> {
  const checklist = getIncorporationGafiChecklist(data);
  return packDoc("قائمة مستندات شباك التأسيس - GAFI", header, footer, [
    p(`الكيان: ${data.tradeNameAr || data.proposedNameAr} — الشكل: ${terms(data).charterTerm}.`),
    buildRtlTable(
      ["م", "المستند المطلوب", "حالة المراجعة"],
      checklist.map((item, index) => [arabicNumberToWords(index + 1), item, "☐"]),
    ),
    p("تنبيه مهني: بعد مراجعة هذه البيانات والعقود، تستكمل المصادقة النهائية من خلال بوابة الهيئة، وتطبع النماذج الرسمية على مطبوعات الهيئة العامة للاستثمار وفق إجراءاتها السارية."),
  ]).then((buffer) => ({
    docType: "gafi_window_checklist",
    fileName: "07_قائمة_مستندات_شباك_التأسيس_GAFI.docx",
    buffer,
  }));
}

function partnershipSummary(data: IncorporationPayload, header: string, footer: string): Promise<IncorporationDoc> {
  const limited = data.entityType === "limited_partnership";
  const founders = data.founders;
  const totalShares = data.totalShares ?? founders.reduce((sum, person) => sum + (person.shares || 0), 0);
  const shareValue = data.shareValue ?? 0;
  const capital = data.issuedCapital ?? data.capital;
  return packDoc(limited ? "ملخص عقد شركة توصية بسيطة للشهر والتسجيل" : "ملخص عقد شركة تضامن للشهر والتسجيل", header, footer, [
    p(`الاسم التجاري: ${data.tradeNameAr || data.proposedNameAr}`),
    p(`الشكل القانوني: ${limited ? "شركة توصية بسيطة" : "شركة تضامن"} — القانون: ${LAW_CITATIONS.law_17_1999}`),
    p(`المركز الرئيسي: ${data.hqAddress}`),
    p(`الغرض: ${data.purpose}`),
    p(`المدة: ${arabicNumberToWords(data.durationYears ?? 25)} سنة.`),
    p(`رأس المال: ${money(capital)}، موزع إلى ${counted(totalShares, "حصة")}، قيمة الحصة ${money(shareValue)}.`),
    capTable(founders, shareValue, capital, "حصة"),
    ...(limited ? [
      p(`الشركاء المتضامنون: ${founders.filter((person) => person.partnerRole === "general_partner").map((person) => person.fullName).join("، ")}.`),
      p(`الشركاء الموصون: ${founders.filter((person) => person.partnerRole === "limited_partner").map((person) => person.fullName).join("، ")}، وتقتصر مسؤولية كل منهم على قيمة حصته ولا يباشر الإدارة.`),
    ] : [
      p(`الشركاء المتضامنون المسؤولون عن الإدارة والالتزامات: ${founders.map((person) => person.fullName).join("، ")}.`),
    ]),
    p("يقدم هذا الملخص مع العقد والمستندات الرسمية إلى مكتب الشهر/السجل المختص، وتظل أحكام العقد المسجل والنصوص الآمرة هي المرجع."),
    ...signatures(founders, "توقيعات الشركاء"),
  ]).then((buffer) => ({
    docType: "partnership_contract_summary",
    fileName: "02_ملخص_عقد_الشركة_للشهر_والتسجيل.docx",
    buffer,
  }));
}

export async function generateIncorporationDocumentsBundle(
  input: IncorporationPayload,
  firm: { name: string; address?: string; fixedData?: Partial<FirmFixedData> },
): Promise<{ files: IncorporationDoc[]; zipBuffer: Buffer; zipFileName: string }> {
  const parsed = IncorporationPayloadSchema.safeParse(input);
  if (!parsed.success) throw new Error("بيانات التأسيس غير صالحة لتوليد المستندات.");
  const data = parsed.data;
  const fixedData: FirmFixedData = {
    secretary: "",
    teller1: "",
    teller2: "",
    delegates: "",
    default_new_auditor: "",
    security_agent: "",
    ...firm.fixedData,
    firm_name: firm.fixedData?.firm_name || firm.name,
    firm_address: firm.fixedData?.firm_address || firm.address || "",
  };
  const header = `${fixedData.firm_name || "مكتب المحاماة"} — حزمة مستندات التأسيس`;
  const footer = "مسودة للمراجعة القانونية — لا تغني عن مراجعة النماذج الرسمية واللوائح السارية";
  const files: IncorporationDoc[] = [await primaryDocument(data, header, footer)];
  if (data.entityType === "general_partnership" || data.entityType === "limited_partnership") {
    files.push(await partnershipSummary(data, header, footer));
  }

  const appointments = data.entityType === "jsc"
    ? data.board
    : data.entityType === "llc" || data.entityType === "one_person"
      ? [...data.managers, ...data.founders.filter((person) => person.isManager)]
      : [];
  const appointmentKeys = new Set<string>();
  const appointmentFileNames = getIncorporationAppointmentFileNames(data);
  let appointmentFileIndex = 0;
  for (const [index, manager] of appointments.entries()) {
    const key = manager.nationalIdOrPassport?.trim() || manager.fullName.trim();
    if (!key || appointmentKeys.has(key)) continue;
    appointmentKeys.add(key);
    files.push(await managerAcceptance(
      manager,
      index,
      data,
      header,
      footer,
      appointmentFileNames[appointmentFileIndex],
    ));
    appointmentFileIndex += 1;
  }

  if (data.entityType === "jsc" || (data.entityType === "llc" && data.auditor?.name?.trim())) {
    files.push(await auditorAcceptance(data, header, footer));
  }
  files.push(await accuracyAndAuthorization(
    data,
    fixedData,
    firm.name,
    firm.address || "",
    header,
    footer,
  ));
  if (foreignPersons(data).length) files.push(await securityClearanceSheet(data, header, footer));
  files.push(await gafiChecklist(data, header, footer));

  const zip = new JSZip();
  for (const file of files) zip.file(file.fileName, file.buffer);
  const zipBuffer = Buffer.from(await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
  const zipFileName = `حزمة_تأسيس_${sanitizeFileName(data.tradeNameAr || data.proposedNameAr)}.zip`;
  return { files, zipBuffer, zipFileName };
}
