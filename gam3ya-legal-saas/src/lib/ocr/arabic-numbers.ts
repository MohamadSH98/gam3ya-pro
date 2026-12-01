function normalizeDigits(value: string) {
  return value
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)));
}

export function normalizeEgyptianNumber(value: string | number | null | undefined): string | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value === "number") {
    if (!Number.isFinite(value) || value < 0 || !Number.isSafeInteger(value)) {
      throw new Error("تعذر تحويل أحد المبالغ أو الأعداد إلى رقم صحيح آمن.");
    }
    return String(value);
  }

  const normalized = normalizeDigits(value).trim().replace(/[٬,،\s]/g, "");
  if (!normalized) return undefined;
  if (/^\d+(?:\.\d+)?$/.test(normalized)) {
    const number = Number(normalized);
    if (!Number.isSafeInteger(number) || number < 0) {
      throw new Error("يجب أن تكون المبالغ وأعداد الحصص أرقاماً صحيحة.");
    }
    return String(number);
  }

  const words = normalizeDigits(value).replace(/[،,]/g, " ").trim();
  const millionMatch = words.match(/(\d+(?:\.\d+)?)\s*مليون/);
  if (/مليون/.test(words)) {
    const leadingFraction = /(?:نص|نصف)\s*مليون/.test(words)
      ? 500_000
      : /ربع\s*مليون/.test(words) ? 250_000 : 1_000_000;
    const base = millionMatch
      ? Number(millionMatch[1]) * 1_000_000
      : leadingFraction;
    const trailingFraction = /مليون\s*(?:و)?\s*(?:نص|نصف)/.test(words)
      ? 500_000
      : /مليون\s*(?:و)?\s*ربع/.test(words) ? 250_000 : 0;
    const result = base + trailingFraction;
    if (Number.isSafeInteger(result)) return String(result);
  }
  if (/(?:مية|مائة|مئه|مئتا|مائتا)\s*أ?لف/.test(words)) return "100000";
  if (/(?:مئتين|مائتين|ميتين)\s*أ?لف/.test(words)) return "200000";
  const thousand = words.match(/(\d+(?:\.\d+)?)\s*أ?لف/);
  if (thousand) {
    const result = Number(thousand[1]) * 1000;
    if (Number.isSafeInteger(result)) return String(result);
  }
  if (/(?:نص|نصف)\s*أ?لف/.test(words)) return "500";
  throw new Error("تعذر فهم أحد المبالغ أو الأعداد المكتوبة بالكلمات. يرجى إدخاله بالأرقام.");
}
