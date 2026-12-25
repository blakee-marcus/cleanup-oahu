import type { LngLatBoundsLike, LngLatLike } from "maplibre-gl";

export const OAHU_CENTER: LngLatLike = [-157.96, 21.48];

export const OAHU_BOUNDS: LngLatBoundsLike = [
  [-158.3, 21.2],
  [-157.6, 21.75],
];

export const MAP_ZOOM_LEVELS = {
  overview: 9,
  regional: 11,
  neighborhood: 13,
  buildings: 15,
  maximum: 18,
} as const;

export const MAP_CONFIG = {
  center: OAHU_CENTER,
  bounds: OAHU_BOUNDS,

  initialZoom: 9.5,
  minZoom: 8,
  maxZoom: MAP_ZOOM_LEVELS.maximum,

  initialPitch: 0,
  maxPitch: 60,
  initialBearing: 0,

  overviewPadding: 48,
  cameraDuration: 350,

  renderWorldCopies: false,
} as const;
