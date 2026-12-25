// Automatic theme resolution for the Oʻahu map.
//
// Uses Pacific/Honolulu local time so the theme reflects the island's local
// environment rather than the visitor's device timezone. Fixed day/night
// boundaries (06:00–18:00 HST day, 18:00–06:00 HST night) are sufficient for
// the MVP; sunrise/sunset calculations can be introduced later.

export type ThemePreference = "auto" | "day" | "night";
export type ResolvedTheme = "day" | "night";

const DAY_START_HOUR = 6; // 06:00 HST
const DAY_END_HOUR = 18; // 18:00 HST

// Returns the hour of the day (0-23) in Pacific/Honolulu local time.
export function getHonoluluHour(date?: Date): number {
  const now = date ?? new Date();
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: "Pacific/Honolulu",
      hour: "numeric",
      hour12: false,
    }).formatToParts(now);
    const hourPart = parts.find((p) => p.type === "hour");
    return hourPart ? parseInt(hourPart.value, 10) : now.getUTCHours();
  } catch {
    // Invalid date or unsupported time zone — fall back to UTC hour.
    return now.getUTCHours();
  }
}

// Resolves a theme preference to a concrete day/night theme.
// - "day" -> daytime map
// - "night" -> nighttime map
// - "auto" -> daytime between 06:00 and 18:00 HST, nighttime otherwise
export function resolveTheme(
  preference: ThemePreference,
  date?: Date,
): ResolvedTheme {
  if (preference === "day") return "day";
  if (preference === "night") return "night";
  const hour = getHonoluluHour(date);
  return hour >= DAY_START_HOUR && hour < DAY_END_HOUR ? "day" : "night";
}
