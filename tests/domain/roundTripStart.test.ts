import { expect, it } from "vitest";
import { createNetwork, planRoute, type Dataset } from "../../src/domain/network";
import { roundTripStopsFrom } from "../../src/domain/roundTripStart";

const positions: [number, number][] = [
  [5, 51],
  [5.01, 51],
  [5.01, 51.01],
  [5, 51.01],
];
const data: Dataset = {
  version: 1,
  fetchedAt: "",
  attribution: "",
  junctions: positions.map((position, i) => ({
    id: String(i),
    number: String(i),
    position,
    network: "",
    owner: "",
  })),
  edges: positions.map((position, i) => ({
    id: String(i),
    from: String(i),
    to: String((i + 1) % 4),
    oneWay: true,
    coordinates: [position, positions[(i + 1) % 4]],
  })),
  report: { skippedEdges: 0, ambiguousIds: 0, invalidGeometry: 0 },
};
it("verplaatst start/einde naar een automatisch tussenpunt zonder afstand of richting te veranderen", () => {
  const n = createNetwork(data),
    original = planRoute(n, ["0", "2", "0"]);
  const rotated = planRoute(n, roundTripStopsFrom(original, 1));
  expect(rotated.stops).toEqual(["1", "2", "3", "0", "1"]);
  expect(rotated.steps.map((step) => step.edge.id)).toEqual(["1", "2", "3", "0"]);
  expect(rotated.meters).toBeCloseTo(original.meters);
  for (const step of rotated.steps) expect(step.from).toBe(step.edge.from);
  expect(original.stops).toEqual(["0", "2", "0"]);
});
it("behoudt herhaalde bezoeken en pauzepunten op de gekozen bezoekpositie", () => {
  const junctions = ["a", "pause", "b", "a", "c", "a"];
  const route = { stops: ["a", "b", "c", "a"], junctions, steps: [], meters: 0 };
  expect(roundTripStopsFrom(route, 3)).toEqual(["a", "c", "a", "pause", "b", "a"]);
});
it("weigert open routes, ongeldige bezoekposities en te veel vaste punten", () => {
  const n = createNetwork(data),
    open = planRoute(n, ["0", "2"]),
    closed = planRoute(n, ["0", "0"]);
  expect(() => roundTripStopsFrom(open, 1)).toThrow("gesloten rondrit");
  const full = planRoute(n, ["0", "2", "0"]);
  for (const i of [-1, 0.5, 4, NaN])
    expect(() => roundTripStopsFrom(full, i)).toThrow("Kies een knooppunt");
  expect(() => roundTripStopsFrom(closed, 0)).toThrow("gesloten rondrit");
  expect(() =>
    roundTripStopsFrom({ ...full, junctions: [...Array(201).fill("0"), "0"] }, 1),
  ).toThrow("maximaal 200");
});
