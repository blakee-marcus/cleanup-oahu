# Default map style — verification & recommendation

**Task:** m_6c16ea60 — Verify and wire real Oahu geographic data as default style source
**Owner:** Coeus | **Status:** Ready for Blake's decision | **Date:** 2026-12-16

## Finding (verified in browser)

The default visitor-facing style is already real geography, not the fixture:

- Default style: `public/maps/styles/oahu.json` (MapLibre v8)
- Source: OpenFreeMap vector tiles, `https://tiles.openfreemap.org/planet` (maxzoom 14) — TileJSON HTTP 200, CORS *, tiles serve
- Layers rendered: background, water-fill, land-fill, road-highway, road-local, place-label, building
- Camera fits Oʻahu bounds `[[-158.3, 21.2], [-157.6, 21.75]]` at zoom 9.5

## Verification results

Playwright e2e, 3 browsers (Chromium / Firefox / WebKit), against real OpenFreeMap tiles:

- **71 passed / 75 total**. All 10 geographic rendering tests pass in all 3 browsers:
  - production style uses OpenFreeMap vector tiles (not fixture)
  - rendered geographic features present in the initial viewport
  - expected layers registered; style loads without error alert
  - camera fits Oʻahu bounds; zoom/recenter/resize/reload all functional
- **Browser screenshots captured** (island overview, full page): `test-results/map-overview-{chromium,firefox,webkit}.png`

The 4 failures are pre-existing and unrelated to this task (my change only alters which style URL resolves, and it resolves to the identical `oahu.json`):

1. `accessibility.spec.ts` ×3 — MapLibre's default attribution control renders its "MapLibre" link at #404040 on the dark background (2.02:1 contrast, no underline). Dark-theme contrast issue in MapLibre's attribution control, not a geography issue.
2. `map-theme.spec.ts` "camera preserved" ×webkit only — 0.010000000000019 vs 0.01 tolerance, a hairline float edge case on WebKit.

Unit tests: 22/22 pass. Typecheck and lint clean (0 errors; only pre-existing warnings in the vendored `maplibre-gl-worker.mjs`).

## Fixture isolation (K-03)

Confirmed isolated from production default:

- `public/maps/data/` does not exist — the fixture is not served and cannot be visitor-facing.
- Fixture lives only at `tests/fixtures/maps/oahu.fixture.geojson` (outside `public/`, not built or served).
- `oahu.json` sources only `openmaptiles` (OpenFreeMap); no fixture reference.
- `OAHU_FIXTURE_SOURCE` (`src/lib/map/sources.ts`) is defined but never imported by production code.

## Wiring (K-02)

`NEXT_PUBLIC_MAP_STYLE_URL` is now wired into `MapShell`:

```
styleUrl prop  →  NEXT_PUBLIC_MAP_STYLE_URL env var  →  /maps/styles/oahu.json (fallback)
```

- `src/lib/env.ts`: `getMapStyleUrl()` is non-throwing — returns `undefined` when the env var is unset, so the default stands. `validateEnv()` remains strict and is covered by unit tests.
- `src/components/map/map-shell.tsx`: `const resolvedStyleUrl = styleUrl || getMapStyleUrl() || "/maps/styles/oahu.json";`

Default behavior is unchanged: with no env var set, the map loads `oahu.json` (real OpenFreeMap geography). Blake's env-override decision takes effect purely through configuration — no code change required when she decides.

## Recommendation

**Keep `oahu.json` (OpenFreeMap vector tiles) as the default visitor-facing style.** It has been verified to render real Oʻahu geography across all three browsers, with attribution preserved (OpenFreeMap + OpenStreetMap).

**Blake's decision:** whether to set `NEXT_PUBLIC_MAP_STYLE_URL` to an alternate style URL (e.g., a daytime style, a self-hosted Protomaps endpoint, or another provider). The plumbing is ready; flipping the env var is sufficient — no further wiring needed.

Decision authority: Blake. This task prepares and recommends; it does not change the default without her approval.
