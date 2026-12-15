import { distance, type Dataset, type Step } from "./network";

// The Flemish WFS objectid can change on every export. Require one
// unambiguous two-way connection between the verified source nodes.
export function hasTwoWayLink(source: Dataset, from: string, to: string) {
  const links = source.edges.filter(
    (edge) => (edge.from === from && edge.to === to) || (edge.from === to && edge.to === from),
  );
  return links.length === 1 && !links[0].oneWay;
}

const heiwijkerweg = {
  id: "local:252:right-turn",
  from: "5429160",
  to: "5433031",
  fromPosition: [5.5927, 50.9412] as [number, number],
  toPosition: [5.5928, 50.9412] as [number, number],
};

/**
 * Explicit local correction confirmed by the user: 251 → 62 can turn right
 * at 252. The opposite turn must use the official crossing farther north.
 * Never infer such a connection from shared numbers/proximity alone.
 * Keep the downloaded survey unchanged; guards disable a stale correction.
 */
export function applyNetworkCorrections(source: Dataset): Dataset {
  const rule = heiwijkerweg;
  if (source.edges.some((edge) => edge.id === rule.id)) return source;
  const from = source.junctions.find((node) => node.id === rule.from);
  const to = source.junctions.find((node) => node.id === rule.to);
  if (
    !from ||
    !to ||
    from.number !== "252" ||
    to.number !== "252" ||
    distance(from.position, rule.fromPosition) > 5 ||
    distance(to.position, rule.toPosition) > 5
  )
    return source;
  // Stop applying the override if the survey's topology has changed.
  if (
    !hasTwoWayLink(source, "5434665", rule.from) ||
    !hasTwoWayLink(source, rule.to, "5434665") ||
    !hasTwoWayLink(source, rule.from, "5431851") ||
    !hasTwoWayLink(source, rule.to, "5435161")
  )
    return source;
  return {
    ...source,
    edges: [
      ...source.edges,
      {
        id: rule.id,
        from: rule.from,
        to: rule.to,
        oneWay: true,
        coordinates: [from.position, to.position],
      },
    ],
    report: {
      ...source.report,
      oneWayEdges: source.edges.filter((edge) => edge.oneWay).length + 1,
    },
  };
}

/** The northbound crossing is required, not a needless excursion. */
export function isRequiredJunctionCrossing(steps: Step[]): boolean {
  return (
    steps.length === 2 &&
    !steps[0].edge.oneWay &&
    steps[0].from === heiwijkerweg.to &&
    steps[0].to === "5434665" &&
    !steps[1].edge.oneWay &&
    steps[1].from === "5434665" &&
    steps[1].to === heiwijkerweg.from
  );
}
