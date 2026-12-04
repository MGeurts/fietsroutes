import { isDirectionalSibling, junctionIdentityPolicy } from "./junctionIdentity";
import { distance, type Dataset, type Edge, type RegionSummary } from "./network";

function findSharedJunctions(vlaanderen: Dataset, other: Dataset): [string, string][] {
  // Compare an approach from the same numbered junction in both surveys.
  // Sample by distance so different vertex spacing does not prevent a match.
  function approaches(data: Dataset) {
    const result = new Map<string, Edge["coordinates"][]>();
    for (const { from, to, coordinates } of data.edges) {
      for (const [id, line] of [
        [from, coordinates],
        [to, [...coordinates].reverse()],
      ] as const) {
        let length = 0;
        const samples: Edge["coordinates"] = [];
        for (let i = 1; i < line.length && samples.length < 3; i++) {
          const a = line[i - 1],
            b = line[i],
            segment = distance(a, b);
          while (
            samples.length < 3 &&
            length + segment >= junctionIdentityPolicy.approachSampleMeters * (samples.length + 1)
          ) {
            const fraction =
              (junctionIdentityPolicy.approachSampleMeters * (samples.length + 1) - length) /
              segment;
            samples.push([a[0] + fraction * (b[0] - a[0]), a[1] + fraction * (b[1] - a[1])]);
          }
          length += segment;
        }
        if (samples.length < 3) continue;
        const lines = result.get(id) ?? [];
        lines.push(samples);
        result.set(id, lines);
      }
    }
    return result;
  }
  const vlApproaches = approaches(vlaanderen),
    otherApproaches = approaches(other);
  const byNumber = Map.groupBy(vlaanderen.junctions, (node) => node.number);
  const candidates: [string, string][] = [];
  for (const otherNode of other.junctions) {
    if (!otherNode.number) continue;
    for (const vl of byNumber.get(otherNode.number) ?? []) {
      if (distance(vl.position, otherNode.position) > junctionIdentityPolicy.sharedSourceMeters)
        continue;
      if (
        otherApproaches
          .get(otherNode.id)
          ?.some((a) =>
            vlApproaches
              .get(vl.id)
              ?.some((b) =>
                a.every(
                  (point, i) =>
                    distance(point, b[i]) <= junctionIdentityPolicy.approachToleranceMeters,
                ),
              ),
          )
      ) {
        candidates.push([vl.id, otherNode.id]);
      }
    }
  }
  // Confirmed border junction 52 at Uikhoven: the surveys end on opposite
  // approaches, so there is no shared approach to match automatically.
  // Keep this exception tied to the exact source nodes and incident routes.
  const border52 = vlaanderen.junctions.find((node) => node.id === "5422395");
  const other52 = other.junctions.find((node) => node.id === "nl:2056791568");
  if (
    border52?.number === "52" &&
    other52?.number === "52" &&
    distance(border52.position, [5.7316, 50.93]) < 5 &&
    distance(other52.position, [5.7316103, 50.9300199]) < 5 &&
    vlaanderen.edges.some(
      (edge) =>
        edge.id === "1453" && edge.from === "5432901" && edge.to === border52.id && !edge.oneWay,
    ) &&
    vlaanderen.edges.some(
      (edge) =>
        edge.id === "19472" && edge.from === "5427111" && edge.to === border52.id && !edge.oneWay,
    ) &&
    other.edges.some(
      (edge) =>
        edge.id === "nl:222747" &&
        edge.from === "nl:42074673" &&
        edge.to === other52.id &&
        !edge.oneWay,
    ) &&
    !candidates.some(([from, to]) => from === border52.id && to === other52.id)
  ) {
    candidates.push([border52.id, other52.id]);
  }
  const byVl = Map.groupBy(candidates, (pair) => pair[0]),
    byOther = Map.groupBy(candidates, (pair) => pair[1]);
  return candidates.filter(
    ([vl, otherNode]) => byVl.get(vl)?.length === 1 && byOther.get(otherNode)?.length === 1,
  );
}

function summarize(name: string, dataset: Dataset, oneWay: number | null): RegionSummary {
  return {
    name,
    fetchedAt: dataset.fetchedAt,
    numbered: dataset.junctions.filter((node) => node.number).length,
    edges: dataset.edges.length,
    excluded: dataset.report.skippedEdges + dataset.report.invalidGeometry,
    oneWay,
  };
}

export function combineRegionalNetworks(vlaanderen: Dataset, limburg: Dataset): Dataset {
  const vl = new Map(vlaanderen.junctions.map((node) => [node.id, node]));
  const links: Edge[] = [];
  {
    const nl = new Map(limburg.junctions.map((node) => [node.id, node]));
    for (const [from, to] of findSharedJunctions(vlaanderen, limburg)) {
      links.push({
        id: `connection:${from}:${to}`,
        from,
        to,
        coordinates: [vl.get(from)!.position, nl.get(to)!.position],
      });
    }
  }
  // At an already verified shared junction, attach the separate directional
  // endpoints from the same OSM relation, within 40 metres of that junction.
  const directions = Map.groupBy(
    limburg.edges.filter((edge) => edge.oneWay && /^nl:\d+:\d+$/.test(edge.id)),
    (edge) => edge.id.split(":")[1],
  );
  const known = new Set(links.map((edge) => edge.id));
  for (const link of [...links]) {
    const anchor = vl.get(link.from)!,
      arrival = limburg.junctions.find((node) => node.id === link.to)!;
    for (const edges of directions.values()) {
      if (!edges.some((edge) => edge.from === arrival.id || edge.to === arrival.id)) continue;
      const endpoints = new Set(edges.flatMap((edge) => [edge.from, edge.to]));
      for (const sibling of limburg.junctions) {
        if (!isDirectionalSibling(anchor, arrival, sibling, endpoints)) continue;
        const id = `connection:${anchor.id}:${sibling.id}`;
        if (known.has(id)) continue;
        known.add(id);
        links.push({
          id,
          from: anchor.id,
          to: sibling.id,
          coordinates: [anchor.position, sibling.position],
        });
      }
    }
  }
  return {
    ...vlaanderen,
    regions: [
      summarize(
        "Vlaanderen",
        vlaanderen,
        vlaanderen.report.oneWayEdges ?? vlaanderen.edges.filter((edge) => edge.oneWay).length,
      ),
      summarize(
        "Nederlands Limburg (OpenStreetMap)",
        limburg,
        limburg.report.oneWayEdges ?? limburg.edges.filter((edge) => edge.oneWay).length,
      ),
    ],
    attribution: [vlaanderen.attribution, limburg.attribution].join("; "),
    junctions: [...vlaanderen.junctions, ...limburg.junctions],
    edges: [...vlaanderen.edges, ...links, ...limburg.edges],
    report: {
      skippedEdges: vlaanderen.report.skippedEdges + limburg.report.skippedEdges,
      ambiguousIds: vlaanderen.report.ambiguousIds + limburg.report.ambiguousIds,
      invalidGeometry: vlaanderen.report.invalidGeometry + limburg.report.invalidGeometry,
      oneWayEdges:
        (vlaanderen.report.oneWayEdges ?? vlaanderen.edges.filter((edge) => edge.oneWay).length) +
        (limburg.report.oneWayEdges ?? limburg.edges.filter((edge) => edge.oneWay).length),
    },
  };
}
