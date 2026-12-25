import { describe, expect, it } from "vitest";
import { validateStyleMin, v8 } from "@maplibre/maplibre-gl-style-spec";
import styleJson from "../../public/maps/styles/oahu.json";

type StyleSource = Record<string, unknown>;
type StyleLayer = Record<string, unknown>;

describe("MapLibre style validation", () => {
  it("passes MapLibre style specification validation", () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const errors = validateStyleMin(styleJson as any, v8);
    expect(errors).toEqual([]);
  });

  it("contains no file:/// resource URLs", () => {
    const json = JSON.stringify(styleJson);
    expect(json).not.toContain("file:///");
  });

  it("uses HTTPS URLs for all external resources", () => {
    const glyphs = styleJson.glyphs as string;
    expect(glyphs).toBe(
      "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
    );
    const sources = styleJson.sources as Record<string, StyleSource>;
    for (const source of Object.values(sources)) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      if ((source as any).url) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        expect((source as any).url).toMatch(/^https:\/\//);
      }
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      if ((source as any).tiles) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        for (const tile of (source as any).tiles) {
          expect(typeof tile === "string" && tile.startsWith("https://")).toBe(
            true,
          );
        }
      }
    }
  });

  it("uses literal arrays in filter expressions", () => {
    // Walk all layers and verify no raw string arrays appear as filter arguments
    // without being wrapped in ["literal", [...]]. MapLibre requires this wrapper.
    const checkFilter = (filter: unknown): void => {
      if (!Array.isArray(filter)) return;
      const [operator] = filter;
      if (operator === "in") {
        // filter: ["in", ["get", "class"], ["literal", [...]]] — the third
        // element should be [["literal", [...]]] if it's an array.
        const value = filter[2];
        if (Array.isArray(value) && value[0] !== "literal") {
          // Raw array found without literal wrapper — check if it's strings.
          if (value.every((v) => typeof v === "string")) {
            throw new Error(
              `Raw string array in filter: ${JSON.stringify(filter)}`,
            );
          }
        }
        // Recurse into the literal wrapper's inner array if present.
        if (
          Array.isArray(value) &&
          value[0] === "literal" &&
          Array.isArray(value[1])
        ) {
          // Inner array is inside ["literal", [...]] — that's correct.
          return;
        }
      }
      for (const arg of filter) {
        checkFilter(arg);
      }
    };

    const layers = styleJson.layers as StyleLayer[];
    for (const layer of layers) {
      if (layer.filter) {
        checkFilter(layer.filter);
      }
    }
  });

  it("all layer sources exist in the style sources", () => {
    const sources = styleJson.sources as Record<string, StyleSource>;
    const sourceNames = Object.keys(sources);
    const layers = styleJson.layers as StyleLayer[];
    for (const layer of layers) {
      if (layer.source) {
        expect(sourceNames).toContain(layer.source);
      }
    }
  });

  it("nighttime paint properties are defined for all geographic layers", () => {
    // Nighttime defaults are in the style JSON itself.
    const nightPaints: Record<string, unknown> = {};
    const layers = styleJson.layers as StyleLayer[];
    for (const layer of layers) {
      if (layer.paint) {
        nightPaints[layer.id as string] = layer.paint;
      }
    }
    expect(nightPaints["background"]).toBeDefined();
    expect(nightPaints["water-fill"]).toBeDefined();
    expect(nightPaints["coastline-line"]).toBeDefined();
    expect(nightPaints["land-fill"]).toBeDefined();
    expect(nightPaints["landuse-residential"]).toBeDefined();
    expect(nightPaints["landuse-commercial"]).toBeDefined();
    expect(nightPaints["landuse-industrial"]).toBeDefined();
    expect(nightPaints["landuse-retail"]).toBeDefined();
    expect(nightPaints["landuse-education"]).toBeDefined();
    expect(nightPaints["landcover-park"]).toBeDefined();
    expect(nightPaints["terrain-shading"]).toBeDefined();
    expect(nightPaints["landcover-forest"]).toBeDefined();
    expect(nightPaints["landcover-beach"]).toBeDefined();
    expect(nightPaints["road-residential"]).toBeDefined();
    expect(nightPaints["road-primary"]).toBeDefined();
    expect(nightPaints["road-highway"]).toBeDefined();
    expect(nightPaints["place-label-city"]).toBeDefined();
    expect(nightPaints["place-label-settlement-other"]).toBeDefined();
    expect(nightPaints["region-polygon"]).toBeDefined();
    expect(nightPaints["region-label"]).toBeDefined();
    expect(nightPaints["place-label-region"]).toBeDefined();
    expect(nightPaints["building"]).toBeDefined();
  });

  it("defines attribution for all external sources", () => {
    const sources = styleJson.sources as Record<string, StyleSource>;
    for (const source of Object.values(sources)) {
      expect(source.attribution).toBeDefined();
      expect(typeof source.attribution).toBe("string");
    }
  });
});
