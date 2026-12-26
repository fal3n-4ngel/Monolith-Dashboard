import { describe, expect, it } from "vitest";
import { formatCompactINR, formatINR, formatPercentage } from "@/lib/formatters";

describe("formatters", () => {
  it("formats INR with en-IN grouping and fraction bounds", () => {
    expect(formatINR(150000)).toBe("₹1,50,000");
    expect(formatINR(150000.5, 2, 2)).toBe("₹1,50,000.50");
    expect(formatINR(Number.NaN)).toBe("₹0");
  });

  it("formats compact INR", () => {
    expect(formatCompactINR(Number.NaN)).toBe("₹0");
    expect(formatCompactINR(150000)).toMatch(/^₹/);
  });

  it("formats percentages with optional plus sign", () => {
    expect(formatPercentage(5.5, 2, true)).toBe("+5.50%");
    expect(formatPercentage(-2, 1, true)).toBe("-2.0%");
    expect(formatPercentage(0, 2, true)).toBe("0.00%");
    expect(formatPercentage(Number.NaN)).toBe("0%");
  });
});
