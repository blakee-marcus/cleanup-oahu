# Island-wide map visual specification — Oʻahu basemap

**Owner:** Iris (visual direction, palette, typography, design acceptance)  
**Implementation owner:** Coeus  
**Date:** 2026-12-17  
**Status:** Approved for implementation

## 1. Purpose

This document is the single source of visual truth for the stylized island-wide overview of Oʻahu. It translates the 2026-12-16 19:59 design paste into concrete palette values, layer ordering, zoom-dependent paint/layout expressions, typography choices, and recenter behavior that Coeus can implement directly against `public/maps/styles/oahu.json` and `src/lib/map/themes.ts`.

## 2. Preserved constraints

- Keep the existing architecture: **Next.js + MapLibre GL + OpenFreeMap vector tiles**.
- No fabricated geography, no fog-of-war, no game-specific UI chrome.
- Colors in the style JSON are explicit hex values (MapLibre does not resolve CSS custom properties).
- Theme changes must continue to flow through `map.setPaintProperty` so camera position is preserved.
- This is a visual spec only — no MapLibre code changes are made in this task.

## 3. Daytime palette

| Token              | Hex       | MapLibre usage                  |
| ------------------ | --------- | ------------------------------- |
| `deep-ocean`       | `#151D32` | `background`, `water-fill`      |
| `coastal-water`    | `#6AAFC5` | `coastline-line` (coastal halo) |
| `base-land`        | `#91AE9E` | `land-fill`                     |
| `forest`           | `#779985` | `landcover-forest`              |
| `urban`            | `#BEC5C9` | `landuse-urban`                 |
| `beaches`          | `#DDD6AF` | `landcover-beach`               |
| `major-roads`      | `#E9EEEB` | `road-highway`                  |
| `minor-roads`      | `#C6D5CC` | `road-local`                    |
| `label-regional`   | `#2A3A4A` | `place-label-region` text       |
| `label-settlement` | `#3A4A5A` | `place-label-settlement` text   |
| `label-halo-day`   | `#F1F3F8` | Label halos                     |

## 4. Nighttime palette

Night uses the same geographic hierarchy but keeps the existing dark mood. Values are proposals; preserve the relative relationships (deep ocean darkest, coastal water lighter than deep ocean, land distinguishable, roads lighter than land).

| Token              | Hex       | MapLibre usage                |
| ------------------ | --------- | ----------------------------- |
| `deep-ocean`       | `#10182E` | `background`, `water-fill`    |
| `coastal-water`    | `#2A4A5A` | `coastline-line`              |
| `base-land`        | `#1D2940` | `land-fill`                   |
| `forest`           | `#223D4F` | `landcover-forest`            |
| `urban`            | `#3A4A5C` | `landuse-urban`               |
| `beaches`          | `#4A4A3A` | `landcover-beach`             |
| `major-roads`      | `#B4BAC5` | `road-highway`                |
| `minor-roads`      | `#7E899C` | `road-local`                  |
| `label-regional`   | `#F1F3F8` | `place-label-region` text     |
| `label-settlement` | `#F1F3F8` | `place-label-settlement` text |
| `label-halo-night` | `#090B18` | Label halos                   |

## 5. Coastal definition

The island must read as one continuous silhouette against a dark ocean with a lighter water band at the coast.

- **Deep ocean** is the `background` color and also the `water-fill` color. The ocean is intentionally flat and dark.
- **Coastal waters** are rendered as a blurred halo on a `coastline-line` layer sourced from the `water` source-layer, placed **below `land-fill`** so the glow sits in the water side of the coastline and does not spill onto land.
- **Continuous land silhouette** is the `land-fill` layer. If `landuse` leaves gaps, prefer `landcover` polygons as the underlay because they cover the natural surface of the island.

Suggested `coastline-line` paint:

```json
{
  "line-color": "#6AAFC5",
  "line-width": ["interpolate", ["linear"], ["zoom"], 8, 4, 10, 8, 14, 12],
  "line-blur": ["interpolate", ["linear"], ["zoom"], 8, 2, 14, 6],
  "line-opacity": ["interpolate", ["linear"], ["zoom"], 8, 0.9, 14, 0.5]
}
```

Night uses `#2A4A5A` for the line color and otherwise identical expression shape.

## 6. Layer order (bottom → top)

