import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildCycleHistory,
  getIstDateString,
  getNextFutureBillingDate,
  getSalaryCycleRange,
  resolvePayCycle,
  toLocalDateStr,
} from "@/lib/dates";

describe("dates utilities", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("formats local dates as YYYY-MM-DD without UTC drift", () => {
    expect(toLocalDateStr(new Date(2026, 0, 5))).toBe("2026-01-05");
    expect(toLocalDateStr(new Date(2026, 11, 25))).toBe("2026-12-25");
  });

  it("rolls past billing dates forward by cycle", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 5, 15, 12, 0, 0));

    expect(getNextFutureBillingDate("", "monthly")).toBe("");
    expect(getNextFutureBillingDate("invalid-date", "monthly")).toBe("invalid-date");
    expect(getNextFutureBillingDate("2026-03-20", "monthly")).toBe("2026-06-20");
    expect(getNextFutureBillingDate("2024-07-01", "yearly")).toBe("2026-07-01");
    expect(getNextFutureBillingDate("2026-06-01", "weekly")).toBe("2026-06-15");
    expect(getNextFutureBillingDate("2026-06-01", "one_time")).toBe("2026-06-01");
  });

  it("computes salary cycle range before and on/after salaryDay", () => {
    expect(getSalaryCycleRange(25, new Date(2026, 5, 25))).toEqual({
      startStr: "2026-06-25",
      endStr: "2026-07-24",
    });

    expect(getSalaryCycleRange(25, new Date(2026, 5, 10))).toEqual({
      startStr: "2026-05-25",
      endStr: "2026-06-24",
    });
  });

  it("snaps pay cycle boundaries to logged paydays within 7 days", () => {
    const salaryLog = {
      "2026-05": { date: "2026-05-22", amount: 100000 },
      "2026-06": { date: "2026-06-24", amount: 105000 },
      "2026-07": { date: "2026-07-24", amount: 105000 },
    };

    const resolved = resolvePayCycle(25, salaryLog, new Date(2026, 5, 26));
    expect(resolved).toEqual({
      startStr: "2026-06-24",
      endStr: "2026-07-23",
      loggedAmount: 105000,
      prevStartStr: "2026-05-22",
      prevEndStr: "2026-06-23",
    });
  });

  it("builds contiguous multi-cycle history backward", () => {
    const history = buildCycleHistory(25, undefined, 3, new Date(2026, 5, 26));
    expect(history).toHaveLength(3);
    expect(history[0].startStr).toBe("2026-06-25");
    expect(history[1].startStr).toBe("2026-05-25");
    expect(history[1].endStr).toBe("2026-06-24");
    expect(history[2].startStr).toBe("2026-04-25");
    expect(history[2].endStr).toBe("2026-05-24");
  });

  it("computes IST date string", () => {
    // 2026-06-15 20:00:00 UTC is 2026-06-16 01:30:00 IST
    const utcDate = new Date("2026-06-15T20:00:00Z");
    expect(getIstDateString(utcDate)).toBe("2026-06-16");
  });
});
