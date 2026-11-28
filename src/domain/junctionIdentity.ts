import { distance, type Dataset, type Junction } from "./network";

export const junctionIdentityPolicy = Object.freeze({
  nearbyMeters: 40,
  linkedMeters: 350,
  sharedSourceMeters: 15,
  approachSampleMeters: 15,
  approachToleranceMeters: 10,
});

/**
 * Logical identity is separate from graph connectivity. An identity group may
 * contain directional endpoints, but never grants permission to ride between
 * them. Routing must still use the source edges and verified connectors.
 * Unnumbered pause stops always retain their own identity.
 */
export function createJunctionIdentity(data: Dataset) {
  const nodes = new Map(data.junctions.map((node) => [node.id, node]));
  const parent = new Map(data.junctions.map((node) => [node.id, node.id]));
  function root(id: string): string {
    const next = parent.get(id);
    if (next === undefined) throw Error(`Onbekend knooppunt in identiteitsindex: ${id}`);
    if (next !== id) parent.set(id, root(next));
    return parent.get(id)!;
  }
  function merge(a: string, b: string) {
    const first = root(a),
      second = root(b);
    if (first !== second)
      parent.set(first < second ? second : first, first < second ? first : second);
  }
  const numbered = Map.groupBy(
    data.junctions.filter((node) => node.number !== null),
    (node) => node.number,
  );
  for (const group of numbered.values()) {
    for (let i = 0; i < group.length; i++)
      for (let j = i + 1; j < group.length; j++) {
        if (distance(group[i].position, group[j].position) <= junctionIdentityPolicy.nearbyMeters)
          merge(group[i].id, group[j].id);
      }
  }
  for (const edge of data.edges) {
    const a = nodes.get(edge.from),
      b = nodes.get(edge.to);
    if (
      a?.number &&
      a.number === b?.number &&
      distance(a.position, b.position) <= junctionIdentityPolicy.linkedMeters
    )
      merge(a.id, b.id);
  }
  const groups = Map.groupBy(data.junctions, (node) => root(node.id));
  return {
    same: (a: string, b: string) => root(a) === root(b),
    key: root,
    alternatives: (id: string) => groups.get(root(id))!.map((node) => node.id),
  };
}

/** Requires shared OSM relation evidence in addition to physical proximity. */
export function isDirectionalSibling(
  anchor: Junction,
  arrival: Junction,
  sibling: Junction,
  relationEndpoints: ReadonlySet<string>,
): boolean {
  return (
    sibling.id !== arrival.id &&
    relationEndpoints.has(arrival.id) &&
    relationEndpoints.has(sibling.id) &&
    Boolean(arrival.number) &&
    sibling.number === arrival.number &&
    distance(arrival.position, sibling.position) <= junctionIdentityPolicy.nearbyMeters &&
    distance(anchor.position, sibling.position) <= junctionIdentityPolicy.nearbyMeters
  );
}
