import { expect, it } from "vitest";
import { createJunctionIdentity, isDirectionalSibling } from "../../src/domain/junctionIdentity";
import { hasExtraLoops } from "../../src/domain/roundTrips";
import { createNetwork, type Dataset, type Junction } from "../../src/domain/network";

const node = (id: string, x: number, number: string | null = "11"): Junction => ({
  id,
  number,
  position: [5 + x / 70000, 51],
  network: "Test",
  owner: "Test",
});
function data(): Dataset {
  const junctions = [
    node("a", 0),
    node("b", 20),
    node("c", 200),
    node("d", 1000),
    node("pause", 0, null),
    node("different", 0, "12"),
  ];
  return {
    version: 1,
    fetchedAt: "",
    attribution: "",
    junctions,
    edges: [
      {
        id: "source-link",
        from: "b",
        to: "c",
        coordinates: [junctions[1].position, junctions[2].position],
      },
    ],
    report: { skippedEdges: 0, ambiguousIds: 0, invalidGeometry: 0 },
  };
}
it("groepeert nabijgelegen richtingspunten en expliciete aansluitingen, maar geen losse gelijke nummers", () => {
  const identity = createJunctionIdentity(data());
  expect(identity.alternatives("a").sort()).toEqual(["a", "b", "c"]);
  expect(identity.same("a", "d")).toBe(false);
  expect(identity.same("a", "pause")).toBe(false);
  expect(identity.same("a", "different")).toBe(false);
  const unlinked = data();
  unlinked.edges = [];
  expect(createJunctionIdentity(unlinked).same("a", "c")).toBe(false);
});
it("geeft stabiele identiteit ongeacht bronvolgorde en verandert geen routeerbaarheid", () => {
  const source = data(),
    original = JSON.stringify(source);
  const first = createJunctionIdentity(source);
  const second = createJunctionIdentity({ ...source, junctions: [...source.junctions].reverse() });
  expect(first.key("c")).toBe(second.key("a"));
  expect(JSON.stringify(source)).toBe(original);
  expect(createNetwork(source).adjacency.has("a")).toBe(false);
  expect(() => first.key("missing")).toThrow("Onbekend knooppunt");
});
it("vereist relatiebewijs voor een extra netwerkkoppeling", () => {
  const [a, b, c] = data().junctions;
  expect(isDirectionalSibling(a, a, b, new Set(["a", "b"]))).toBe(true);
  expect(isDirectionalSibling(a, a, b, new Set(["a"]))).toBe(false);
  expect(isDirectionalSibling(a, a, b, new Set(["b"]))).toBe(false);
  expect(isDirectionalSibling(a, a, c, new Set(["a", "c"]))).toBe(false);
});
it("gebruikt dezelfde identiteit voor luscontrole, met alleen sluiting aan de start toegestaan", () => {
  const network = createNetwork(data());
  const route = (junctions: string[]) => ({ junctions, stops: junctions, steps: [], meters: 0 });
  expect(hasExtraLoops(network, route(["a", "b", "d", "a"]))).toBe(false);
  expect(hasExtraLoops(network, route(["different", "a", "d", "b", "different"]))).toBe(true);
});
