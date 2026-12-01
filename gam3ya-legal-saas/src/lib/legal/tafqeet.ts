const ONES = [
  "صفر",
  "واحد",
  "اثنان",
  "ثلاثة",
  "أربعة",
  "خمسة",
  "ستة",
  "سبعة",
  "ثمانية",
  "تسعة",
  "عشرة",
  "أحد عشر",
  "اثنا عشر",
  "ثلاثة عشر",
  "أربعة عشر",
  "خمسة عشر",
  "ستة عشر",
  "سبعة عشر",
  "ثمانية عشر",
  "تسعة عشر",
];

const FEMININE_ONES = [
  "صفر",
  "إحدى",
  "اثنتان",
  "ثلاث",
  "أربع",
  "خمس",
  "ست",
  "سبع",
  "ثمان",
  "تسع",
  "عشر",
];

const TENS = ["", "", "عشرون", "ثلاثون", "أربعون", "خمسون", "ستون", "سبعون", "ثمانون", "تسعون"];
const HUNDREDS = [
  "",
  "مائة",
  "مائتان",
  "ثلاثمائة",
  "أربعمائة",
  "خمسمائة",
  "ستمائة",
  "سبعمائة",
  "ثمانمائة",
  "تسعمائة",
];

const SCALES = [
  { singular: "", dual: "", plural: "", accusative: "" },
  { singular: "ألف", dual: "ألفان", plural: "آلاف", accusative: "ألفاً" },
  { singular: "مليون", dual: "مليونان", plural: "ملايين", accusative: "مليوناً" },
  { singular: "مليار", dual: "ملياران", plural: "مليارات", accusative: "ملياراً" },
  { singular: "تريليون", dual: "تريليونان", plural: "تريليونات", accusative: "تريليوناً" },
];

function underThousand(value: number): string {
  const parts: string[] = [];
  const hundreds = Math.floor(value / 100);
  const remainder = value % 100;

  if (hundreds > 0) parts.push(HUNDREDS[hundreds]);
  if (remainder > 0) {
    const remainderWords = remainder < 20
      ? ONES[remainder]
      : remainder % 10 === 0
        ? TENS[remainder / 10]
        : `${ONES[remainder % 10]} و${TENS[Math.floor(remainder / 10)]}`;
    parts.push(remainderWords);
  }

  return parts.join(" و");
}

export function arabicNumberToWords(value: number): string {
  if (!Number.isSafeInteger(value)) {
    throw new RangeError("القيمة يجب أن تكون عدداً صحيحاً آمناً.");
  }
  if (value < 0) return `سالب ${arabicNumberToWords(Math.abs(value))}`;
  if (value === 0) return ONES[0];

  const groups: number[] = [];
  let remainder = value;
  while (remainder > 0) {
    groups.push(remainder % 1000);
    remainder = Math.floor(remainder / 1000);
  }
  if (groups.length > SCALES.length) {
    throw new RangeError("القيمة تتجاوز الحد المدعوم للتفقيط.");
  }

  const parts: string[] = [];
  for (let scaleIndex = groups.length - 1; scaleIndex >= 0; scaleIndex -= 1) {
    const group = groups[scaleIndex];
    if (group === 0) continue;

    if (scaleIndex === 0) {
      parts.push(underThousand(group));
      continue;
    }

    const scale = SCALES[scaleIndex];
    if (group === 1) {
      parts.push(scale.singular);
    } else if (group === 2) {
      parts.push(scale.dual);
    } else if (group <= 10) {
      parts.push(`${underThousand(group)} ${scale.plural}`);
    } else {
      parts.push(`${underThousand(group)} ${group < 100 ? scale.accusative : scale.singular}`);
    }
  }

  return parts.join(" و");
}

function currencyUnit(value: number): string {
  if (value === 1) return "جنيه مصري واحد";
  if (value === 2) return "جنيهان مصريان";
  const lastTwoDigits = value % 100;
  if (lastTwoDigits >= 3 && lastTwoDigits <= 10) return "جنيهات مصرية";
  if (lastTwoDigits >= 11) return "جنيهاً مصرياً";
  return "جنيه مصري";
}

function piasterUnit(value: number): string {
  if (value === 1) return "قرش واحد";
  if (value === 2) return "قرشان";
  if (value % 100 >= 3 && value % 100 <= 10) return "قروش";
  return "قرشاً";
}

export function tafqeetEGP(value: number): string {
  if (!Number.isFinite(value)) {
    throw new RangeError("قيمة الجنيه المصري يجب أن تكون رقماً صالحاً.");
  }

  const totalPiasters = Math.round(Math.abs(value) * 100);
  if (!Number.isSafeInteger(totalPiasters)) {
    throw new RangeError("قيمة الجنيه المصري تتجاوز الحد المدعوم للتفقيط.");
  }
  const pounds = Math.floor(totalPiasters / 100);
  const piasters = totalPiasters % 100;
  const negative = value < 0 ? "سالب " : "";
  const poundText = `${arabicNumberToWords(pounds)} ${currencyUnit(pounds)}`;
  const piasterText = piasters > 0
    ? ` و${arabicNumberToWords(piasters)} ${piasterUnit(piasters)}`
    : "";

  return `فقط وقدره ${negative}${poundText}${piasterText} لا غير`;
}

function shareCountWords(value: number, unit: "حصة" | "سهم"): string {
  if (value === 1) return unit === "حصة" ? "حصة واحدة" : "سهم واحد";
  if (value === 2) return unit === "حصة" ? "حصتان" : "سهمان";

  if (value >= 3 && value <= 10) {
    const countWord = unit === "حصة" ? FEMININE_ONES[value] : ONES[value];
    return `${countWord} ${unit === "حصة" ? "حصص" : "أسهم"}`;
  }

  if (value === 11) return unit === "حصة" ? "إحدى عشرة حصة" : "أحد عشر سهماً";
  if (value === 12) return unit === "حصة" ? "اثنتا عشرة حصة" : "اثنا عشر سهماً";
  if (value < 20) {
    const numberWords = unit === "حصة"
      ? `${FEMININE_ONES[value - 10]} عشرة`
      : `${ONES[value - 10]} عشر`;
    return `${numberWords} ${unit === "حصة" ? "حصة" : "سهماً"}`;
  }
  if (value < 100) {
    const units = value % 10;
    const tens = TENS[Math.floor(value / 10)];
    const unitWords = units === 0
      ? tens
      : `${unit === "حصة" ? FEMININE_ONES[units] : ONES[units]} و${tens}`;
    return `${unitWords} ${unit === "حصة" ? "حصة" : "سهماً"}`;
  }

  return `${arabicNumberToWords(value)} ${unit}`;
}

export function tafqeetShares(value: number, unit: "حصة" | "سهم" = "حصة"): string {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError("عدد الحصص أو الأسهم يجب أن يكون عدداً صحيحاً غير سالب.");
  }
  return `فقط وقدره ${shareCountWords(value, unit)} لا غير`;
}
