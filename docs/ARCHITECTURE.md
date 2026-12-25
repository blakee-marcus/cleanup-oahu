# Architecture — Oʻahu Map

## Rendering architecture

```
Next.js App Router (Server Component)
└── page.tsx (Server Component)
    └── MapShell (Client Component)
        ├── MapCanvas (Client Component)
        │   └── MapLibre instance (WebGL canvas)
        ├── MapControls (Client Component)
        ├── MapLoading (Client Component)
        └── MapError (Client Component)
```

## Client/server boundary

- **Server Components:** `page.tsx` — renders the map shell; no browser APIs
- **Client Components:** Everything under `src/components/map/` and `src/components/ui/` — use `"use client"` directive
- **Hooks:** `src/hooks/use-map.ts` — manages MapLibre instance lifecycle; client-only
- MapLibre CSS is imported in `layout.tsx` (server-safe CSS import)

## Map lifecycle

1. `MapShell` mounts and renders `MapCanvas`
2. `MapCanvas` creates a `containerRef` div and calls `useMap`
3. `useMap` initializes the MapLibre instance in a `useEffect`:
   - Creates the `Map` instance with the container, center, zoom, bounds
   - Sets `maplibregl.setWorkerUrl()` for Web Worker tile parsing
   - Fits bounds to Oʻahu on load
   - Sets up a `ResizeObserver` for container resize
   - Cleans up (remove map, disconnect observer) on unmount
4. `MapControls` renders zoom/pan/recenter/reset buttons that call `useMap` callbacks

## Stacking order

| Layer    | z-index | Purpose                 |
| -------- | ------- | ----------------------- |
| Map      | 0       | WebGL canvas            |
| Overlay  | 10      | Loading/error overlays  |
| Controls | 20      | Map interaction buttons |
| Header   | 30      | Page header             |
| Panel    | 40      | Floating panels         |
| Modal    | 50      | Modals                  |

## Design tokens

CSS custom properties in `src/app/globals.css` define:

- Application surfaces (`--background`, `--surface`, `--border`)
- Typography (`--foreground`, `--accent`)
- Map colors (`--map-ocean`, `--map-land`, `--map-building`, etc.)
- Region colors (`--region-north-shore`, etc.)
- Layout, motion, and stacking variables

MapLibre style JSON does not resolve CSS custom properties; map layer colors are explicitly supplied in `public/maps/styles/oahu.json`.

## Web Worker

MapLibre GL JS uses a Web Worker for vector tile parsing. The worker (`public/maplibre-gl-worker.mjs`) is copied from `node_modules/maplibre-gl/dist/` and registered via `maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs")`.
