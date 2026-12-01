import { describe, expect, it } from "vitest";
import {
  COMMERCIAL_REGISTER_WARNING,
  isCommercialRegisterOver90Days,
} from "../commercial-register";

describe("commercial register validity", () => {
  const today = new Date("2026-04-01T12:00:00.000Z");

  it("warns only when the recorded extract date is more than 90 days old", () => {
    expect(isCommercialRegisterOver90Days("2026-01-01", today)).toBe(false);
    expect(isCommercialRegisterOver90Days("2025-12-31", today)).toBe(true);
    expect(COMMERCIAL_REGISTER_WARNING).toContain("مر أكثر من 3 أشهر");
  });

  it("does not warn for missing, invalid, or future dates", () => {
    expect(isCommercialRegisterOver90Days(null, today)).toBe(false);
    expect(isCommercialRegisterOver90Days("2026-02-31", today)).toBe(false);
    expect(isCommercialRegisterOver90Days("2026-04-02", today)).toBe(false);
  });
});
