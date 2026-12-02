import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { createNetwork, distance, planRoute, type Dataset } from "../../src/domain/network";
import {
  directions,
  directionalRoundTrip,
  routeDirection,
  roundTripSignature,
  hasExtraLoops,
} from "../../src/domain/roundTrips";
import { combineRegionalNetworks } from "../../src/domain/regionalNetwork";
const data = JSON.parse(readFileSync("public/data/netwerk-be-vlaanderen.json", "utf8")) as Dataset,
  network = createNetwork(data);
it("vindt vier officiële lussen rond Zutendaal met passende afstand en windrichting", () => {
  const start = [...network.nodes.values()]
    .filter((n) => n.number && network.adjacency.has(n.id))
    .sort(
      (a, b) => distance(a.position, [5.57, 50.93]) - distance(b.position, [5.57, 50.93]),
    )[0].id;
  const signatures = new Set<string>();
  let alternatives = 0;
  for (const d of directions) {
    const route = directionalRoundTrip(network, start, 30, d.key);
    expect(route, d.label).not.toBeNull();
    expect(route!.stops[0]).toBe(start);
    expect(route!.stops.at(-1)).toBe(start);
    expect(route!.meters).toBeGreaterThanOrEqual(24000);
    expect(route!.meters).toBeLessThanOrEqual(36000);
    expect(routeDirection(network, start, route!)).toBe(d.key);
    expect(hasExtraLoops(network, route!)).toBe(false);
    expect(route!.stops).toEqual(route!.junctions);
    const selected = planRoute(network, route!.stops);
    expect(selected.junctions).toEqual(route!.junctions);
    expect(hasExtraLoops(network, selected)).toBe(false);
    let repeated = 0;
    const seen = new Set<string>();
    for (let i = 0; i < route!.steps.length; i++) {
      const step = route!.steps[i];
      expect(network.data.edges.some((e) => e.id === step.edge.id)).toBe(true);
      if (i) expect(route!.steps[i - 1].to).toBe(step.from);
      if (seen.has(step.edge.id)) repeated += step.meters;
      seen.add(step.edge.id);
    }
    expect(repeated).toBeLessThanOrEqual(route!.meters * 0.15);
    signatures.add([...seen].sort().join(","));
    const alternative = directionalRoundTrip(network, start, 30, d.key, [
      roundTripSignature(route!),
    ]);
    // Stricter quality checks may exhaust the candidates in one direction.
    if (!alternative) continue;
    alternatives++;
    expect(roundTripSignature(alternative!)).not.toBe(roundTripSignature(route!));
    expect(routeDirection(network, start, alternative!)).toBe(d.key);
    expect(alternative!.meters).toBeGreaterThanOrEqual(24000);
    expect(alternative!.meters).toBeLessThanOrEqual(36000);
    expect(hasExtraLoops(network, alternative!)).toBe(false);
  }
  expect(signatures.size).toBe(4);
  expect(alternatives).toBeGreaterThan(0);
}, 20000);
it("verzint geen lus wanneer er geen verbindingen zijn", () => {
  const isolated = createNetwork({ ...data, edges: [] });
  for (const d of directions)
    expect(directionalRoundTrip(isolated, data.junctions[0].id, 30, d.key)).toBeNull();
  expect(() => directionalRoundTrip(network, "onbekend", 30, "north")).toThrow();
});

it("weigert het ommetje binnen knooppunt 252, ook al zijn het verschillende bronpunten", () => {
  const route = planRoute(network, ["5429160", "5434665", "5433031"]);
  expect(route.meters).toBeGreaterThan(80);
  expect(hasExtraLoops(network, route)).toBe(true);
  expect(hasExtraLoops(network, planRoute(network, ["5429160", "5434665"]))).toBe(false);
});

it("weigert een lokale uitstulping maar accepteert doorrijden over verspreide punten van één knooppunt", () => {
  const positions = [
    [5, 51],
    [5, 51.001],
    [5.0001, 51],
  ] as [number, number][];
  const local = createNetwork({
    ...data,
    junctions: positions.map((position, i) => ({
      id: String(i),
      number: "252",
      position,
      network: "Test",
      owner: "Test",
    })),
    edges: [
      [0, 1],
      [1, 2],
    ].map(([from, to], i) => ({
      id: String(i),
      from: String(from),
      to: String(to),
      coordinates: [positions[from], positions[to]],
    })),
  });
  expect(hasExtraLoops(local, planRoute(local, ["0", "1", "2"]))).toBe(true);
  expect(hasExtraLoops(local, planRoute(local, ["0", "1"]))).toBe(false);
});
it("herkent een extra lus bij gesplitste knooppunten, maar accepteert een bronkoppeling en terugkeer naar de start", () => {
  const limburg = JSON.parse(
    readFileSync("public/data/netwerk-nl-limburg.json", "utf8"),
  ) as Dataset;
  const combined = createNetwork(combineRegionalNetworks(data, limburg));
  const route = (junctions: string[]) => ({ stops: junctions, junctions, steps: [], meters: 0 });
  expect(
    hasExtraLoops(
      combined,
      route([
        "nl:41967957",
        "nl:2546673429",
        "5433479",
        "5430071",
        "nl:30976106",
        "nl:3808907965",
        "nl:41967957",
      ]),
    ),
  ).toBe(true);
  expect(
    hasExtraLoops(
      combined,
      route([
        "nl:41967957",
        "nl:2546673429",
        "5433479",
        "5430071",
        "5436816",
        "nl:41963250",
        "nl:41967957",
      ]),
    ),
  ).toBe(false);
  expect(
    hasExtraLoops(
      combined,
      route(["nl:41967957", "nl:41963250", "nl:41967957", "5436816", "nl:41967957"]),
    ),
  ).toBe(true);
});