1. `background`
2. `water-fill`
3. `coastline-line`
4. `land-fill`
5. `landuse-urban`
6. `landcover-forest`
7. `landcover-beach`
8. `road-residential`
9. `road-secondary`
10. `road-highway`
11. `place-label-settlement`
12. `place-label-region`
13. `building` (zoom ≥ 14)

## 7. Land use and terrain

All layers come from the existing OpenFreeMap vector source. No synthetic polygons.

| Layer              | Source-layer | Filter                                                         | Day color | Night color |
| ------------------ | ------------ | -------------------------------------------------------------- | --------- | ----------- |
| `land-fill`        | `landcover`  | `class` in `grass`, `farmland`, `wood`, `rock`, `wetland`      | `#91AE9E` | `#1D2940`   |
| `landuse-urban`    | `landuse`    | `class` in `residential`, `commercial`, `industrial`, `retail` | `#BEC5C9` | `#3A4A5C`   |
| `landcover-forest` | `landcover`  | `class` = `wood`                                               | `#779985` | `#223D4F`   |
| `landcover-beach`  | `landcover`  | `class` = `sand`                                               | `#DDD6AF` | `#4A4A3A`   |

If `landcover` does not fully cover the island, add a second `land-fill` from `landuse` in the same base color behind the detailed landcover layers. Do not invent land geometry.

## 8. Road hierarchy

Major roads must be readable at island scale; minor roads fade in as the user zooms closer.

### `road-highway`

- **Filter:** `class` in `["motorway", "trunk", "primary"]`
- **Minzoom:** 9
- **Day:** `#E9EEEB`, **Night:** `#B4BAC5`
- **Width:**

```json
["interpolate", ["linear"], ["zoom"], 9, 1.2, 11, 2.0, 14, 3.5, 16, 5]
```

### `road-local`

Use two layers so secondary/tertiary appear before smaller residential roads.

#### `road-secondary`

- **Filter:** `class` in `["secondary", "tertiary"]`
- **Minzoom:** 11
- **Day:** `#C6D5CC`, **Night:** `#7E899C`
- **Width:** `["interpolate", ["linear"], ["zoom"], 11, 0.8, 13, 1.2, 15, 2.0, 17, 2.8]`

#### `road-residential`

- **Filter:** `class` in `["residential", "service", "track", "path", "pedestrian"]`
- **Minzoom:** 12 for `residential`, 13 for `service`/`track`/`path`/`pedestrian`
- **Day:** `#C6D5CC`, **Night:** `#7E899C`
- **Width:** `["interpolate", ["linear"], ["zoom"], 12, 0.5, 14, 0.9, 16, 1.4, 18, 2]`

## 9. Typography hierarchy

All labels use Barlow Condensed as the primary typeface. Because Barlow Condensed glyphs are not available on the current `demotiles.maplibre.org` glyph server, the project must self-host generated PBFs (see §12).

### Regional labels

- **Layer:** `place-label-region`
- **Font stack:** `["Barlow Condensed Bold", "Noto Sans Bold"]`
- **Transform:** `uppercase`
- **Text size:**

```json
["interpolate", ["linear"], ["zoom"], 9, 18, 10, 24, 11, 28, 13, 20]
```

- **Letter spacing:** 0.12
- **Max width:** 10 ems
- **Halo:** day `#F1F3F8` width 2 px; night `#090B18` width 2.5 px
- **Visibility:** island/regional zooms, fade out after zoom 12

Suggested opacity expression:

```json
["interpolate", ["linear"], ["zoom"], 9, 0, 9.5, 1, 12, 1, 13, 0]
```

### Settlement labels

- **Layer:** `place-label-settlement`
- **Font stack:** `["Barlow Condensed SemiBold", "Noto Sans SemiBold"]`
- **Transform:** `none` (preserve Hawaiian diacritics)
- **Text size:**

```json
["interpolate", ["linear"], ["zoom"], 10, 12, 12, 14, 14, 18, 16, 20]
```

- **Letter spacing:** 0.05
- **Max width:** 8 ems
- **Halo:** day `#F1F3F8` width 1.5 px; night `#090B18` width 2 px

### Source handling

- Settlement labels come from the `place` source-layer using `class` in `["city", "town", "village", "hamlet", "suburb", "neighbourhood"]`.
- Regional labels such as "North Shore" are **not** present in OpenFreeMap tiles. Until an authoritative source (e.g., Hawaiʻi Statewide GIS boundaries or verified OSM relations) is available, register the `place-label-region` layer but do not fabricate label positions. The island label (class `island`) and the largest city can be treated as the only prominent regional text until data is added.

