import { describe, expect, it } from "vitest";
import {
  computeFdMaturityValue,
  computeFdValue,
  daysUntil,
  FD_COMPOUNDING_LABELS,
  getEffectiveAmount,
} from "@/lib/fd";

describe("fd utilities", () => {
  it("exports human-readable compounding labels", () => {
    expect(FD_COMPOUNDING_LABELS).toEqual({
      monthly: "Monthly",
      quarterly: "Quarterly",
      half_yearly: "Half-Yearly",
      yearly: "Yearly",
    });
  });

  it("returns principal when inputs are missing or asOf is on/before startDate", () => {
    expect(computeFdValue(100000, 0, "2026-01-01", "quarterly", new Date("2026-06-01T00:00:00Z"))).toBe(100000);
    expect(computeFdValue(100000, 7.5, "2026-06-01", "quarterly", new Date("2026-05-01T00:00:00Z"))).toBe(100000);
    expect(computeFdValue(0, 7.5, "2026-01-01", "quarterly", new Date("2026-06-01T00:00:00Z"))).toBe(0);
  });

  it("computes compound interest across frequencies and caps at maturityDate", () => {
    const start = "2025-01-01";
    const maturity = "2026-01-01";
    const afterMaturity = new Date("2027-01-01T00:00:00Z");

    const atMaturity = computeFdMaturityValue(100000, 8, start, maturity, "quarterly");
    const capped = computeFdValue(100000, 8, start, "quarterly", afterMaturity, maturity);

    expect(capped).toBeCloseTo(atMaturity, 6);
    expect(atMaturity).toBeGreaterThan(108000);
    expect(atMaturity).toBeLessThan(108500);

    const monthly = computeFdMaturityValue(100000, 8, start, maturity, "monthly");
    const yearly = computeFdMaturityValue(100000, 8, start, maturity, "yearly");
    expect(monthly).toBeGreaterThan(atMaturity);
    expect(atMaturity).toBeGreaterThan(yearly);
  });

  it("computes daysUntil accurately", () => {
    const from = new Date("2026-06-10T00:00:00Z");
    expect(daysUntil("2026-06-15", from)).toBe(5);
    expect(daysUntil("2026-06-08", from)).toBe(-2);
  });

  it("computes effective amount for fixed_deposit vs other categories", () => {
    const asOf = new Date("2026-01-01T00:00:00Z");
    const fdAmount = getEffectiveAmount(
      {
        category: "fixed_deposit",
        amount: 50000,
        investedAmount: 50000,
        interestRate: 7,
        startDate: "2025-01-01",
      },
      asOf
    );
    expect(fdAmount).toBeGreaterThan(53500);

    expect(getEffectiveAmount({ category: "equity", amount: 25000 }, asOf)).toBe(25000);
  });
});
