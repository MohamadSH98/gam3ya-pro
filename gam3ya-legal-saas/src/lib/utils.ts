import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function formatDateDMY(isoDate?: string | null): string {
  if (!isoDate) return "";
  const parts = isoDate.split("T")[0].split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function getArabicDayName(isoDate?: string | null): string {
  if (!isoDate) return "";
  const d = new Date(`${isoDate.split("T")[0]}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return "";
  const days = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
  return days[d.getUTCDay()];
}

export function subtractDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate.split("T")[0]}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().split("T")[0];
}

export function diffDays(earlierIso: string, laterIso: string): number {
  const a = new Date(`${earlierIso.split("T")[0]}T12:00:00Z`).getTime();
  const b = new Date(`${laterIso.split("T")[0]}T12:00:00Z`).getTime();
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

export function isForeignNationality(nationality?: string | null): boolean {
  if (!nationality) return false;
  const normalized = nationality.trim().toLowerCase();
  const egyptianVariants = ["مصري", "مصرية", "مصري الجنسية", "مصرية الجنسية", "egyptian", "egypt"];
  return !egyptianVariants.includes(normalized);
}

/**
 * Sanitize filenames to prevent Path Traversal and HTTP Header Injection
 */
export function sanitizeFileName(name: string): string {
  return (
    name
      .replace(/[\r\n\0/\\?%*:|"<>]/g, "-")
      .replace(/\.\./g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 140) || "document"
  );
}

export function formatEGP(amount: number): string {
  return new Intl.NumberFormat("ar-EG", { maximumFractionDigits: 2 }).format(amount);
}
