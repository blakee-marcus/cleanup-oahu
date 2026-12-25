"use client";

import * as maplibregl from "maplibre-gl";
import { useCallback, useEffect, useRef, type RefObject } from "react";

import { MAP_CONFIG } from "@/lib/map/config";

const DEFAULT_STYLE_URL = "/maps/styles/oahu.json";
const ERROR_GRACE_MS = 3_000;

type MapInstance = maplibregl.Map;
interface ResourceDetails {
  tile?: unknown;
  source?: unknown;
}

type MapWindow = Window & {
  maplibregl?: typeof maplibregl;
  __testMap__?: MapInstance;
};

if (typeof window !== "undefined") {
  (window as MapWindow).maplibregl = maplibregl;
  maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");
}

interface UseMapOptions {
  containerRef: RefObject<HTMLDivElement | null>;
  styleUrl: string;
  onLoad?: (map: MapInstance) => void;
  onError?: (error: unknown) => void;
}

function showIsland(map: MapInstance, duration: number) {
  map.fitBounds(MAP_CONFIG.bounds, {
    padding: MAP_CONFIG.overviewPadding,
    duration,
    easing: (t) => t,
  });
}

export function useMap({
  containerRef,
  styleUrl,
  onLoad,
  onError,
}: UseMapOptions) {
  const mapRef = useRef<MapInstance | null>(null);
  const callbacks = useRef({ onLoad, onError });

  useEffect(() => {
    callbacks.current = { onLoad, onError };
  }, [onLoad, onError]);

  const fitBounds = useCallback(() => {
    if (mapRef.current) showIsland(mapRef.current, MAP_CONFIG.cameraDuration);
  }, []);

  const resetOrientation = useCallback(() => {
    mapRef.current?.easeTo({
      bearing: MAP_CONFIG.initialBearing,
      duration: MAP_CONFIG.cameraDuration,
      easing: (t) => t,
    });
  }, []);

  const zoomIn = useCallback(() => {
    mapRef.current?.zoomIn();
  }, []);

  const zoomOut = useCallback(() => {
    mapRef.current?.zoomOut();
  }, []);

  const getMap = useCallback(() => mapRef.current, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let map: MapInstance;
    try {
      map = new maplibregl.Map({
        container,
        style: styleUrl || DEFAULT_STYLE_URL,
        center: MAP_CONFIG.center,
        zoom: MAP_CONFIG.initialZoom,
        pitch: MAP_CONFIG.initialPitch,
        maxPitch: MAP_CONFIG.maxPitch,
        bearing: MAP_CONFIG.initialBearing,
        minZoom: MAP_CONFIG.minZoom,
        maxZoom: MAP_CONFIG.maxZoom,
        pitchWithRotate: false,
        renderWorldCopies: MAP_CONFIG.renderWorldCopies,
      });
    } catch (error) {
      callbacks.current.onError?.(error);
      return;
    }

    mapRef.current = map;
    const host = window as MapWindow;
    if (
      process.env.NODE_ENV !== "production" ||
      process.env.NEXT_PUBLIC_E2E === "1"
    ) {
      host.__testMap__ = map;
    }
    const canvas = map.getCanvas();
    let loaded = false;
    let contextLost = false;
    let timer: number | undefined;

    function cancelError() {
      window.clearTimeout(timer);
      timer = undefined;
    }

    function handleLoad() {
      if (loaded || contextLost) return;
      loaded = true;
      cancelError();
      showIsland(map, 0);
      callbacks.current.onLoad?.(map);
    }

    function handleError(
      event: maplibregl.ErrorEvent &
        ResourceDetails & { data?: ResourceDetails },
    ) {
      if (loaded || contextLost || timer !== undefined) return;
      const { tile, source, data } = event;
      if (tile || source || data?.tile || data?.source) return;
      // Start on the first relevant failure, even on slow connections.
      // Repeated errors must not push the deadline back.
      timer = window.setTimeout(() => {
        callbacks.current.onError?.(event.error);
      }, ERROR_GRACE_MS);
    }

    function handleContextLost() {
      contextLost = true;
      cancelError();
      callbacks.current.onError?.(new Error("WebGL context lost"));
    }

    function handleContextRestored() {
      contextLost = false;
    }

    map.on("load", handleLoad);
    map.on("error", handleError);
    canvas.addEventListener("webglcontextlost", handleContextLost);
    canvas.addEventListener("webglcontextrestored", handleContextRestored);

    const observer = new ResizeObserver(() => map.resize());
    observer.observe(container);

    return () => {
      cancelError();
      observer.disconnect();
      map.off("load", handleLoad);
      map.off("error", handleError);
      canvas.removeEventListener("webglcontextlost", handleContextLost);
      canvas.removeEventListener("webglcontextrestored", handleContextRestored);
      if (host.__testMap__ === map) delete host.__testMap__;
      mapRef.current = null;
      map.remove();
    };
  }, [containerRef, styleUrl]);

  // Initialize map worker script only after the map constructs successfully.
  // Some CDN-hosted worker builds emit ESM errors when pre-seeded before maplibregl init.
  // Run after successful load so the worker can be safely referenced from a bootstrapped URL.
  useEffect(() => {
    if (!mapRef.current) return;
    if (process.env.NODE_ENV === "production") return;
  }, []);

  return {
    fitBounds,
    recenter: fitBounds,
    resetOrientation,
    zoomIn,
    zoomOut,
    getMap,
  };
}
