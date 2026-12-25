// Persistent theme preference stored in localStorage.
//
// The preference survives page reloads and is read on the client after
// hydration. Server-side rendering defaults to "auto" until the client can
// read localStorage, avoiding hydration mismatches.

const PREF_KEY = "cleanup-oahu:map-theme";

export type ThemePreference = "auto" | "day" | "night";

export function getThemePreference(): ThemePreference {
  if (typeof window === "undefined") return "auto";
  const stored = window.localStorage.getItem(PREF_KEY);
  if (stored === "auto" || stored === "day" || stored === "night") {
    return stored;
  }
  return "auto";
}

export function setThemePreference(preference: ThemePreference): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(PREF_KEY, preference);
}
