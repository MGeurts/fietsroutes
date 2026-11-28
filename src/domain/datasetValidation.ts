import type { Dataset } from "./network";

export class DatasetValidationError extends Error {
  constructor(detail: string) {
    super(`Ongeldige netwerkgegevens: ${detail}`);
    this.name = "DatasetValidationError";
  }
}

/** Validate external JSON once at the I/O boundary, before merging or indexing. */
export function parseDataset(value: unknown): Dataset {
  const fail = (detail: string): never => {
    throw new DatasetValidationError(detail);
  };
  const record = (input: unknown): input is Record<string, unknown> =>
    Boolean(input && typeof input === "object" && !Array.isArray(input));
  const text = (input: unknown): input is string => typeof input === "string";
  const id = (input: unknown): input is string => text(input) && input.trim().length > 0;
  const count = (input: unknown) =>
    typeof input === "number" && Number.isSafeInteger(input) && input >= 0;
  const position = (input: unknown) =>
    Array.isArray(input) &&
    input.length === 2 &&
    input.every((n) => typeof n === "number" && Number.isFinite(n)) &&
    Math.abs(input[0]) <= 180 &&
    Math.abs(input[1]) <= 90;
  if (!record(value) || value.version !== 1) return fail("onbekende versie.");
  if (
    !text(value.fetchedAt) ||
    !Number.isFinite(Date.parse(value.fetchedAt)) ||
    !text(value.attribution)
  )
    return fail("bronmetadata ontbreekt.");
  if (!Array.isArray(value.junctions) || !Array.isArray(value.edges))
    return fail("knooppunten of trajecten ontbreken.");
  const nodes = new Set<string>(),
    edges = new Set<string>();
  for (const node of value.junctions) {
    if (
      !record(node) ||
      !id(node.id) ||
      !(node.number === null || id(node.number)) ||
      !position(node.position) ||
      !(node.network === null || text(node.network)) ||
      !(node.owner === null || text(node.owner))
    )
      return fail("ongeldig knooppunt.");
    if (nodes.has(node.id)) return fail(`dubbel knooppunt-ID ${node.id}.`);
    nodes.add(node.id);
  }
  for (const edge of value.edges) {
    if (
      !record(edge) ||
      !id(edge.id) ||
      !id(edge.from) ||
      !id(edge.to) ||
      !nodes.has(edge.from) ||
      !nodes.has(edge.to)
    )
      return fail("ongeldige trajectaansluiting.");
    if (edges.has(edge.id)) return fail(`dubbel traject-ID ${edge.id}.`);
    edges.add(edge.id);
    if (
      !Array.isArray(edge.coordinates) ||
      edge.coordinates.length < 2 ||
      !edge.coordinates.every(position)
    )
      return fail(`ongeldige geometrie bij ${edge.id}.`);
    if (edge.oneWay !== undefined && typeof edge.oneWay !== "boolean")
      return fail(`ongeldige rijrichting bij ${edge.id}.`);
  }
  if (!record(value.report)) return fail("kwaliteitsrapport ontbreekt.");
  for (const key of ["skippedEdges", "ambiguousIds", "invalidGeometry"])
    if (!count(value.report[key])) return fail(`ongeldige rapporttelling ${key}.`);
  for (const key of ["oneWayEdges", "unknownDirection", "directionConflict"])
    if (value.report[key] !== undefined && !count(value.report[key]))
      return fail(`ongeldige rapporttelling ${key}.`);
  if (
    value.report.oneWayEdges !== undefined &&
    value.report.oneWayEdges !== value.edges.filter((edge) => edge.oneWay === true).length
  )
    return fail("telling van eenrichtingstrajecten klopt niet.");
  if (value.regions !== undefined) {
    if (!Array.isArray(value.regions)) return fail("ongeldige regiometadata.");
    for (const region of value.regions) {
      if (
        !record(region) ||
        !text(region.name) ||
        !text(region.fetchedAt) ||
        !Number.isFinite(Date.parse(region.fetchedAt)) ||
        !count(region.numbered) ||
        !count(region.edges) ||
        !count(region.excluded) ||
        !(region.oneWay === null || count(region.oneWay))
      )
        return fail("ongeldige regiometadata.");
    }
  }
  // Source surveys may omit descriptive labels; normalize these without
  // mutating external JSON or weakening topology/coordinate checks.
  return {
    ...value,
    junctions: value.junctions.map((node) => ({
      ...node,
      network: node.network ?? "",
      owner: node.owner ?? "",
    })),
  } as unknown as Dataset;
}
