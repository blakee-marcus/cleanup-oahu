"use client";

import { CheckIcon, MapTrifoldIcon, TextTIcon } from "@phosphor-icons/react";
import type { Map } from "maplibre-gl";
import { useState } from "react";

interface RegionControlProps {
  map: Map | null;
  id: string;
  open: boolean;
}

const LAYERS = [
  {
    id: "region-polygon",
    label: "Region areas",
    icon: MapTrifoldIcon,
  },
  { id: "region-label", label: "Region labels", icon: TextTIcon },
] as const;

export function RegionControls({ map, id, open }: RegionControlProps) {
  const [visibility, setVisibility] = useState<Record<string, boolean>>({
    "region-polygon": true,
    "region-label": true,
  });

  function toggleLayer(layerId: (typeof LAYERS)[number]["id"]) {
    if (!map?.getLayer(layerId)) return;
    const visible = !visibility[layerId];
    map.setLayoutProperty(layerId, "visibility", visible ? "visible" : "none");
    setVisibility((current) => ({ ...current, [layerId]: visible }));
  }

  return (
    <section
      id={id}
      role="region"
      aria-label="Map layers"
      hidden={!open}
      className="absolute top-[max(1rem,var(--safe-top,0px))] left-[8.25rem] z-(--z-panel) w-60 max-w-[calc(100%-9.25rem)] border-t-2 border-accent bg-surface/95 p-1 text-foreground shadow-(--shadow-panel) backdrop-blur-sm"
    >
      <h2 className="px-3 py-2 font-display text-xl font-bold tracking-wide uppercase italic">
        Map layers
      </h2>
      <div className="grid gap-1">
        {LAYERS.map(({ id: layerId, label, icon: Icon }) => {
          const selected = visibility[layerId];
          return (
            <button
              key={layerId}
              type="button"
              aria-pressed={selected}
              onClick={() => toggleLayer(layerId)}
              className="flex min-h-11 items-center gap-3 px-3 text-sm font-semibold hover:bg-surface-hover focus-visible:-outline-offset-2 aria-pressed:bg-foreground aria-pressed:text-surface aria-pressed:hover:bg-accent"
            >
              <Icon
                aria-hidden="true"
                size={20}
                weight={selected ? "fill" : "regular"}
              />
              {label}
              {selected && (
                <CheckIcon
                  aria-hidden="true"
                  className="ml-auto"
                  size={18}
                  weight="bold"
                />
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
