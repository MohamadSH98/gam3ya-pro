export interface CapTablePartner {
  id: string;
  name: string;
  shares: number;
}

export interface CapTableRow extends CapTablePartner {
  percentage: number;
  capital: number;
}

export interface CapTableResult {
  beforeCapTable: CapTableRow[];
  afterCapTable: CapTableRow[];
  totalShares: number;
  totalCapital: number;
  exitedPartners: string[];
  error?: string;
}

export interface CapitalIncreaseInput {
  partners: CapTablePartner[];
  totalNewShares: number;
  newCapital: number;
  shareValue: number;
  allocationMode: "proportional" | "custom";
  allocations?: Array<{ partnerId: string; shares: number }>;
  newPartners?: CapTablePartner[];
}

export interface ShareTransferInput {
  partners: CapTablePartner[];
  sellerId: string;
  buyerId?: string;
  buyerName: string;
  transferredShares: number;
  shareValue: number;
}

function isValidShareCount(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 0;
}

function moneyToMinorUnits(value: number): number | null {
  if (!Number.isFinite(value) || Math.abs(value) > Number.MAX_SAFE_INTEGER / 100) return null;
  const scaled = value * 100;
  const minor = Math.round(scaled);
  if (Math.abs(scaled - minor) > 1e-8) return null;
  return Number.isSafeInteger(minor) ? minor : null;
}

function validPartners(partners: CapTablePartner[]): boolean {
  return partners.every((partner) =>
    Boolean(partner.id) &&
    isValidShareCount(partner.shares) &&
    partner.shares >= 0
  ) && Number.isSafeInteger(partners.reduce((sum, partner) => sum + partner.shares, 0));
}

function roundPercentages(partners: CapTablePartner[]): CapTableRow[] {
  const totalShares = partners.reduce((sum, partner) => sum + BigInt(partner.shares), 0n);
  if (totalShares === 0n) {
    return partners.map((partner) => ({ ...partner, percentage: 0, capital: 0 }));
  }

  const bases = partners.map((partner, index) => {
    const numerator = BigInt(partner.shares) * 10_000n;
    return { index, basisPoints: numerator / totalShares, remainder: numerator % totalShares };
  });
  const remaining = Number(10_000n - bases.reduce((sum, item) => sum + item.basisPoints, 0n));
  const ranking = [...bases].sort((a, b) =>
    a.remainder === b.remainder ? a.index - b.index : a.remainder > b.remainder ? -1 : 1
  );
  for (let index = 0; index < remaining; index += 1) ranking[index].basisPoints += 1n;
  const basisPoints = new Map(bases.map((item) => [item.index, item.basisPoints]));

  return partners.map((partner, index) => ({
    ...partner,
    percentage: Number(basisPoints.get(index) || 0n) / 100,
    capital: partner.shares,
  }));
}

export function buildCapTableRows(partners: CapTablePartner[], shareValue: number): CapTableRow[] {
  const shareValueMinor = moneyToMinorUnits(shareValue);
  return roundPercentages(partners).map((row) => ({
    ...row,
    capital: shareValueMinor === null
      ? Number.NaN
      : Number(BigInt(row.shares) * BigInt(shareValueMinor)) / 100,
  }));
}

function buildResult(
  before: CapTablePartner[],
  after: CapTablePartner[],
  shareValue: number,
  exitedPartners: string[] = [],
): CapTableResult {
  const shareValueMinor = moneyToMinorUnits(shareValue);
  const afterCapitalMinor = shareValueMinor === null
    ? null
    : after.reduce((sum, partner) => sum + BigInt(partner.shares) * BigInt(shareValueMinor), 0n);
  if (afterCapitalMinor === null || afterCapitalMinor > BigInt(Number.MAX_SAFE_INTEGER)) {
    return failed("تجاوزت قيمة رأس المال النطاق الحسابي الآمن.");
  }
  const beforeCapTable = buildCapTableRows(before, shareValue);
  const afterCapTable = buildCapTableRows(after, shareValue);
  return {
    beforeCapTable,
    afterCapTable,
    totalShares: after.reduce((sum, partner) => sum + partner.shares, 0),
    totalCapital: Number(afterCapitalMinor) / 100,
    exitedPartners,
  };
}

function failed(error: string): CapTableResult {
  return { beforeCapTable: [], afterCapTable: [], totalShares: 0, totalCapital: 0, exitedPartners: [], error };
}

