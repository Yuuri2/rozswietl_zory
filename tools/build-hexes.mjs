import { mkdir, readFile, writeFile } from "node:fs/promises";
import { cellToLatLng, isValidCell, polygonToCells } from "h3-js";

const resolution = 9;
const boundaryPath = new URL("./data/zory-boundary.geojson", import.meta.url);
const outputPath = new URL("../backend/src/main/resources/data/hexes.json", import.meta.url);
const boundary = JSON.parse(await readFile(boundaryPath, "utf8"));
const geometry = boundary.geometry;
if (!geometry || !["Polygon", "MultiPolygon"].includes(geometry.type)) {
  throw new Error("Boundary GeoJSON must contain a Polygon or MultiPolygon geometry");
}

const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
const cells = new Set();
for (const polygon of polygons) {
  for (const cell of polygonToCells(polygon, resolution, true)) {
    cells.add(cell);
  }
}

const sortedCells = [...cells].sort();
if (sortedCells.length < 500 || sortedCells.length > 800) {
  throw new Error(`Expected 500–800 H3 cells at resolution ${resolution}, got ${sortedCells.length}`);
}
for (const cell of sortedCells) {
  if (!isValidCell(cell) || cellToLatLng(cell).some((coordinate) => !Number.isFinite(coordinate))) {
    throw new Error(`Invalid H3 cell generated: ${cell}`);
  }
}

await mkdir(new URL("../backend/src/main/resources/data/", import.meta.url), { recursive: true });
await writeFile(outputPath, `${JSON.stringify({ resolution, cells: sortedCells }, null, 2)}\n`, "utf8");
console.log(`Wrote ${sortedCells.length} unique H3 resolution ${resolution} cells to ${outputPath.pathname}`);