## 10. Progressive zoom detail

| Zoom range | View                | Visible detail                                                                                                                                                              |
| ---------- | ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 8–10       | **Island overview** | Deep ocean + coastal halo. Continuous base land. Major highways only. Island/`island` regional label and Honolulu-level city label. No minor roads, no buildings.           |
| 11–13      | **Regional view**   | Forest, urban, and beach landcover become visible. Secondary/tertiary roads fade in. Town-level settlement labels appear. Regional labels reduce in size and begin to fade. |
| 14–18      | **Street view**     | Residential/service roads and buildings appear. Neighborhood/suburb labels visible. Road widths and label sizes reach their maximum values.                                 |

## 11. Navigation and recenter behavior

- **Recenter target:** fit the bounding box `OAHU_BOUNDS` (`[[-158.3, 21.2], [-157.6, 21.75]]`).
- **Padding:** keep the existing `MAP_CONFIG.overviewPadding` (48 px) so the island does not touch the viewport edges.
- **Minimum zoom for island-wide overview:** `MAP_CONFIG.minZoom` = 8. The camera should never be forced below this when recentering.
- **Transition:** use `map.fitBounds` with `duration: 350` ms and linear easing, matching the existing `cameraDuration` token.
- **Theme changes:** must continue to apply paint overrides only; do not recreate the MapLibre instance.

## 12. Typography implementation — Barlow Condensed glyph availability

### Findings

- The current style points `glyphs` to `https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf`.
- Probing that endpoint for `Barlow Condensed Bold`, `Barlow Condensed Medium`, and `Barlow Condensed SemiBold` returns HTTP 404. **Barlow Condensed is not hosted there.**
- Protomaps basemaps-assets and other free glyph repositories also do not include Barlow Condensed.
- Barlow Condensed is an OFL font available from Google Fonts, so it can be converted to MapLibre SDF glyph PBFs.

### Recommendation

Self-host generated PBFs under `public/maps/fonts/{fontstack}/{range}.pbf` and change the style `glyphs` URL to `/maps/fonts/{fontstack}/{range}.pbf`.

Required fontstacks (generate as composite stacks so the fallback is resolved server-side):

- `Barlow Condensed Bold,Noto Sans Bold`
- `Barlow Condensed SemiBold,Noto Sans SemiBold`
- `Barlow Condensed Medium,Noto Sans Medium`

The `Noto Sans` fallback is required for the Hawaiian `ʻ` okina (U+02BB) and any other glyphs Barlow Condensed does not cover.

### Suggested generation path

1. Download the static TTFs for Barlow Condensed (weights 500/600/700) and Noto Sans (weights 400/600/700).
2. Use [`maplibre-font-maker-node`](https://www.npmjs.com/package/maplibre-font-maker-node) or the [MapLibre Font Maker web UI](https://maplibre.org/font-maker/) to generate PBF ranges for at least 0–767 (Basic Latin, Latin-1 Supplement, Spacing Modifier Letters) and ideally the full Latin range.
3. Place the output folders under `public/maps/fonts/`.
4. Reference the composite stack names in `text-font` arrays.

### Fallback if generation is delayed

If self-hosted Barlow Condensed PBFs are not ready, use the existing `Noto Sans Bold` / `Noto Sans Regular` stacks from `demotiles.maplibre.org` as a temporary regional label font. Swap to Barlow Condensed once the PBFs land; no layer logic should change.

## 13. CSS token mapping (reference only)

The style JSON cannot read CSS variables, but the design tokens in `src/app/globals.css` should eventually reflect the palette below so the UI and map do not drift. Updating `globals.css` is not part of this spec task.

| Token                | Day value | Night value |
| -------------------- | --------- | ----------- |
| `--map-ocean`        | `#151D32` | `#10182E`   |
| `--map-coastline`    | `#6AAFC5` | `#2A4A5A`   |
| `--map-land`         | `#91AE9E` | `#1D2940`   |
| `--map-terrain`      | `#91AE9E` | `#1D2940`   |
| `--map-road-highway` | `#E9EEEB` | `#B4BAC5`   |
| `--map-road-local`   | `#C6D5CC` | `#7E899C`   |

## 14. Acceptance sign-off

Iris confirms this specification matches the 2026-12-16 19:59 reference intent and accepts it as the design target for Coeus to implement. Any deviations during implementation must preserve the palette relationships, coastal silhouette, road hierarchy, and typography hierarchy defined above.

— Iris, 2026-12-17
