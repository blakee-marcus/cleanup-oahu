import type { AllPaintProperties } from "@maplibre/maplibre-gl-style-spec";

/// Daytime and nighttime map color tokens for the Oʻahu basemap.
// These values approximate the supplied design references. MapLibre style JSON
// cannot resolve CSS custom properties, so colors are supplied as explicit hex
// values here and applied to layer paint properties via `map.setPaintProperty`
// when the theme changes (without recreating the MapLibre instance).

export type MapTheme = "day" | "night";

export interface ThemePaintOverrides {
  [layerId: string]: Partial<AllPaintProperties>;
}

// Daytime palette: muted turquoise water, pale neutral land, desaturated
// blue-gray buildings, muted green vegetation, light local roads, pale yellow
// highways, readable dark labels.
export const DAY_PAINTS: ThemePaintOverrides = {
  background: { "background-color": "#91AE9E" },
  "water-fill": { "fill-color": "#151D32" },
  "land-fill": { "fill-color": "#91AE9E" },
  "landuse-residential": { "fill-color": "#E5E7E9" },
  "landuse-commercial": { "fill-color": "#D4DADF" },
  "landuse-industrial": { "fill-color": "#CED4DA" },
  "landuse-retail": { "fill-color": "#C9D2D8" },
  "road-highway": { "line-color": "#E9EEEB" },
  "road-highway-casing": { "line-color": "#2A3A4A" },
  "road-secondary": { "line-color": "#C6D5CC" },
  "road-residential": { "line-color": "#C6D5CC" },
  "place-label-settlement": {
    "text-color": "#3A4A5A",
    "text-halo-color": "#F1F3F8",
  },
  "place-label-region": {
    "text-color": "#2A3A4A",
    "text-halo-color": "#F1F3F8",
  },
  "place-label-city": {
    "text-color": "#101B24",
    "text-halo-color": "#F1F3F8",
  },
  "place-label-settlement-other": {
    "text-color": "#3A4A5A",
    "text-halo-color": "#F1F3F8",
  },
  // Region polygon and label layers — day
  "region-polygon": { "fill-color": "#2A3A4A", "fill-opacity": 0.05 },
  "region-label": {
    "text-color": "#2A3A4A",
    "text-halo-color": "#F1F3F8",
    "text-halo-width": 2,
  },
};

// Nighttime palette: deep navy water, dark land, desaturated blue buildings,
// muted green terrain, muted local roads, pale highways, readable light labels.
export const NIGHT_PAINTS: ThemePaintOverrides = {
  background: { "background-color": "#1D2940" },
  "water-fill": { "fill-color": "#10182E" },
  "land-fill": { "fill-color": "#1D2940" },
  "landuse-residential": { "fill-color": "#2A3A4A" },
  "landuse-commercial": { "fill-color": "#343D44" },
  "landuse-industrial": { "fill-color": "#3A4147" },
  "landuse-retail": { "fill-color": "#363D44" },
  "road-highway": { "line-color": "#B4BAC5" },
  "road-highway-casing": { "line-color": "#10182E" },
  "road-secondary": { "line-color": "#7E899C" },
  "road-residential": { "line-color": "#7E899C" },
  "place-label-settlement": {
    "text-color": "#F1F3F8",
    "text-halo-color": "#090B18",
  },
  "place-label-region": {
    "text-color": "#F1F3F8",
    "text-halo-color": "#090B18",
  },
  "place-label-city": {
    "text-color": "#F1F3F8",
    "text-halo-color": "#090B18",
  },
  "place-label-settlement-other": {
    "text-color": "#D4D8E7",
    "text-halo-color": "#090B18",
  },
  // Region polygon and label layers — night
  "region-polygon": { "fill-color": "#2A3A4A", "fill-opacity": 0.05 },
  "region-label": {
    "text-color": "#F1F3F8",
    "text-halo-color": "#090B18",
    "text-halo-width": 2.5,
  },
};

export const THEME_PAINTS: Record<MapTheme, ThemePaintOverrides> = {
  day: DAY_PAINTS,
  night: NIGHT_PAINTS,
};

export const DEFAULT_THEME: MapTheme = "night";
