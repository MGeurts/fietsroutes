import { expect, it } from "vitest";
import {
  combineTourismSnapshots,
  type TourismPlace,
  type TourismSnapshot,
} from "../../src/domain/tourism";

const place: TourismPlace = {
  id: "node/1",
  name: "Café",
  kind: "Café",
  category: "food",
  position: [5.7, 51],
};
const snapshot = (fetchedAt: string, places: TourismPlace[]): TourismSnapshot => ({
  version: 1,
  fetchedAt,
  places,
});
it("ontdubbelt overlap op OSM-type en ID en kiest de nieuwste gegevens ongeacht regiovolgorde", () => {
  const old = snapshot("2026-11-28", [place, { ...place, id: "way/1", name: "Ander object" }]);
  const fresh = snapshot("2026-11-30", [
    { ...place, name: "Nieuw café" },
    { ...place, id: "node/2" },
  ]);
  const before = JSON.stringify([old, fresh]);
  for (const sources of [
    [old, fresh],
    [fresh, old],
  ]) {
    const merged = combineTourismSnapshots(sources);
    expect(merged.places).toHaveLength(3);
    expect(merged.places.find((p) => p.id === "node/1")?.name).toBe("Nieuw café");
    expect(merged.places.some((p) => p.id === "way/1")).toBe(true);
    expect(merged.fetchedAt).toBe("2026-11-28T00:00:00.000Z");
  }
  expect(JSON.stringify([old, fresh])).toBe(before);
});
it("houdt bij gelijke datums vaste bronvolgorde aan en verwerkt lege regio’s", () => {
  const first = snapshot("2026-11-30", [place]);
  expect(
    combineTourismSnapshots([first, snapshot("2026-11-30", [{ ...place, name: "Tweede" }])])
      .places[0].name,
  ).toBe("Café");
  expect(combineTourismSnapshots([first, snapshot("2026-11-30", [])]).places).toEqual([place]);
});
it("weigert ontbrekende, ongeldige en ongedateerde bronnen", () => {
  expect(() => combineTourismSnapshots([])).toThrow();
  expect(() => combineTourismSnapshots([snapshot("geen datum", [place])])).toThrow("datum");
  expect(() =>
    combineTourismSnapshots([snapshot("2026-11-30", [{ ...place, id: "invalid" }])]),
  ).toThrow("plaats");
});
