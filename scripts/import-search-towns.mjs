import { writeFile } from "node:fs/promises";
import { unzipSync, strFromU8 } from "fflate";

// GeoNames cities1000, CC BY 4.0: https://www.geonames.org/
// Keep nearby populated places for offline geographic search context.
const response = await fetch("https://download.geonames.org/export/dump/cities1000.zip");
if (!response.ok) throw Error(`GeoNames: HTTP ${response.status}`);
const zip = unzipSync(new Uint8Array(await response.arrayBuffer()));
const towns = strFromU8(zip["cities1000.txt"])
  .trim()
  .split("\n")
  .map((line) => line.split("\t"))
  .filter(
    (c) =>
      ["BE", "NL"].includes(c[8]) &&
      +c[4] >= 50.6 &&
      +c[4] <= 51.85 &&
      +c[5] >= 2.4 &&
      +c[5] <= 6.3,
  )
  .map((c) => ({ name: c[1], country: c[8], position: [+c[5], +c[4]] }));
if (towns.length < 1000) throw Error("Onvolledige GeoNames-plaatsnamenlijst");
await writeFile(
  new URL("../src/domain/searchTowns.json", import.meta.url),
  JSON.stringify(towns, null, 2) + "\n",
);
