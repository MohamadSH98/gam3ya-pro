import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

vi.mock("@/lib/config/features", () => ({ ENABLE_BILLING_UI: false }));

import { checkFirmAssemblyQuota } from "../quota";

describe("checkFirmAssemblyQuota", () => {
  it("allows unlimited usage without querying subscription or assembly records when billing UI is disabled", async () => {
    const from = vi.fn();
    const supabase = { from } as unknown as SupabaseClient;

    await expect(checkFirmAssemblyQuota(supabase, "firm-id")).resolves.toEqual({
      allowed: true,
      planName: "غير محدود",
      planId: null,
      usedThisMonth: 0,
      maxAllowed: null,
      status: "active",
      currentPeriodEnd: null,
      remainingDays: 0,
    });
    expect(from).not.toHaveBeenCalled();
  });
});
