import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { DatasetValidationError, parseDataset } from "../../src/domain/datasetValidation";
import type { Dataset } from "../../src/domain/network";

function fixture(): Dataset {
  return {
    version: 1,
    fetchedAt: "2026-11-28T12:00:00Z",
    attribution: "Test",
    junctions: ["1", "2"].map((id, i) => ({
      id,
      number: id,
      position: [5 + i / 100, 51],
      network: "Test",
      owner: "Test",
    })),
    edges: [
      {
        id: "a",
        from: "1",
        to: "2",
        coordinates: [
          [5, 51],
          [5.01, 51],
        ],
        oneWay: true,
      },
    ],
    report: { skippedEdges: 0, ambiguousIds: 0, invalidGeometry: 0, oneWayEdges: 1 },
  };
}
it("accepteert geldige data zonder de invoer te veranderen", () => {
  const data = fixture(),
    before = JSON.stringify(data);
  expect(parseDataset(data)).toEqual(data);
  expect(JSON.stringify(data)).toBe(before);
});
it("normaliseert ontbrekende beschrijvende bronlabels zonder bronobjecten te wijzigen", () => {
  const source = fixture();
  const input = {
    ...source,
    junctions: [{ ...source.junctions[0], network: null, owner: null }, source.junctions[1]],
  };
  const parsed = parseDataset(input);
  expect(parsed.junctions[0].network).toBe("");
  expect(parsed.junctions[0].owner).toBe("");
  expect(input.junctions[0].network).toBeNull();
});
for (const name of ["netwerk-be-vlaanderen", "netwerk-nl-limburg"])
  it(`valideert de meegeleverde snapshot ${name}`, () => {
    expect(() =>
      parseDataset(JSON.parse(readFileSync(`public/data/${name}.json`, "utf8"))),
    ).not.toThrow();
  });
for (const [name, change] of [
  [
    "versie",
    (d: Dataset) => {
      d.version = 2;
    },
  ],
  [
    "brondatum",
    (d: Dataset) => {
      d.fetchedAt = "geen datum";
    },
  ],
  [
    "dubbel knooppunt",
    (d: Dataset) => {
      d.junctions.push(d.junctions[0]);
    },
  ],
  [
    "dubbel traject",
    (d: Dataset) => {
      d.edges.push(d.edges[0]);
    },
  ],
  [
    "onbekende aansluiting",
    (d: Dataset) => {
      d.edges[0].to = "missing";
    },
  ],
  [
    "oneindige positie",
    (d: Dataset) => {
      d.junctions[0].position[0] = Infinity;
    },
  ],
  [
    "ongeldige breedtegraad",
    (d: Dataset) => {
      d.junctions[0].position[1] = 91;
    },
  ],
  [
    "lege geometrie",
    (d: Dataset) => {
      d.edges[0].coordinates = [];
    },
  ],
  [
    "ongeldige lengtegraad",
    (d: Dataset) => {
      d.edges[0].coordinates[0][0] = 181;
    },
  ],
  [
    "negatieve telling",
    (d: Dataset) => {
      d.report.skippedEdges = -1;
    },
  ],
  [
    "verkeerde richtingstelling",
    (d: Dataset) => {
      d.report.oneWayEdges = 0;
    },
  ],
  [
    "ongeldige regio",
    (d: Dataset) => {
      d.regions = [
        { name: "Test", fetchedAt: "", numbered: 1, edges: 1, excluded: 0, oneWay: null },
      ];
    },
  ],
] as const)
  it(`weigert ${name}`, () => {
    const data = fixture();
    change(data);
    expect(() => parseDataset(data)).toThrow(DatasetValidationError);
  });
it.each([
  null,
  [],
  {},
  { ...fixture(), report: null },
  { ...fixture(), edges: [null] },
  { ...fixture(), junctions: "nodes" },
  { ...fixture(), edges: [{ ...fixture().edges[0], oneWay: "yes" }] },
])("weigert beschadigde JSON-structuren (%#)", (value) => {
  expect(() => parseDataset(value)).toThrow(DatasetValidationError);
});
