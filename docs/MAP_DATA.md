# Map Data — Oʻahu Map

## Providers

| Source                | Intended use                              | Status                                        |
| --------------------- | ----------------------------------------- | --------------------------------------------- |
| OpenFreeMap           | Initial vector basemap                    | **Validated** — production vector tile source |
| OpenStreetMap         | Underlying geographic information         | Source data for OpenFreeMap                   |
| CartoDB Positron      | Fallback basemap style                    | Unvalidated                                   |
| Protomaps             | Potential self-hosted tile infrastructure | Future consideration                          |
| Hawaiʻi Statewide GIS | Local geographic boundaries               | Future consideration                          |

## Current style

`public/maps/styles/oahu.json` — MapLibre Style Specification v8.

**Source:** OpenFreeMap vector tiles via TileJSON endpoint
`https://tiles.openfreemap.org/planet` (maxzoom 14)

**Layers:** background, water-fill, land-fill, road-highway, road-local, place-label, building

**Attribution:** © OpenFreeMap contributors, © OpenStreetMap contributors

## Theme system

Daytime and nighttime paint-property overrides are defined in `src/lib/map/themes.ts`
and applied via `map.setPaintProperty` without recreating the MapLibre instance.

Theme preference (`auto`, `day`, `night`) is persisted in `localStorage` under key
`cleanup-oahu:map-theme`. Automatic theme resolves using Pacific/Honolulu local time
(06:00–18:00 HST = daytime).

## Geographic requirements

- Render geographically accurate coastlines — **implemented** (land-fill + coastline-line layers)
- Render highways and local roads as separate visual layers — **implemented** (road-highway, road-local layers)
- Preserve accurate geographic coordinates (Oʻahu center: `[-157.96, 21.48]`, bounds: `[[-158.3, 21.2], [-157.6, 21.75]]`) — **implemented**
- Preserve Hawaiian place names — **implemented** (place-label layer with name/name:en fields)
- Support additional GeoJSON sources — architecture supports this
- Retain required geographic attribution — **implemented** (OpenFreeMap + OpenStreetMap attribution)
- Document source licensing and attribution requirements — **documented above**

## Known limitations

- OpenFreeMap tile coverage for remote areas may be sparse — tiles return empty (0-byte) responses outside covered regions
- Building extrusions and 3D terrain deferred to subsequent milestone
- Custom region polygons deferred to subsequent milestone
- Dynamic sunlight/astronomical calculations deferred (fixed hours used for auto theme)

## Test coverage

- `tests/e2e/map-geographic.spec.ts` — 11 tests: dimensions, style load, source verification, layer registration, feature rendering, camera bounds, resize, zoom, recenter, reload, screenshot evidence
- `tests/e2e/map-theme.spec.ts` — 5 tests: control presence, preference persistence, paint property application, camera preservation, mobile viewport
- `tests/unit/resolve-theme.test.ts` — 9 tests: theme resolution boundaries, Honolulu hour calculation
- All tests verified on Chromium, Firefox, and WebKit
