"use client";

import type { Map as MapLibreMap } from "maplibre-gl";
import type { AllPaintProperties } from "@maplibre/maplibre-gl-style-spec";
import { useEffect } from "react";

import { THEME_PAINTS } from "@/lib/map/themes";
import { resolveTheme, type ThemePreference } from "@/lib/theme/resolve-theme";

interface UseMapThemeOptions {
  map: MapLibreMap | null;
  preference: ThemePreference;
}

export function useMapTheme({ map, preference }: UseMapThemeOptions) {
  useEffect(() => {
    if (!map) return;

    const paints = THEME_PAINTS[resolveTheme(preference)];

    // Region layers may arrive after the initial style. Compare before writing
    // because paint changes themselves can emit styledata.
    function applyTheme() {
      if (!map?.style) return;

      for (const [id, properties] of Object.entries(paints)) {
        if (!map.getLayer(id)) continue;

        for (const name of Object.keys(properties) as Array<
          keyof AllPaintProperties
        >) {
          const value = properties[name];
          if (value === undefined) continue;
          if (map.getPaintProperty(id, name) !== value) {
            map.setPaintProperty(id, name, value);
          }
        }
      }
    }

    map.on("styledata", applyTheme);
    applyTheme();

    return () => {
      map.off("styledata", applyTheme);
    };
  }, [map, preference]);
}
