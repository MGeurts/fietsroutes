import { expect, it } from "vitest";
import {
  createNetwork,
  planRoute,
  shortestPath,
  type Dataset,
  type Position,
} from "../../src/domain/network";
import { reversedRouteStops } from "../../src/domain/reverseRoute";
import { createJunctionIdentity } from "../../src/domain/junctionIdentity";
import { NoRouteError } from "../../src/domain/routingErrors";

function fixture() {
  const positions: Position[] = [
    [5, 51],
    [5.01, 51],
    [5.01, 51.00015],
    [5.0101, 51.00007],
  ];
  const ids = ["start", "arrival", "departure", "source-alias"];
  const data: Dataset = {
    version: 1,
    fetchedAt: "",
    attribution: "",
    junctions: ids.map((id, i) => ({
      id,
      number: i === 0 ? "03" : "11",
      position: positions[i],
      network: "Fixed test network",
      owner: "Test",
    })),
    edges: [
      {
        id: "arrival-way",
        from: ids[0],
        to: ids[1],
        coordinates: [positions[0], positions[1]],
        oneWay: true,
      },
      {
        id: "departure-way",
        from: ids[2],
        to: ids[0],
        coordinates: [positions[2], positions[0]],
        oneWay: true,
      },
      { id: "connector-a", from: ids[1], to: ids[3], coordinates: [positions[1], positions[3]] },
      { id: "connector-b", from: ids[2], to: ids[3], coordinates: [positions[2], positions[3]] },
    ],
    report: { skippedEdges: 0, ambiguousIds: 0, invalidGeometry: 0 },
  };
  return createNetwork(data);
}
it("kiest het juiste richtingspunt zonder bron-ID’s uit een veranderlijke snapshot", () => {
  const network = fixture(),
    original = planRoute(network, ["start", "source-alias"]);
  const reversed = planRoute(network, reversedRouteStops(original, network));
  expect(reversed.stops).toEqual(["departure", "start"]);
  expect(reversed.steps.map((step) => step.edge.id)).toEqual(["departure-way"]);
  const twice = planRoute(network, reversedRouteStops(reversed, network));
  expect(twice.stops).toEqual(["start", "arrival"]);
  expect(
    createJunctionIdentity(network.data).same(twice.stops.at(-1)!, original.stops.at(-1)!),
  ).toBe(true);
});
it("een identiteitsgroep maakt een verboden verbinding niet berijdbaar", () => {
  const n = fixture(),
    disconnected = createNetwork({ ...n.data, edges: n.data.edges.filter((edge) => edge.oneWay) });
  expect(createJunctionIdentity(disconnected.data).same("arrival", "departure")).toBe(true);
  expect(() => shortestPath(disconnected, "arrival", "start")).toThrow(NoRouteError);
  expect(shortestPath(disconnected, "departure", "start")[0].edge.oneWay).toBe(true);
});
it("blijft gesloten bij omkeren en weigert te grote routes vóór het zoeken", () => {
  const n = fixture(),
    loop = planRoute(n, ["start", "source-alias", "start"]);
  const stops = reversedRouteStops(loop, n);
  expect(stops[0]).toBe(stops.at(-1));
  const long = {
    ...loop,
    junctions: Array.from({ length: 202 }, (_, i) => (i % 2 ? "start" : "arrival")),
  };
  expect(() => reversedRouteStops(long, n)).toThrow("maximaal 200");
});
