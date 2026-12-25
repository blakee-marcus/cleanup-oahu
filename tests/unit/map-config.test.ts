import { describe, expect, it } from "vitest";
import { MAP_CONFIG, MAP_ZOOM_LEVELS } from "@/lib/map/config";
import { validateEnv } from "@/lib/env";

describe("camera configuration", () => {
  it("has valid zoom and pitch ranges", () => {
    expect(MAP_CONFIG.minZoom).toBeLessThan(MAP_CONFIG.maxZoom);
    expect(MAP_CONFIG.initialZoom).toBeGreaterThanOrEqual(MAP_CONFIG.minZoom);
    expect(MAP_CONFIG.initialZoom).toBeLessThanOrEqual(MAP_CONFIG.maxZoom);
    expect(MAP_CONFIG.initialPitch).toBeGreaterThanOrEqual(0);
    expect(MAP_CONFIG.initialPitch).toBeLessThanOrEqual(MAP_CONFIG.maxPitch);
  });
});

describe("geographic bounds", () => {
  it("has valid longitude and latitude ranges", () => {
    const [[minLon, minLat], [maxLon, maxLat]] = MAP_CONFIG.bounds as [
      [number, number],
      [number, number],
    ];
    expect(minLon).toBeGreaterThanOrEqual(-180);
    expect(minLon).toBeLessThanOrEqual(180);
    expect(maxLon).toBeGreaterThanOrEqual(-180);
    expect(maxLon).toBeLessThanOrEqual(180);
    expect(minLat).toBeGreaterThanOrEqual(-90);
    expect(minLat).toBeLessThanOrEqual(90);
    expect(maxLat).toBeGreaterThanOrEqual(-90);
    expect(maxLat).toBeLessThanOrEqual(90);
    expect(minLon).toBeLessThan(maxLon);
    expect(minLat).toBeLessThan(maxLat);
  });
});

describe("initial camera", () => {
  it("center is within configured bounds", () => {
    const [lon, lat] = MAP_CONFIG.center as [number, number];
    const [[minLon, minLat], [maxLon, maxLat]] = MAP_CONFIG.bounds as [
      [number, number],
      [number, number],
    ];
    expect(lon).toBeGreaterThanOrEqual(minLon);
    expect(lon).toBeLessThanOrEqual(maxLon);
    expect(lat).toBeGreaterThanOrEqual(minLat);
    expect(lat).toBeLessThanOrEqual(maxLat);
  });
});

describe("environment validation", () => {
  it("rejects invalid configuration", () => {
    expect(() => validateEnv({ NEXT_PUBLIC_MAP_STYLE_URL: "" })).toThrow();
  });

  it("accepts valid configuration", () => {
    const env = validateEnv({
      NEXT_PUBLIC_MAP_STYLE_URL: "https://example.com/style.json",
    });
    expect(env.NEXT_PUBLIC_MAP_STYLE_URL).toBe(
      "https://example.com/style.json",
    );
  });
});

describe("zoom thresholds", () => {
  it("detail levels are correctly ordered", () => {
    const levels = Object.values(MAP_ZOOM_LEVELS) as number[];
    expect(levels).toEqual([...levels].sort((a, b) => a - b));
    expect(levels[0]).toBe(MAP_ZOOM_LEVELS.overview);
    expect(levels[levels.length - 1]).toBe(MAP_ZOOM_LEVELS.maximum);
  });
});
