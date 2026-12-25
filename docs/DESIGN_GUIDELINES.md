# Design Guidelines — Oʻahu Map

## Color tokens

### Interface

| Token                | Value     | Usage                           |
| -------------------- | --------- | ------------------------------- |
| `--background`       | `#090B18` | Page background                 |
| `--surface`          | `#171C2B` | Elevated surfaces               |
| `--surface-elevated` | `#222A3B` | Cards, panels                   |
| `--border`           | `#32394B` | Borders, dividers               |
| `--foreground`       | `#F1F3F8` | Primary text                    |
| `--accent`           | `#42E8CF` | Interactive elements, selection |
| `--success`          | `#70C99B` | Success states                  |
| `--warning`          | `#EAC568` | Warning states                  |
| `--error`            | `#EF7474` | Error states                    |

### Map

| Token                | Value     | Usage               |
| -------------------- | --------- | ------------------- |
| `--map-ocean`        | `#10182E` | Ocean background    |
| `--map-land`         | `#1D2940` | Land polygons       |
| `--map-building`     | `#405578` | Building footprints |
| `--map-terrain`      | `#344D49` | Terrain/land cover  |
| `--map-road-local`   | `#7E899C` | Local roads         |
| `--map-road-highway` | `#B4BAC5` | Highways            |
| `--map-coastline`    | `#D4D8E7` | Coastline           |
| `--map-selection`    | `#42E8CF` | Selected features   |
| `--map-cleanup`      | `#EAC568` | Cleanup markers     |

### Geographic regions

| Region         | Value     |
| -------------- | --------- |
| North Shore    | `#28504A` |
| Windward Oʻahu | `#314B51` |
| Central Oʻahu  | `#414C38` |
| Leeward Oʻahu  | `#493644` |
| South Oʻahu    | `#383750` |

## Typography

| Usage               | Font             | Weight  |
| ------------------- | ---------------- | ------- |
| Island title        | Barlow Condensed | 700     |
| Region labels       | Barlow Condensed | 600–700 |
| Neighborhood labels | Barlow Condensed | 500–600 |
| Interface text      | Geist            | 400–500 |
| Buttons             | Geist            | 500–600 |
| Metadata            | Geist            | 400     |

Fonts loaded via `next/font` (Geist, Barlow Condensed), exposed as CSS variables (`--font-interface`, `--font-map-display`). Hawaiian diacritics and ʻokina characters preserved. No runtime Google Fonts requests.

## Iconography

Phosphor Icons (`@phosphor-icons/react`):

- Zoom in: `PlusIcon`
- Zoom out: `MinusIcon`
- Recenter: `CrosshairIcon`
- Reset orientation: `CompassIcon`
- Retry: `ArrowClockwiseIcon`

All icon buttons: 44×44 minimum touch target, accessible name, visible hover/active/disabled/focus states, native button semantics, keyboard operable.

## Layout

- Map fills viewport (`100dvh`), no page scrolling
- Controls float above map, don't block interactions
- Mobile safe areas via `env(safe-area-inset-*)`
- Portrait and landscape supported
- Attribution always visible

## Motion

- `prefers-reduced-motion` reduces all durations to 0
- MapLibre camera transitions respect reduced-motion
- Duration tokens: fast 120ms, normal 200ms, slow 350ms

## Accessibility

- Every icon-only button has an accessible name (`aria-label`)
- Focus visible indicator (2px accent ring)
- `aria-hidden` elements contain no focusable content
- Color used with iconography/text for status communication
- No serious or critical axe-core violations
