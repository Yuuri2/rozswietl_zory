import { mkdir, readFile, writeFile } from "node:fs/promises";
import { isValidCell, latLngToCell } from "h3-js";

const sourcePath = new URL("../backend/src/main/resources/zorki.json", import.meta.url);
const hexesPath = new URL("../backend/src/main/resources/data/hexes.json", import.meta.url);
const outputPath = new URL("../backend/src/main/resources/data/zorki.json", import.meta.url);
const source = JSON.parse(await readFile(sourcePath, "utf8"));
const hexes = JSON.parse(await readFile(hexesPath, "utf8"));
const cityCells = new Set(hexes.cells);

function parseCoordinates(gps) {
  const coordinates = [...gps.matchAll(/(\d{1,3})°\s*(\d{1,2})[′'’]\s*(\d{1,2}(?:[.,]\d+)?)[″"”]\s*([NSWE])/g)];
  if (coordinates.length !== 2) {
    throw new Error(`Expected latitude and longitude in DMS format, got: ${gps}`);
  }

  const values = coordinates.map(([, degrees, minutes, seconds, direction]) => {
    const value = Number(degrees) + Number(minutes) / 60 + Number(seconds.replace(",", ".")) / 3600;
    return direction === "S" || direction === "W" ? -value : value;
  });
  const latitude = coordinates.find((match) => match[4] === "N" || match[4] === "S");
  const longitude = coordinates.find((match) => match[4] === "E" || match[4] === "W");
  if (!latitude || !longitude) {
    throw new Error(`Expected one latitude and one longitude in DMS format, got: ${gps}`);
  }

  const lat = values[coordinates.indexOf(latitude)];
  const lng = values[coordinates.indexOf(longitude)];
  if (lat < 50 || lat > 50.07 || lng < 18.6 || lng > 18.76) {
    throw new Error(`Żorek coordinate is outside the expected Żory bounds: ${gps}`);
  }
  return { lat, lng };
}

if (source.length !== 32) {
  throw new Error(`Expected 32 source Żorki, got ${source.length}`);
}

const zorki = source
  .map(({ id, name, gps }) => {
    const { lat, lng } = parseCoordinates(gps);
    const hex = latLngToCell(lat, lng, hexes.resolution);
    if (!isValidCell(hex) || !cityCells.has(hex)) {
      throw new Error(`Żorek ${id} maps to a cell outside the city grid: ${hex}`);
    }

    return {
      id: String(id),
      nr: Number(id),
      name,
      lat,
      lng,
      hex,
      description: `${name}.`,
      funFact: "Ciekawostka wkrótce.",
      photo: null,
    };
  })
  .sort((left, right) => left.nr - right.nr);

if (new Set(zorki.map(({ id }) => id)).size !== zorki.length) {
  throw new Error("Source Żorek IDs must be unique");
}

await mkdir(new URL("../backend/src/main/resources/data/", import.meta.url), { recursive: true });
await writeFile(outputPath, `${JSON.stringify(zorki, null, 2)}\n`, "utf8");
console.log(`Wrote ${zorki.length} Żorki to ${outputPath.pathname}`);
