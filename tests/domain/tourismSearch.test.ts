import { expect, it } from "vitest";
import { searchTourism } from "../../src/domain/places";
import type { TourismPlace } from "../../src/domain/tourism";

const places: TourismPlace[] = [
  {
    id: "node/1",
    name: "Crîbhoeve",
    kind: "Café",
    category: "food",
    position: [5, 51],
    address: "Bosstraat 1",
  },
  {
    id: "node/2",
    name: "Cribhoeve camping",
    kind: "Camping",
    category: "stay",
    position: [5.01, 51],
  },
  { id: "node/3", name: "Museum", kind: "Museum", category: "sight", position: [5, 51] },
];
it("zoekt accentongevoelig op naam, type en adres en behoudt details voor de popup", () => {
  expect(searchTourism(places, " CRIBHOEVE ", [5, 51]).map((r) => r.place?.id)).toEqual([
    "node/1",
    "node/2",
  ]);
  expect(searchTourism(places, "cafe bosstraat", [5, 51])[0].place).toBe(places[0]);
  expect(searchTourism(places, "camping", [5, 51])[0].sub).toBe("Camping");
  expect(searchTourism(places, "x", [5, 51])).toEqual([]);
  expect(searchTourism(places, "onbekend", [5, 51])).toEqual([]);
});
it("sorteert gelijke namen op nabijheid en begrenst de resultaten", () => {
  const many = Array.from(
    { length: 20 },
    (_, i): TourismPlace => ({ ...places[0], id: `node/${i}`, position: [5 + i / 100, 51] }),
  );
  const result = searchTourism(many.reverse(), "cribhoeve", [5, 51]);
  expect(result).toHaveLength(12);
  expect(result[0].place?.id).toBe("node/0");
});
