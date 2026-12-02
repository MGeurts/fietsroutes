import { expect, it } from "vitest";
import { hasRetracedSections } from "../../src/domain/routeOverlap";
import type { PlannedRoute, Position } from "../../src/domain/network";

function route(lines: Position[][]): PlannedRoute {
  return {
    stops: [],
    junctions: [],
    meters: 0,
    steps: lines.map((coordinates, i) => ({
      from: String(i),
      to: String(i + 1),
      coordinates,
      meters: 0,
      edge: { id: `source-${i}`, from: String(i), to: String(i + 1), coordinates },
    })),
  };
}
it("herkent dezelfde weg terug met andere bron-ID’s en andere geometrische meetpunten", () => {
  expect(
    hasRetracedSections(
      route([
        [
          [5, 51],
          [5.02, 51],
        ],
        [
          [5.02, 51],
          [5.013, 51.00002],
          [5.007, 51.00002],
          [5, 51],
        ],
      ]),
    ),
  ).toBe(true);
});
it("accepteert een eenvoudige rondrit en een dwarse kruising", () => {
  expect(
    hasRetracedSections(
      route([
        [
          [5, 51],
          [5.02, 51],
          [5.02, 51.02],
          [5, 51.02],
          [5, 51],
        ],
      ]),
    ),
  ).toBe(false);
  expect(
    hasRetracedSections(
      route([
        [
          [5, 51],
          [5.02, 51.02],
          [5, 51.02],
          [5.02, 51],
          [5, 51],
        ],
      ]),
    ),
  ).toBe(false);
});
it("beschouwt een aparte parallelle weg niet als hetzelfde traject", () => {
  expect(
    hasRetracedSections(
      route([
        [
          [5, 51],
          [5.02, 51],
          [5.02, 51.0003],
          [5, 51.0003],
        ],
      ]),
    ),
  ).toBe(false);
});
