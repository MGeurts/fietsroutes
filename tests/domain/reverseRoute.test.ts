import { expect, it } from "vitest";
import { createNetwork, planRoute, type Dataset } from "../../src/domain/network";
import { reversedRouteStops } from "../../src/domain/reverseRoute";
import { readFileSync } from "node:fs";
import { combineRegionalNetworks } from "../../src/domain/regionalNetwork";

it("kiest bij Maastricht het terugrichtingspunt van 11 en vermijdt de omweg via 401", () => {
  const read = (name: string): Dataset =>
    JSON.parse(readFileSync(`public/data/${name}.json`, "utf8"));
  const n = createNetwork(
    combineRegionalNetworks(read("netwerk-be-vlaanderen"), read("netwerk-nl-limburg")),
  );
  const original = planRoute(n, ["nl:41967957", "nl:2546673429"]);
  const reversed = planRoute(n, reversedRouteStops(original, n));
  expect(reversed.stops).toEqual(["nl:3808907965", "nl:41967957"]);
  expect(reversed.meters).toBeLessThan(4500);
  expect(reversed.junctions.map((id) => n.nodes.get(id)!.number)).not.toContain("401");
  const again = planRoute(n, reversedRouteStops(reversed, n));
  expect(again.meters).toBeLessThan(4500);
  expect(again.stops).toEqual(original.stops);
  // Crossing from the Flemish snapshot can list junction 11 twice.
  const crossing = planRoute(n, ["nl:41967957", "5433479"]);
  const back = planRoute(n, reversedRouteStops(crossing, n));
  expect(back.stops).toEqual(["nl:3808907965", "nl:41967957"]);
  expect(back.meters).toBeLessThan(4500);
  const loop = planRoute(n, ["nl:41967957", "5433479", "5436816", "nl:41963250", "nl:41967957"]);
  const reversedLoop = planRoute(n, reversedRouteStops(loop, n));
  expect(reversedLoop.stops[0]).toBe(reversedLoop.stops.at(-1));
  expect(reversedLoop.meters).toBeLessThan(loop.meters * 1.3);
});

it("verwisselt geen gelijk genummerde knooppunten die verder uit elkaar liggen", () => {
  const n = network();
  n.nodes.get("c")!.number = n.nodes.get("b")!.number;
  const original = planRoute(n, ["a", "b"]);
  expect(reversedRouteStops(original, n)).toEqual(["b", "a"]);
});

function network(oneWay = false) {
  return createNetwork({
    version: 1,
    fetchedAt: "",
    attribution: "",
    report: { skippedEdges: 0, ambiguousIds: 0, invalidGeometry: 0 },
    junctions: ["a", "b", "c", "d"].map((id, i) => ({
      id,
      number: String(i),
      position: [i % 2, Math.floor(i / 2)],
      network: "",
      owner: "",
    })),
    edges: [
      ["a", "b"],
      ["b", "d"],
      ["d", "c"],
      ["c", "a"],
    ].map(([from, to], i) => ({
      id: String(i),
      from,
      to,
      oneWay,
      coordinates: [
        [0, 0],
        [0.01, 0],
      ],
    })),
  } as Dataset);
}
it("behoudt automatische tussenpunten en herhaalde bezoeken bij omkeren van een rondrit", () => {
  const n = network(),
    original = planRoute(n, ["a", "d", "a"]);
  const reversed = planRoute(n, reversedRouteStops(original, n));
  expect(reversed.junctions).toEqual([...original.junctions].reverse());
  expect(reversed.meters).toBe(original.meters);
  expect(planRoute(n, reversedRouteStops(reversed, n)).junctions).toEqual(original.junctions);
});
it("respecteert eenrichtingstrajecten bij het opnieuw verbinden van de tussenpunten", () => {
  const n = network(true),
    original = planRoute(n, ["a", "d"]);
  const reversed = planRoute(n, reversedRouteStops(original, n));
  expect(reversed.stops).toEqual(["d", "b", "a"]);
  for (const step of reversed.steps) {
    expect(step.from).toBe(step.edge.from);
    expect(step.to).toBe(step.edge.to);
  }
});
