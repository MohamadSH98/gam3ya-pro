function egyptTodayIso(now: Date): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Africa/Cairo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const value = (type: string) => parts.find((part) => part.type === type)?.value || "";
  return `${value("year")}-${value("month")}-${value("day")}`;
}

function dateToUtcDay(value: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  const timestamp = Date.UTC(year, month - 1, day);
  const parsed = new Date(timestamp);
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) return null;
  return Math.floor(timestamp / 86_400_000);
}

export function isCommercialRegisterOver90Days(
  registerDate: string | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!registerDate) return false;
  const registerDay = dateToUtcDay(registerDate);
  const todayDay = dateToUtcDay(egyptTodayIso(now));
  return registerDay !== null && todayDay !== null && todayDay - registerDay > 90;
}

export const COMMERCIAL_REGISTER_WARNING =
  "تنبيه هيئة الاستثمار: مر أكثر من 3 أشهر على تاريخ مستخرج السجل التجاري — يلزم استخراج سجل حديث قبل التقديم على الشباك";
