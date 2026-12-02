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
  expect(outward.steps.map((step) => step.edge.id)).toEqual([
    "25456",
    "local:252:right-turn",
    "17233",
  ]);
  expect(outward.junctions).not.toContain("5434665");
  expect(returning.steps.map((step) => step.edge.id)).toEqual(["17233", "4990", "14198", "25456"]);
  expect(returning.junctions).toContain("5434665");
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
  const missing = { ...source, edges: source.edges.filter((edge) => edge.id !== "4990") };
  expect(applyNetworkCorrections(missing)).toBe(missing);
});
it("staat de noordelijke oversteek alleen in de juiste richting als noodzakelijk toe", () => {
  const network = createNetwork(applyNetworkCorrections(source));
  expect(
    isRequiredJunctionCrossing(planRoute(network, ["5433031", "5434665", "5429160"]).steps),
  ).toBe(true);
  expect(
    isRequiredJunctionCrossing(planRoute(network, ["5429160", "5434665", "5433031"]).steps),
  ).toBe(false);
});
