# CleanUpOahu — Kanban Board

Last updated: 2026-12-22 | Owner: Metis | Constraint: Do not commit, push, or deploy without Blake's authorization.

## P0 — Must hold before visitor-facing release

| ID   | Task                               | Status                            | Owner | Notes                                                                                                                                                                 |
| ---- | ---------------------------------- | --------------------------------- | ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| K-01 | Map lifecycle correction           | Done                              | Coeus | Callback-ref lifecycle, tile-vs-fatal error classification, mountKey remount on retry. 30/30 e2e pass (Chromium + Firefox + WebKit).                                  |
| K-02 | Real geographic data               | Complete — pending Blake decision | Coeus | OpenFreeMap validated (HTTP 200, CORS *) and wired as default via `public/maps/styles/oahu.json`. `NEXT_PUBLIC_MAP_STYLE_URL` override wired with oahu.json fallback. |
| K-03 | Production/test fixture separation | Complete                          | Coeus | Fixture isolated: `public/maps/data` does not exist; fixture lives only in `tests/fixtures/maps/oahu.fixture.geojson` (not served).                                   |
| K-11 | Remove ghost text beside toolbar   | Done                              | Metis | Removed "Region visibility controls..." paragraph from RegionControls.                                                                                                |

## P1 — Cartography + theme

