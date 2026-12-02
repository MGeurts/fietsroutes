import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { combineRegionalNetworks } from "../../src/domain/regionalNetwork";
import { createNetwork, planRoute, type Dataset } from "../../src/domain/network";

it("keeps the distinct Maastricht 04–02 directions and connects Limburg to Vlaanderen", () => {
  const read = (name: string): Dataset =>
    JSON.parse(readFileSync(`public/data/${name}.json`, "utf8"));
  const network = createNetwork(
    combineRegionalNetworks(read("netwerk-be-vlaanderen"), read("netwerk-nl-limburg")),
  );
  const outbound = planRoute(network, ["nl:477373940", "nl:5480718970"]);
  const inbound = planRoute(network, ["nl:2145048813", "nl:477373940"]);
  expect(outbound.steps.map((step) => step.edge.id)).toEqual(["nl:192955:477373940"]);
  expect(inbound.steps.map((step) => step.edge.id)).toEqual(["nl:192955:2145048813"]);
  expect(outbound.meters).toBeLessThan(4500);
  expect(inbound.meters).toBeLessThan(4500);
  expect(
    network.data.edges.some(
      (edge) => edge.id.startsWith("connection:") && edge.to.startsWith("nl:"),
    ),
  ).toBe(true);
});

it("koppelt beide richtingspunten van Maastricht 11 aan het gedeelde Vlaamse knooppunt", () => {
  const read = (name: string): Dataset =>
    JSON.parse(readFileSync(`public/data/${name}.json`, "utf8"));
  const network = createNetwork(
    combineRegionalNetworks(read("netwerk-be-vlaanderen"), read("netwerk-nl-limburg")),
  );
  const route = planRoute(network, ["5433479", "nl:41967957"]);
  expect(route.meters).toBeLessThan(4500);
  expect(route.steps.map((step) => step.edge.id)).toEqual([
    "connection:5433479:nl:3808907965",
    "nl:192967:3808907965",
  ]);
  for (const step of route.steps.filter((step) => step.edge.oneWay)) {
    expect(step.from).toBe(step.edge.from);
    expect(step.to).toBe(step.edge.to);
  }
});
