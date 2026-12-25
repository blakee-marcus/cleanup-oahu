import fs from "node:fs";

const style = JSON.parse(
  fs.readFileSync("public/maps/styles/oahu.json", "utf8"),
);

// Add new source for regions
style.sources["oahu-regions"] = {
  type: "geojson",
  data: "/maps/data/oahu-regions.geojson",
  attribution:
    "© cleanup-oahu region boundaries (fixture data, not authoritative geography)",
};

// Find insertion point after place-label-region
const insertIdx =
  style.layers.findIndex((l) => l.id === "place-label-region") + 1;

// Add region-polygon layer
style.layers.splice(insertIdx, 0, {
  id: "region-polygon",
  type: "fill",
  source: "oahu-regions",
  "source-layer": "features",
  filter: ["!=", ["get", "class"], "region"],
  paint: {
    "fill-color": "#2A3A4A",
    "fill-opacity": 0.05,
  },
  layout: {
    visibility: "visible",
  },
});

// Add region-label layer
style.layers.splice(insertIdx + 1, 0, {
  id: "region-label",
  type: "symbol",
  source: "oahu-regions",
  "source-layer": "features",
  filter: ["!=", ["get", "class"], "region"],
  layout: {
    "text-field": ["get", "name"],
    "text-font": ["Noto Sans Bold"],
    "text-transform": "uppercase",
    "text-size": [
      "interpolate",
      ["linear"],
      ["zoom"],
      9,
      18,
      10,
      24,
      11,
      28,
      13,
      20,
    ],
    "text-max-width": 10,
    "text-letter-spacing": 0.12,
    visibility: "visible",
  },
  paint: {
    "text-color": "#2A3A4A",
    "text-halo-color": "#F1F3F8",
    "text-halo-width": 2,
  },
});

fs.writeFileSync(
  "public/maps/styles/oahu.json",
  JSON.stringify(style, null, 2),
);
console.log("Style updated successfully");
