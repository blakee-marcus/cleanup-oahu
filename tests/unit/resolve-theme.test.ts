import { describe, expect, it } from "vitest";
import { resolveTheme, getHonoluluHour } from "@/lib/theme/resolve-theme";

describe("resolveTheme", () => {
  it("returns day for explicit day preference", () => {
    expect(resolveTheme("day", new Date(2026, 0, 1, 0, 0, 0))).toBe("day");
  });

  it("returns night for explicit night preference", () => {
    expect(resolveTheme("night", new Date(2026, 0, 1, 12, 0, 0))).toBe("night");
  });

  describe("auto resolution", () => {
    it("returns day between 06:00 and 18:00 HST", () => {
      // 12:00 HST on Jan 1 2026 = 22:00 UTC on Dec 31 2025
      const noonHST = new Date("2025-12-31T22:00:00Z");
      expect(resolveTheme("auto", noonHST)).toBe("day");
    });

    it("returns night before 06:00 HST", () => {
      // 05:00 HST = 15:00 UTC same day
      const fiveAMHST = new Date("2026-01-01T15:00:00Z");
      expect(resolveTheme("auto", fiveAMHST)).toBe("night");
    });

    it("returns night at and after 18:00 HST", () => {
      // 18:00 HST = 04:00 UTC next day
      const sixPMHST = new Date("2026-01-02T04:00:00Z");
      expect(resolveTheme("auto", sixPMHST)).toBe("night");
    });

    it("returns day exactly at 06:00 HST", () => {
      const sixAMHST = new Date("2026-01-01T16:00:00Z");
      expect(resolveTheme("auto", sixAMHST)).toBe("day");
    });
  });

  it("auto falls back to night when date is invalid", () => {
    // getHonoluluHour falls back to getUTCHours for invalid dates
    expect(resolveTheme("auto", new Date("not-a-date"))).toBe("night");
  });
});

describe("getHonoluluHour", () => {
  it("returns the Honolulu local hour", () => {
    // 2026-01-01T00:00:00Z = 2025-12-31T14:00:00 HST (UTC-10)
    expect(getHonoluluHour(new Date("2026-01-01T00:00:00Z"))).toBe(14);
  });

  it("wraps around midnight", () => {
    // 2026-01-01T10:00:00Z = 2026-01-01T00:00:00 HST
    expect(getHonoluluHour(new Date("2026-01-01T10:00:00Z"))).toBe(0);
  });
});
