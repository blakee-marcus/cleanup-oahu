# Independent visual acceptance review

Target: recovered Cleanup Oʻahu production runtime at `http://127.0.0.1:4173/`.

Viewports reviewed in real browser: 1440×900, 1280×800, 768×1024, and 390×844. Each was checked in day and night themes. Evidence images are in `visual-evidence.zip` and the individual PNGs are in `visual-evidence/`.

## Acceptance findings

- **Oʻahu geography and labels: PASS.** Oʻahu renders with recognizable coastline, roads, terrain, and readable place labels at all four viewports in both themes. At 390×844 the map is intentionally zoomed farther out, but the island and primary labels remain visible.
- **Control layout: PASS with one mobile note.** Zoom, recenter, orientation, layers, theme, cleanup, and attribution controls remain inside the viewport with no visible overlap or duplicate controls. At 768×1024 there is a narrow pale strip at the very top of the viewport behind the controls; it does not hide a control, but is a visual seam worth checking on real mobile Safari.
- **Cleanup labels and filters: PASS.** `CLEANUP`, `All`, `General`, `Recyclables`, `Plastics`, `Hazardous`, and `Organic` are understandable. Opening the panel exposes all five categories; toggling Plastics changed the summary from `All` to `4 of 5` and removed its checkmark. The expanded panel remains usable at 390×844.
- **Region controls: CHANGE REQUEST (blocks this acceptance item).** The visible Layers control is positioned correctly and has an accessible name, but clicking it produced no visible panel or region controls. The inspected `src/components/map/region-controls.tsx` returns `null` and explicitly says region visibility was consolidated into the Layers panel, while the Layers button has no observable response in the recovered runtime. Restore a usable region/layer panel or remove the control and provide the required region controls elsewhere; verify the interaction visually before acceptance.
- **Attribution: PASS.** OpenFreeMap/OpenStreetMap attribution and MapLibre link remain visible and readable at desktop and mobile sizes. At 390×844 attribution wraps to two lines but stays within its rounded box and viewport.
- **Theme handling: PASS.** Day and night theme buttons are visible, stay in the viewport, and visibly change the map palette. Night labels are lower contrast than day labels but remained legible in the inspected screenshots.

## Evidence

- `visual-evidence/desktop-1440-day.png`
- `visual-evidence/desktop-1440-night.png`
- `visual-evidence/desktop-1280-day.png`
- `visual-evidence/desktop-1280-night.png`
- `visual-evidence/mobile-768-day.png`
- `visual-evidence/mobile-768-night.png`
- `visual-evidence/mobile-390-day.png`
- `visual-evidence/mobile-390-night-filters.png` (night theme with cleanup filters expanded and Plastics toggled)

No engineering changes, commit, push, or deployment were performed.
