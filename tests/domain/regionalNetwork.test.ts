import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { combineRegionalNetworks } from "../../src/domain/regionalNetwork";
import { createNetwork, planRoute, type Dataset } from "../../src/domain/network";

it("verbindt Uikhoven 52 zodat 53–36 via 52 en 17 loopt, ook in omgekeerde richting", () => {
  const read = (name: string): Dataset =>
    JSON.parse(readFileSync(`public/data/${name}.json`, "utf8"));
  const vl = read("netwerk-be-vlaanderen"),
    nl = read("netwerk-nl-limburg");
  const source = JSON.stringify([vl, nl]);
  const network = createNetwork(combineRegionalNetworks(vl, nl));
  const route = planRoute(network, ["5432901", "nl:539129324"]);
  expect(route.junctions.slice(0, 4)).toEqual([
    "5432901",
    "5422395",
    "nl:2056791568",
    "nl:42074673",
  ]);
  expect(route.junctions).not.toContain("5427111");
  const reverse = planRoute(network, ["nl:539129324", "5432901"]);
  expect(reverse.junctions.slice(-4)).toEqual([
    "nl:42074673",
    "nl:2056791568",
    "5422395",
    "5432901",
  ]);
  expect(route.meters).toBeLessThan(18000);
  expect(reverse.meters).toBeLessThan(18000);
  expect(JSON.stringify([vl, nl])).toBe(source);
});

it("past de gerichte koppeling bij 52 niet toe bij gewijzigde positie of bronaansluiting", () => {
  const read = (name: string): Dataset =>
    JSON.parse(readFileSync(`public/data/${name}.json`, "utf8"));
  const vl = read("netwerk-be-vlaanderen"),
    nl = read("netwerk-nl-limburg");
  const hasLink = (v: Dataset, n: Dataset) =>
    combineRegionalNetworks(v, n).edges.some(
      (edge) => edge.id === "connection:5422395:nl:2056791568",
    );
  expect(hasLink(vl, nl)).toBe(true);
  const moved = structuredClone(nl);
  moved.junctions.find((node) => node.id === "nl:2056791568")!.position = [5.732, 50.93];
  expect(hasLink(vl, moved)).toBe(false);
  expect(hasLink(vl, { ...nl, edges: nl.edges.filter((edge) => edge.id !== "nl:222747") })).toBe(
    false,
  );
  const link = vl.edges.find((e) => e.from === "5432901" && e.to === "5422395")!;
  const rest = vl.edges.filter((e) => e !== link);
  expect(hasLink({ ...vl, edges: rest }, nl)).toBe(false);
  expect(hasLink({ ...vl, edges: [...rest, { ...link, id: "renumbered" }] }, nl)).toBe(true);
  expect(hasLink({ ...vl, edges: [...rest, { ...link, oneWay: true }] }, nl)).toBe(false);
  expect(hasLink({ ...vl, edges: [...vl.edges, { ...link, id: "duplicate" }] }, nl)).toBe(false);
  expect(
    hasLink(vl, {
      ...nl,
      edges: nl.edges.map((edge) => (edge.id === "nl:222747" ? { ...edge, oneWay: true } : edge)),
    }),
  ).toBe(false);
});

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