export function calculateCapitalIncreaseCapTable(input: CapitalIncreaseInput): CapTableResult {
  if (!validPartners(input.partners) || !validPartners(input.newPartners || [])) {
    return failed("بيانات الشركاء أو عدد الحصص غير صالح.");
  }
  if (!Number.isSafeInteger(input.totalNewShares) || input.totalNewShares <= 0 ||
      moneyToMinorUnits(input.shareValue) === null || input.shareValue <= 0) {
    return failed("أدخل إجمالي عدد حصص/أسهم موجباً وقيمة اسمية صحيحة.");
  }

  const newCapitalMinor = moneyToMinorUnits(input.newCapital);
  const shareValueMinor = moneyToMinorUnits(input.shareValue);
  const currentShares = input.partners.reduce((sum, partner) => sum + BigInt(partner.shares), 0n);
  if (BigInt(input.totalNewShares) <= currentShares) {
    return failed("يجب أن يزيد إجمالي الحصص/الأسهم بعد التعديل عن الإجمالي الحالي.");
  }
  const expectedCapitalMinor = shareValueMinor === null
    ? null
    : BigInt(input.totalNewShares) * BigInt(shareValueMinor);
  if (
    newCapitalMinor === null ||
    expectedCapitalMinor === null ||
    expectedCapitalMinor > BigInt(Number.MAX_SAFE_INTEGER) ||
    newCapitalMinor !== Number(expectedCapitalMinor)
  ) {
    return failed("يجب أن يساوي رأس المال الجديد إجمالي الحصص/الأسهم الجديدة مضروباً في القيمة الاسمية.");
  }

  let after: CapTablePartner[];
  if (input.allocationMode === "proportional") {
    const totalExistingShares = input.partners.reduce((sum, partner) => sum + BigInt(partner.shares), 0n);
    if (totalExistingShares <= 0n) return failed("لا يمكن توزيع الزيادة نسبياً دون هيكل حصص قائم.");
    const allocations = input.partners.map((partner, index) => {
      const numerator = BigInt(input.totalNewShares) * BigInt(partner.shares);
      return {
        partner,
        index,
        shares: Number(numerator / totalExistingShares),
        remainder: numerator % totalExistingShares,
      };
    });
    const unallocated = input.totalNewShares - allocations.reduce((sum, item) => sum + item.shares, 0);
    const ranked = [...allocations].sort((a, b) =>
      a.remainder === b.remainder ? a.index - b.index : a.remainder > b.remainder ? -1 : 1
    );
    for (let index = 0; index < unallocated; index += 1) ranked[index].shares += 1;
    after = allocations.map(({ partner, shares }) => ({ ...partner, shares }));
  } else {
    const allocations = input.allocations || [];
    const allocationIds = new Set(allocations.map((item) => item.partnerId));
    const allocatedShares = allocations.reduce((sum, item) => sum + item.shares, 0) +
      (input.newPartners || []).reduce((sum, partner) => sum + partner.shares, 0);
    if (!allocations.every((item) => Number.isSafeInteger(item.shares) && item.shares >= 0) ||
        allocations.length !== input.partners.length ||
        allocationIds.size !== allocations.length ||
        input.partners.some((partner) => !allocationIds.has(partner.id)) ||
        !Number.isSafeInteger(allocatedShares) ||
        allocatedShares !== input.totalNewShares) {
      return failed("يجب أن يساوي مجموع التوزيعات المخصصة إجمالي الحصص/الأسهم الجديدة.");
    }
    after = input.partners.map((partner) => ({
      ...partner,
      shares: allocations.find((allocation) => allocation.partnerId === partner.id)?.shares || 0,
    }));
    for (const added of input.newPartners || []) {
      if (!added.name.trim() || !added.id || after.some((partner) => partner.id === added.id)) {
        return failed("أدخل اسماً وهوية مميزين للشريك الجديد.");
      }
      after.push({ ...added });
    }
  }

  return buildResult(input.partners, after, input.shareValue);
}

export function calculateShareTransferCapTable(input: ShareTransferInput): CapTableResult {
  if (!validPartners(input.partners) || !isValidShareCount(input.transferredShares) ||
      input.transferredShares <= 0 || moneyToMinorUnits(input.shareValue) === null || input.shareValue <= 0) {
    return failed("أدخل عدد حصص/أسهم وقيمة اسمية صحيحة.");
  }
  const seller = input.partners.find((partner) => partner.id === input.sellerId);
  if (!seller || input.transferredShares > seller.shares) {
    return failed("عدد الحصص/الأسهم المتنازل عنها يتجاوز رصيد المتنازل.");
  }

  const after = input.partners.map((partner) => ({ ...partner }));
  const afterSeller = after.find((partner) => partner.id === input.sellerId)!;
  afterSeller.shares -= input.transferredShares;
  const buyerCandidate = input.partners.find((partner) =>
    (input.buyerId && partner.id === input.buyerId) ||
    (!input.buyerId && partner.name === input.buyerName)
  );
  if (buyerCandidate?.id === input.sellerId) {
    return failed("لا يجوز أن يكون المتنازل هو المشتري.");
  }
  const exitedPartners = afterSeller.shares === 0 ? [afterSeller.id] : [];
  const retained = after.filter((partner) => partner.shares > 0);
  const buyer = retained.find((partner) =>
    (input.buyerId && partner.id === input.buyerId) ||
    (!input.buyerId && partner.name === input.buyerName)
  );

  if (buyer) {
    buyer.name = input.buyerName.trim() || buyer.name;
    buyer.shares += input.transferredShares;
  } else {
    if (!input.buyerName.trim() || input.buyerId === input.sellerId) {
      return failed("أدخل بيانات صحيحة للمشتري.");
    }
    const buyerId = input.buyerId || `buyer-${input.buyerName.trim()}`;
    if (retained.some((partner) => partner.id === buyerId)) {
      return failed("رقم تعريف المشتري مستخدم بالفعل لشريك آخر.");
    }
    retained.push({
      id: buyerId,
      name: input.buyerName.trim(),
      shares: input.transferredShares,
    });
  }

  return buildResult(input.partners, retained, input.shareValue, exitedPartners);
}
