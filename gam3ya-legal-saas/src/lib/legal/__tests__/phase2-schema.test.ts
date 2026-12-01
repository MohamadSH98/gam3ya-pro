import { describe, expect, it } from "vitest";
import { isPhase2MigrationMissing } from "../phase2-schema";

describe("Phase 2A migration detection", () => {
  it("detects missing migration objects returned by Postgres and PostgREST", () => {
    expect(isPhase2MigrationMissing({ code: "42703", message: "column synced_to_company_at does not exist" })).toBe(true);
    expect(isPhase2MigrationMissing({ code: "PGRST205", message: "Could not find table public.company_annotations" })).toBe(true);
  });

  it("does not classify unrelated query errors as missing migration", () => {
    expect(isPhase2MigrationMissing({ code: "42501", message: "permission denied" })).toBe(false);
    expect(isPhase2MigrationMissing(null)).toBe(false);
  });
});
