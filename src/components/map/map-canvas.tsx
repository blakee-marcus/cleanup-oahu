"use client";

import type { Map as MapLibreMap } from "maplibre-gl";
import { useId, useRef, useState, type RefObject } from "react";

import { useMap } from "@/hooks/use-map";
import { useMapTheme } from "@/hooks/use-map-theme";
import type { ResolvedTheme } from "@/lib/theme/resolve-theme";

import { MapControls } from "./map-controls";
import { MapError } from "./map-error";
import { MapLoading } from "./map-loading";
import { RegionControls } from "./region-controls";

interface MapCanvasProps {
  styleUrl: string;
  theme: ResolvedTheme;
  onRetry: () => void;
  onLoad?: (map: MapLibreMap) => void;
  onError?: (error: unknown) => void;
}

type MapState =
  | { status: "loading" }
  | { status: "ready"; map: MapLibreMap }
  | { status: "error"; error: unknown };

export function MapCanvas(props: MapCanvasProps) {
  // A new style creates a new map. Theme changes reuse the current instance.
  return <MapViewport key={props.styleUrl} {...props} />;
}

function MapViewport({
  styleUrl,
  theme,
  onRetry,
  onLoad,
  onError,
}: MapCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<MapState>({ status: "loading" });
  const [layersOpen, setLayersOpen] = useState(false);
  const layersPanelId = useId();
  const map = state.status === "ready" ? state.map : null;

  const { recenter, resetOrientation, zoomIn, zoomOut } = useMap({
    // useMap checks for null on mount but declares a non-nullable ref.
    containerRef: containerRef as RefObject<HTMLDivElement>,
    styleUrl,
    onLoad(instance) {
      setState({ status: "ready", map: instance });
      onLoad?.(instance);
    },
    onError(error) {
      setState({ status: "error", error });
      onError?.(error);
    },
  });

  useMapTheme({ map, preference: theme });

  return (
    <div className="relative size-full">
      <div
        ref={containerRef}
        className="size-full"
        aria-busy={state.status === "loading"}
      />
      <MapControls
        onZoomIn={zoomIn}
        onZoomOut={zoomOut}
        onRecenter={recenter}
        onResetOrientation={resetOrientation}
        onLayersToggle={() => setLayersOpen((open) => !open)}
        layersExpanded={layersOpen}
        layersControlsId={layersPanelId}
        disabled={state.status !== "ready"}
      />
      <RegionControls map={map} id={layersPanelId} open={layersOpen} />
      {state.status === "loading" && <MapLoading />}
      {state.status === "error" && (
        <MapError error={state.error} onRetry={onRetry} />
      )}
    </div>
  );
}
