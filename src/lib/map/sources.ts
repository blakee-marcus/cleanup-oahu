interface SourceMetadata {
  id: string;
  attribution: string;
  maxzoom?: number;
}

export type MapSourceConfig = SourceMetadata &
  (
    | { type: "vector"; url: string; data?: never }
    | { type: "geojson"; data: string; url?: never }
  );

export const OPENFREEMAP_SOURCE = {
  id: "openmaptiles",
  type: "vector",
  url: "https://tiles.openfreemap.org/planet",
  maxzoom: 14,
  attribution: "© OpenFreeMap contributors, © OpenStreetMap contributors",
} satisfies MapSourceConfig;

// Synthetic fixture source — testing only. Not authoritative geography.
// Must never be referenced by the production visitor-facing style.
export const OAHU_FIXTURE_SOURCE = {
  id: "oahu-fixture",
  type: "geojson",
  data: "/maps/data/oahu.fixture.geojson",
  attribution:
    "© cleanup-oahu fixture (deterministic local data, not authoritative geography)",
} satisfies MapSourceConfig;
