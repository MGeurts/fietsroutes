import { distance, type Dataset, type Edge, type RegionSummary } from './network';

function findSharedJunctions(vlaanderen: Dataset, other: Dataset, reserved: readonly (readonly [string, string])[] = []): [string, string][] {
  // Compare an approach from the same numbered junction in both surveys.
  // Sample by distance so different vertex spacing does not prevent a match.
  function approaches(data: Dataset) {
    const result = new Map<string, Edge['coordinates'][]>();
    for (const { from, to, coordinates } of data.edges) {
      for (const [id, line] of [[from, coordinates], [to, [...coordinates].reverse()]] as const) {
        let length = 0;
        const samples: Edge['coordinates'] = [];
        for (let i = 1; i < line.length && samples.length < 3; i++) {
          const a = line[i - 1], b = line[i], segment = distance(a, b);
          while (samples.length < 3 && length + segment >= 15 * (samples.length + 1)) {
            const fraction = (15 * (samples.length + 1) - length) / segment;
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
  const vlApproaches = approaches(vlaanderen), otherApproaches = approaches(other);
  const byNumber = Map.groupBy(vlaanderen.junctions, node => node.number);
  const candidates: [string, string][] = [];
  for (const wa of other.junctions) {
    if (!wa.number || reserved.some(([, id]) => id === wa.id)) continue;
    for (const vl of byNumber.get(wa.number) ?? []) {
      if (reserved.some(([id]) => id === vl.id) || distance(vl.position, wa.position) > 15) continue;
      if (otherApproaches.get(wa.id)?.some(a => vlApproaches.get(vl.id)?.some(b => a.every((point, i) => distance(point, b[i]) <= 10)))) {
        candidates.push([vl.id, wa.id]);
      }
    }
  }
  const byVl = Map.groupBy(candidates, pair => pair[0]), byWa = Map.groupBy(candidates, pair => pair[1]);
  return candidates.filter(([vl, wa]) => byVl.get(vl)?.length === 1 && byWa.get(wa)?.length === 1);
}

function summarize(name: string, dataset: Dataset, oneWay: number | null): RegionSummary {
  return {
    name,
    fetchedAt: dataset.fetchedAt,
    numbered: dataset.junctions.filter(node => node.number).length,
    edges: dataset.edges.length,
    excluded: dataset.report.skippedEdges + dataset.report.invalidGeometry,
    oneWay,
  };
}

export function combineRegionalNetworks(vlaanderen: Dataset, limburg: Dataset): Dataset {
  const vl = new Map(vlaanderen.junctions.map(node => [node.id, node]));
  const links: Edge[] = [];
  {
    const nl = new Map(limburg.junctions.map(node => [node.id, node]));
    for (const [from, to] of findSharedJunctions(vlaanderen, limburg)) {
      links.push({ id: `connection:${from}:${to}`, from, to, coordinates: [vl.get(from)!.position, nl.get(to)!.position] });
    }
  }
  // At an already verified shared junction, attach the separate directional
  // endpoints from the same OSM relation, within 40 metres of that junction.
  const directions = Map.groupBy(limburg.edges.filter(edge => edge.oneWay && /^nl:\d+:\d+$/.test(edge.id)), edge => edge.id.split(':')[1]);
  const known = new Set(links.map(edge => edge.id));
  for (const link of [...links]) {
    const anchor = vl.get(link.from)!, arrival = limburg.junctions.find(node => node.id === link.to)!;
    for (const edges of directions.values()) {
      if (!edges.some(edge => edge.from === arrival.id || edge.to === arrival.id)) continue;
      const endpoints = new Set(edges.flatMap(edge => [edge.from, edge.to]));
      for (const sibling of limburg.junctions) {
        if (sibling.id === arrival.id || !endpoints.has(sibling.id) || !arrival.number || sibling.number !== arrival.number ||
          distance(arrival.position, sibling.position) > 40 || distance(anchor.position, sibling.position) > 40) continue;
        const id = `connection:${anchor.id}:${sibling.id}`;
        if (known.has(id)) continue;
        known.add(id);
        links.push({ id, from: anchor.id, to: sibling.id, coordinates: [anchor.position, sibling.position] });
      }
    }
  }
  return {
    ...vlaanderen,
    regions: [
      summarize('Vlaanderen', vlaanderen, vlaanderen.report.oneWayEdges ?? 0),
      ...(limburg ? [summarize('Nederlands Limburg (OpenStreetMap)', limburg, limburg.report.oneWayEdges ?? 0)] : []),
    ],
    attribution: [vlaanderen, limburg].flatMap(region => region ? [region.attribution] : []).join('; '),
    junctions: [...vlaanderen.junctions, ...(limburg?.junctions ?? [])],
    edges: [...vlaanderen.edges, ...links, ...(limburg?.edges ?? [])],
    report: {
      skippedEdges: vlaanderen.report.skippedEdges + limburg.report.skippedEdges,
      ambiguousIds: vlaanderen.report.ambiguousIds + limburg.report.ambiguousIds,
      invalidGeometry: vlaanderen.report.invalidGeometry + limburg.report.invalidGeometry,
      oneWayEdges: (vlaanderen.report.oneWayEdges ?? 0) + (limburg.report.oneWayEdges ?? 0),
    },
  };
}
