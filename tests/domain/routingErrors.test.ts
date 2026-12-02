import { afterEach, expect, it, vi } from "vitest";
import * as routing from "../../src/domain/network";
import { directionalRoundTrip } from "../../src/domain/roundTrips";
import { reversedRouteStops } from "../../src/domain/reverseRoute";
import { NoRouteError, UnknownJunctionError } from "../../src/domain/routingErrors";
import type { Dataset } from "../../src/domain/network";

const positions: routing.Position[] = [
  [5, 51],
  [5.025, 51.03],
  [4.975, 51.03],
];
const data: Dataset = {
  version: 1,
  fetchedAt: "",
  attribution: "",
  junctions: positions.map((position, i) => ({
    id: String(i),
    number: String(i),
    position,
    network: "Test",
    owner: "Test",
  })),
  edges: [
    [0, 1],
    [1, 2],
    [2, 0],
  ].map(([from, to], i) => ({
    id: String(i),
    from: String(from),
    to: String(to),
    coordinates: [positions[from], positions[to]],
  })),
  report: { skippedEdges: 0, ambiguousIds: 0, invalidGeometry: 0 },
};
afterEach(() => vi.restoreAllMocks());
it("onderscheidt ontbrekende verbindingen van onbekende invoer", () => {
  const isolated = routing.createNetwork({ ...data, edges: [] });
  expect(() => routing.shortestPath(isolated, "0", "1")).toThrow(NoRouteError);
  expect(() => routing.shortestPath(isolated, "0", "missing")).toThrow(UnknownJunctionError);
});
it("geeft programmeerfouten door vanuit de rondritzoeker", () => {
  vi.spyOn(routing, "shortestPath").mockImplementation(() => {
    throw new TypeError("defecte graaf");
  });
  expect(() => directionalRoundTrip(routing.createNetwork(data), "0", 15, "north")).toThrow(
    "defecte graaf",
  );
});
it("geeft programmeerfouten door bij omkeren", () => {
  const network = routing.createNetwork(data),
    route = routing.planRoute(network, ["0", "1"]);
  vi.spyOn(routing, "shortestPath").mockImplementation(() => {
    throw new TypeError("defecte graaf");
  });
  expect(() => reversedRouteStops(route, network)).toThrow("defecte graaf");
});
it("probeert verder na een verwachte ontbrekende verbinding", () => {
  vi.spyOn(routing, "shortestPath").mockImplementation(() => {
    throw new NoRouteError();
  });
  expect(directionalRoundTrip(routing.createNetwork(data), "0", 15, "north")).toBeNull();
});
