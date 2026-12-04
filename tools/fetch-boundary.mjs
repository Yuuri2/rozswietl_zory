import { mkdir, writeFile } from "node:fs/promises";

const relationId = 2442642;
const outputPath = new URL("./data/zory-boundary.geojson", import.meta.url);
const endpoint = new URL("https://nominatim.openstreetmap.org/lookup");
endpoint.searchParams.set("osm_ids", `R${relationId}`);
endpoint.searchParams.set("format", "jsonv2");
endpoint.searchParams.set("polygon_geojson", "1");

const response = await fetch(endpoint, {
  headers: {
    "User-Agent": "RozswietlZory/1.0 (OpenStreetMap boundary data import; github.com/Yuuri2/rozswietl_zory)",
  },
});
if (!response.ok) {
  throw new Error(`Boundary request failed: HTTP ${response.status}`);
}

const places = await response.json();
const city = places.find(
  (place) => place.osm_type === "relation" && place.osm_id === relationId && place.name === "Żory",
);
if (!city?.geojson || !["Polygon", "MultiPolygon"].includes(city.geojson.type)) {
  throw new Error(`OpenStreetMap relation ${relationId} did not return Żory polygon geometry`);
}

const feature = {
  type: "Feature",
  properties: {
    name: "Żory",
    osmType: "relation",
    osmId: relationId,
    attribution: "Data © OpenStreetMap contributors, ODbL 1.0",
  },
  geometry: city.geojson,
};

await mkdir(new URL("./data/", import.meta.url), { recursive: true });
await writeFile(outputPath, `${JSON.stringify(feature, null, 2)}\n`, "utf8");
console.log(`Saved OpenStreetMap relation ${relationId} to ${outputPath.pathname}`);
