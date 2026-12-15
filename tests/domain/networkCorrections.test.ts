import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import {
  applyNetworkCorrections,
  isRequiredJunctionCrossing,
} from "../../src/domain/networkCorrections";
import { createNetwork, planRoute, type Dataset } from "../../src/domain/network";
import { parseDataset } from "../../src/domain/datasetValidation";
import { hasExtraLoops } from "../../src/domain/roundTrips";

const source: Dataset = JSON.parse(readFileSync("public/data/netwerk-be-vlaanderen.json", "utf8"));
it("neemt rechtsaf van 251 naar 62 en behoudt de verplichte oversteek in de terugrichting", () => {
  const corrected = applyNetworkCorrections(source),
    network = createNetwork(corrected);
  const outward = planRoute(network, ["5431851", "5435161"]);
  const returning = planRoute(network, ["5435161", "5431851"]);
  expect(outward.junctions).toEqual(["5431851", "5429160", "5433031", "5435161"]);
  expect(outward.steps[1].edge.id).toBe("local:252:right-turn");
  expect(returning.junctions).toEqual(["5435161", "5433031", "5434665", "5429160", "5431851"]);
  expect(returning.steps.some((step) => step.edge.id === "local:252:right-turn")).toBe(false);
  expect(returning.meters - outward.meters).toBeGreaterThan(80);
  expect(hasExtraLoops(network, outward)).toBe(false);
  expect(hasExtraLoops(network, returning)).toBe(false);
  expect(() => parseDataset(corrected)).not.toThrow();
});
it("past de correctie éénmaal toe zonder de officiële snapshot te muteren", () => {
  const before = JSON.stringify(source),
    corrected = applyNetworkCorrections(source);
  expect(JSON.stringify(source)).toBe(before);
  expect(applyNetworkCorrections(corrected)).toBe(corrected);
  expect(corrected.edges.filter((edge) => edge.id === "local:252:right-turn")).toHaveLength(1);
});
it("schakelt de correctie uit wanneer bronpunten of aansluitingen veranderen", () => {
  const moved = structuredClone(source);
  moved.junctions.find((node) => node.id === "5429160")!.position[0] += 0.001;
  expect(applyNetworkCorrections(moved)).toBe(moved);
  const crossing = source.edges.find((e) => e.from === "5433031" && e.to === "5434665")!;
  const missing = { ...source, edges: source.edges.filter((edge) => edge !== crossing) };
  const duplicate = { ...source, edges: [...source.edges, { ...crossing, id: "extra" }] };
  expect(applyNetworkCorrections(duplicate)).toBe(duplicate);
  const directed = { ...source, edges: [...missing.edges, { ...crossing, oneWay: true }] };
  expect(applyNetworkCorrections(directed)).toBe(directed);
  expect(applyNetworkCorrections(missing)).toBe(missing);
});
it("staat de noordelijke oversteek alleen in de juiste richting als noodzakelijk toe", () => {
  const renumbered = {
    ...source,
    edges: source.edges.map((edge, i) => ({ ...edge, id: String(i + 100000) })),
  };
  const corrected = applyNetworkCorrections(renumbered);
  expect(corrected.edges.some((e) => e.id === "local:252:right-turn")).toBe(true);
  const network = createNetwork(corrected);
  expect(
    isRequiredJunctionCrossing(planRoute(network, ["5433031", "5434665", "5429160"]).steps),
  ).toBe(true);
  expect(
    isRequiredJunctionCrossing(planRoute(network, ["5429160", "5434665", "5433031"]).steps),
  ).toBe(false);
});
