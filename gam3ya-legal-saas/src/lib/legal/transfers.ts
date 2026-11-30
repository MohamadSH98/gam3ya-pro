import type { PartnerRecord, ShareTransferItem } from "@/types/legal";
import { isForeignNationality } from "@/lib/utils";

/**
 * يحسب تلقائياً عقود بيع وتنازل الحصص بين الشركاء الخارجين/المتنازلين والشركاء الداخلين/المشترين
 * مع تحديد ما إذا كان المشتري من "الغير" لتفعيل تنبيه حق الاسترداد (المادتان 118 و 119).
 */
export function computeShareTransfers(
  oldPartners: PartnerRecord[],
  newPartners: PartnerRecord[],
  shareValue: number
): ShareTransferItem[] {
  const oldByKey = new Map<string, PartnerRecord>();
  for (const p of oldPartners) {
    const key = (p.id_number || p.commercial_register_number || p.full_name).trim().toLowerCase();
    oldByKey.set(key, p);
  }

  const newByKey = new Map<string, PartnerRecord>();
  for (const p of newPartners) {
    const key = (p.id_number || p.commercial_register_number || p.full_name).trim().toLowerCase();
    newByKey.set(key, p);
  }

  const sellers: Array<{ partner: PartnerRecord; surplus: number }> = [];
  for (const [key, oldP] of oldByKey.entries()) {
    const newP = newByKey.get(key);
    const diff = oldP.shares - (newP?.shares ?? 0);
    if (diff > 0) {
      sellers.push({ partner: oldP, surplus: diff });
    }
  }

  const buyers: Array<{ partner: PartnerRecord; deficit: number; isThirdParty: boolean }> = [];
  for (const [key, newP] of newByKey.entries()) {
    const oldP = oldByKey.get(key);
    const diff = newP.shares - (oldP?.shares ?? 0);
    if (diff > 0) {
      buyers.push({ partner: newP, deficit: diff, isThirdParty: !oldP });
    }
  }

  const transfers: ShareTransferItem[] = [];
  let si = 0;
  let bi = 0;

  while (si < sellers.length && bi < buyers.length) {
    const qty = Math.min(sellers[si].surplus, buyers[bi].deficit);
    if (qty > 0) {
      const s = sellers[si].partner;
      const b = buyers[bi].partner;
      const nominal = Math.round(qty * shareValue * 100) / 100;
      transfers.push({
        seller_name: s.full_name,
        seller_nationality: s.nationality,
        seller_id_number: s.partner_type === "legal" ? (s.commercial_register_number || "") : (s.id_number || ""),
        seller_type: s.partner_type,
        seller_legal_rep: s.legal_representative_name,
        buyer_name: b.full_name,
        buyer_nationality: b.nationality,
        buyer_id_number: b.partner_type === "legal" ? (b.commercial_register_number || "") : (b.id_number || ""),
        buyer_address: isForeignNationality(b.nationality) ? b.nationality : (b.address || ""),
        buyer_type: b.partner_type,
        buyer_legal_rep: b.legal_representative_name,
        shares: qty,
        nominal_value: nominal,
        actual_price: nominal,
        is_to_third_party: buyers[bi].isThirdParty,
      });
      sellers[si].surplus -= qty;
      buyers[bi].deficit -= qty;
    }
    if (sellers[si].surplus === 0) si++;
    if (buyers[bi].deficit === 0) bi++;
  }

  return transfers;
}
