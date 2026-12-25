"use client";

import { useEffect, useRef, useState } from "react";
import { MapCanvas } from "@/components/map/map-canvas";
import { getMapStyleUrl } from "@/lib/env";
import {
  getThemePreference,
  setThemePreference,
  type ThemePreference,
} from "@/lib/theme/preferences";
import { resolveTheme, type ResolvedTheme } from "@/lib/theme/resolve-theme";
import { MapCleanup } from "@/components/map/MapCleanup";
import { MapThemeControl } from "@/components/map/map-theme-control";

interface MapShellProps {
  styleUrl?: string;
}

const DEFAULT_CATEGORIES = {
  general: true,
  recyclables: true,
  plastics: true,
  hazardous: true,
  organic: true,
} as const;

/** Exploration panel containing the map and its controls.
 * Map controls are positioned above the map with accessible touch targets.
 */
const ExplorationPanel = ({
  styleUrl,
  theme,
  categories,
  setCategories,
}: {
  styleUrl: string;
  theme: ResolvedTheme;
  categories: Record<string, boolean>;
  setCategories: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
}) => {
  const [retryNum, setRetryNum] = useState(0);
  // When retryNum changes, change the styleUrl with a cache-buster query param.
  // This forces MapCanvas -> MapViewport remount and map reinitialization.
  const effectiveStyleUrl = `${styleUrl}?_t=${retryNum}`;
  return (
    <main
      className="absolute inset-0 size-full"
      aria-label="Map exploration panel"
    >
      <MapCanvas
        styleUrl={effectiveStyleUrl}
        theme={theme}
        onRetry={() => setRetryNum((n) => n + 1)}
        onLoad={() => {}}
        onError={() => {}}
      />

      <MapCleanup categories={categories} setCategories={setCategories} />
    </main>
  );
};

/** Map shell component with persistent navigation and exploration controls.
 * Provides the island-wide Oʻahu map with theme switching, region exploration,
 * and visibility controls for region polygons and labels.
 *
 * A single MapLibre instance owns the map container (created inside
 * MapCanvas). MapShell coordinates theme, categories, and the map instance
 * reference handed to RegionControls.
 *
 * Theme changes apply paint overrides to the existing MapLibre instance
 * without recreating it — camera position, zoom, bearing, and pitch are
 * preserved across swaps.
 */
export function MapShell({ styleUrl }: MapShellProps = {}) {
  // Hardcode "auto" as the initial preference so the server and client render
  // identical markup during hydration. localStorage is read after mount in the
  // effect below, avoiding hydration mismatches when a saved preference exists.
  const [preference, setPreference] = useState<ThemePreference>("auto");
  const [themeClock, setThemeClock] = useState(0);
  const [categories, setCategories] =
    useState<Record<string, boolean>>(DEFAULT_CATEGORIES);
  const hasHydrated = useRef(false);
  const resolvedStyleUrl = styleUrl ?? getMapStyleUrl();
  const theme: ResolvedTheme = resolveTheme(preference, new Date(themeClock));

  // Sync preference to localStorage once it has been set.
  // Skips the initial mount so the hardcoded "auto" doesn't overwrite a saved
  // preference from localStorage on reload.
  useEffect(() => {
    if (!hasHydrated.current) {
      hasHydrated.current = true;
      return;
    }
    if (typeof window !== "undefined") {
      setThemePreference(preference);
    }
  }, [preference]);

  // Hydrate the saved theme preference from localStorage after mount.
  // Deferred via setTimeout so the state update isn't synchronous within the
  // effect body (which React flags as a cascading-render anti-pattern).
  // Running this during the initial render would diverge from server output
  // and cause a hydration mismatch.
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      const saved = getThemePreference();
      if (saved !== preference) {
        setPreference(saved);
      }
    }, 0);
    return () => clearTimeout(timeoutId);
  }, [preference]);

  // Periodic auto theme re-resolution for "auto" preference.
  // Refreshes the clock every minute so the day/night boundary at 06:00/18:00
  // HST is honored even if the page stays open across the transition.
  useEffect(() => {
    if (preference !== "auto") return;
    const refreshThemeClock = () => setThemeClock(Date.now());
    const timeoutId = setTimeout(refreshThemeClock, 0);
    const intervalId = setInterval(refreshThemeClock, 60_000);
    return () => {
      clearTimeout(timeoutId);
      clearInterval(intervalId);
    };
  }, [preference]);

  return (
    <div className="relative isolate h-dvh w-full overflow-hidden">
      <ExplorationPanel
        styleUrl={resolvedStyleUrl}
        theme={theme}
        categories={categories}
        setCategories={setCategories}
      />

      <MapThemeControl
        theme={theme}
        preference={preference}
        onThemeChange={setPreference}
        className="absolute top-[max(1rem,var(--safe-top,0px))] right-20 z-(--z-controls)"
      />
    </div>
  );
}