| ID   | Task                                                               | Status  | Owner | Notes                                                                                                                                                                                                                                           |
| ---- | ------------------------------------------------------------------ | ------- | ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| K-04 | Daytime map style                                                  | Done    | Coeus | Palette implemented: land #A4B9AA, water #171D2F, urban #B9C2BC, residential #B4BDB5, commercial #AAB5AF, industrial #9FAEAA, education #AFBCB4, park #849F88, forest #688773, beach #E8DCAD, buildings #788A87, roads, labels.                 |
| K-05 | Nighttime map style                                                | Done    | Coeus | Dark variants for all 25 layers implemented in `themes.ts`.                                                                                                                                                                                     |
| K-06 | Automatic theme switching                                          | Done    | Coeus | `resolveTheme` resolves day/night using Honolulu time (day 06:00–18:00 HST, night 18:00–06:00 HST). `themeClock` refreshes every 60s when preference is "auto".                                                                                 |
| K-07 | Manual theme selection + persistence                               | Done    | Coeus | `MapThemeControl` wired into `MapShell`. Cycles auto→day→night→auto. Persisted via `localStorage` (`cleanup-oahu:map-theme`). Theme paint overrides applied via `useMapTheme` without MapLibre instance recreation — camera position preserved. |
| K-08 | Progressive geographic detail                                      | Done    | Coeus | Zoom-dependent building opacity (30% at z14 → 75% at z17+); island labels hidden until zoom 10; city labels prominent.                                                                                                                          |
| K-09 | Regional color overlays                                            | Done    | Coeus | Split landuse into residential/commercial/industrial/retail/education with cohesive muted colors.                                                                                                                                               |
| K-12 | Layers icon — StackIcon                                            | Done    | Metis | StackIcon in MapControls toolbar; FunnelIcon retained in cleanup panel.                                                                                                                                                                         |
| K-13 | Oversized island labels                                            | Done    | Coeus | minzoom: 10 on place-label-region; OʻAHU/FORD ISLAND hidden at default zoom 9.5.                                                                                                                                                                |
| K-14 | Coastline artifact removal                                         | Done    | Coeus | Cyan glow removed; crisp dark line #2A3A4A, line-blur 0, reduced opacity.                                                                                                                                                                       |
| K-22 | Require passing CI checks before merging into `main`               | Pending | —     | Branch protection: CI must pass on PRs before merge. Requires repo settings change + your authorization.                                                                                                                                        |
| K-23 | Configure Vercel preview deployments for pull requests             | Pending | —     | Preview deploy per PR; blocks merge until preview is healthy. Requires Vercel connection + your authorization.                                                                                                                                  |
| K-24 | Configure production deployments from `main`                       | Pending | —     | Auto production deploy on main merge. Requires Vercel production project + your authorization.                                                                                                                                                  |
| K-25 | Separate development, preview and production environment variables | Pending | —     | ENV isolation across deployment tiers. No secrets in repo. Requires your authorization to add to Vercel.                                                                                                                                        |
| K-15 | Terrain shading                                                    | Done    | Coeus | Subtle terrain-shading overlay (#5A7663 at 40% opacity) on wood/rock/wetland landcover in oahu.json.                                                                                                                                            |
| K-16 | Road hierarchy refinement                                          | Done    | Coeus | Cream highway fills (#FFF8E7) with subtle dark casing; primary/secondary/local road classes with distinct colors and widths.                                                                                                                    |
| K-17 | Cleanup count text                                                 | Done    | Coeus | Displays "All" / "None" / "3 of 5" with whitespace-nowrap shrink-0.                                                                                                                                                                             |
| K-18 | Building contrast correction                                       | Done    | Coeus | Buildings #788A87 at 30-75% zoom-dependent opacity; layer reordered below roads and labels so labels render on top.                                                                                                                             |
| K-19 | Layer ordering (labels above roads)                                | Done    | Coeus | Target hierarchy: land → land-use → buildings → roads → labels → region overlays.                                                                                                                                                               |
| K-20 | Airport rendering                                                  | Done    | Coeus | Aerodrome grounds (#D9DCE1) + runway lines (#2A3A4A) added from OpenFreeMap transportation data.                                                                                                                                                |
| K-21 | Land-use education + park layers                                   | Done    | Coeus | `landuse-education` (#AFBCB4) and `landcover-park` (#849F88) layers added; park distinct from forest.                                                                                                                                           |
| K-33 | Nighttime vegetation palette                                       | Pending | Coeus | Dedicated dark vegetation colors; replace bright green vegetation in night theme. Suggested: --map-park #263E3B, --map-forest #203532.                                                                                                          |
| K-34 | Desaturate recreational features                                   | Pending | Coeus | Yellow baseball diamonds resemble interactive markers; mute recreational/sports-field colors. Suggested: --map-recreation #344843, --map-sports-field #40534D, --map-sand #554F43.                                                              |
| K-35 | Zoom-dependent road labels                                         | Pending | Coeus | Missing street names; introduce road labels at higher zoom levels. Suggested: --map-road-label #B8C3D4 in night theme.                                                                                                                          |
| K-36 | Lower Mānoa residential contrast                                   | Pending | Coeus | Reduce contrast between residential polygon and surrounding land in night theme. Suggested: --map-residential #253247.                                                                                                                          |
| K-37 | Highway casing and ramp distinction                                | Pending | Coeus | Improve road casing; distinguish ramps from main highways in night rendering.                                                                                                                                                                   |

## P1 — CI/CD + backend readiness

| ID   | Task                                                       | Status  | Owner | Notes                                                                                  |
| ---- | ---------------------------------------------------------- | ------- | ----- | -------------------------------------------------------------------------------------- |
| K-26 | Add PostgreSQL/PostGIS integration testing                 | Pending | —     | Disposable test database for GraphQL backend validation.                               |
| K-27 | Add GraphQL schema validation and type generation checks   | Pending | —     | CI gate: schema changes must generate valid types; no breaking changes without review. |
| K-28 | Add authentication and authorization regression tests      | Pending | —     | Cover login, session, role-based access before GraphQL goes live.                      |
| K-29 | Validate database migrations against a disposable database | Pending | —     | Migration must apply cleanly on fresh DB before merging.                               |
| K-30 | Extend Playwright coverage to Firefox and WebKit           | Pending | —     | Currently Chromium-only; add Firefox + WebKit to CI e2e matrix.                        |

## P2

| ID   | Task                                                | Status  | Owner | Notes                                                                                        |
| ---- | --------------------------------------------------- | ------- | ----- | -------------------------------------------------------------------------------------------- |
| K-10 | 3D terrain and buildings                            | Pending | —     | Future extrusions; not MVP                                                                   |
| K-31 | Upload Playwright traces and screenshots on failure | Pending | —     | Artifacts uploaded on e2e failure for faster debugging.                                      |
| K-32 | Configure Dependabot and dependency review          | Pending | —     | Automated dependency updates + review gate in CI.                                            |
| K-39 | Theme button matches toolbar styling                | Pending | —     | Corner radius and mint accent treatment match the toolbar. Preserve collapsed filter design. |
| K-40 | Prevent label occlusion by cleanup panel            | Pending | —     | Neighborhood labels not obscured by cleanup panel.                                           |

## Definition of Done (P0 + P1)

- Visitor-facing app renders real Oʻahu geography (not fixture)
- Daytime and nighttime themes functional, visually distinct
- Auto theme selected using Hawaiʻi local time
- Fixture data isolated from production behavior
- Verified with actual browser screenshots + geographic rendering verification
- All existing passing tests preserved

## Out of scope (MVP)

Authentication, database infrastructure, cleanup reporting, volunteer events, real-time weather, astronomical sunrise/sunset calculations, advanced 3D terrain/building extrusions.

## Stale docs to update

- `docs/MAP_DATA.md`: lists OpenFreeMap as "Unvalidated — unreachable" — verified HTTP 200. Update provider table and current-style section.
- `README.md`: "Full-viewport dark-styled map of Oʻahu" — currently fixture-based, not real geography.
