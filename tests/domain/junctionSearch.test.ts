import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { createNetwork, type Dataset } from "../../src/domain/network";
import { searchJunctions } from "../../src/domain/places";

const data: Dataset = JSON.parse(readFileSync("public/data/netwerk-nl-limburg.json", "utf8"));
const network = createNetwork(data);
it("onderscheidt gelijke nummers met plaats, land en afstand vanaf de gekozen referentie", () => {
  const results = searchJunctions(network, "07", [5.77, 50.94], "laatste routepunt");
  expect(results.length).toBeGreaterThan(1);
  expect(results.every((r) => r.label.startsWith("Knooppunt 07 · bij "))).toBe(true);
  expect(
    results.every((r) => /Nederland · \d+,\d km hemelsbreed vanaf laatste routepunt/.test(r.sub)),
  ).toBe(true);
  expect(new Set(results.map((r) => r.label)).size).toBeGreaterThan(1);
});
it("bundelt bewezen richtingspunten bij Bunde, zonder alleen nabijheid als bewijs te gebruiken", () => {
  const results = searchJunctions(network, "52", [5.7255, 50.8908]);
  expect(results.filter((r) => ["nl:6124744413", "nl:6124744430"].includes(r.key))).toHaveLength(1);
  const isolated = createNetwork({
    ...data,
    edges: data.edges.map((e) => ({ ...e, id: "unverified-" + e.id })),
  });
  expect(
    searchJunctions(isolated, "52", [5.7255, 50.8908]).filter((r) =>
      ["nl:6124744413", "nl:6124744430"].includes(r.key),
    ),
  ).toHaveLength(2);
});
it("sorteert dezelfde nummers vanaf de referentiepositie", () => {
  const node = data.junctions.find((n) => n.number === "07")!;
  expect(searchJunctions(network, "07", node.position)[0].key).toBe(node.id);
});
