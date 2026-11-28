import { createJunctionIdentity, junctionIdentityPolicy } from "./junctionIdentity";
import { NoRouteError } from "./routingErrors";
import {
  distance,
  shortestPath,
  type Network,
  type PlannedRoute,
  type Position,
  type Step,
} from "./network";
import { hasRetracedSections } from "./routeOverlap";
import { isRequiredJunctionCrossing } from "./networkCorrections";
export const directions = [
  { key: "north", label: "Noord", angle: Math.PI / 2 },
  { key: "east", label: "Oost", angle: 0 },
  { key: "south", label: "Zuid", angle: -Math.PI / 2 },
  { key: "west", label: "West", angle: Math.PI },
] as const;
export type DirectionKey = (typeof directions)[number]["key"];
export interface RoundTripOption {
  direction: DirectionKey;
  route: PlannedRoute | null;
}
export const distanceTolerance = 0.2;

/** Convenience search uses the same validation as the directional chooser. */
export function roundTrip(network: Network, start: string, targetKm: number): PlannedRoute {
  const candidates = directions.flatMap((direction) => {
    const route = directionalRoundTrip(network, start, targetKm, direction.key);
    return route ? [route] : [];
  });
  candidates.sort(
    (a, b) => Math.abs(a.meters - targetKm * 1000) - Math.abs(b.meters - targetKm * 1000),
  );
  if (!candidates.length)
    throw Error("Geen geschikte rondrit gevonden. Probeer een andere afstand of startplaats.");
  return candidates[0];
}
// Treat a loop ridden in the opposite direction as the same proposal.
export function roundTripSignature(route: PlannedRoute): string {
  return [...new Set(route.steps.map((step) => step.edge.id))].sort().join(",");
}

export function hasExtraLoops(
  network: Network,
  route: PlannedRoute,
  identity = createJunctionIdentity(network.data),
): boolean {
  const sameJunction = identity.same;
  // Collapsing source aliases must not hide an excursion inside one junction.
  // Reject the proposal rather than inventing a shortcut between road sides.
  const cumulative = [0];
  for (const step of route.steps) cumulative.push(cumulative.at(-1)! + step.meters);
  for (let end = 1; end < route.junctions.length; end++) {
    for (let begin = end - 1; begin >= 0; begin--) {
      if (!sameJunction(route.junctions[begin], route.junctions[end])) break;
      const a = network.nodes.get(route.junctions[begin])!,
        b = network.nodes.get(route.junctions[end])!;
      const separation = distance(a.position, b.position);
      const travelled = cumulative[end] - cumulative[begin];
      if (
        separation <= junctionIdentityPolicy.nearbyMeters &&
        travelled >= 80 &&
        travelled > separation * 3 &&
        !isRequiredJunctionCrossing(route.steps.slice(begin, end))
      )
        return true;
    }
  }
  const visits: string[] = [];
  for (const id of route.junctions) {
    if (!visits.length || !sameJunction(visits.at(-1)!, id)) visits.push(id);
  }
  for (let i = 1; i < visits.length; i++) {
    for (let j = 0; j < i; j++) {
      if (!sameJunction(visits[j], visits[i])) continue;
      if (i === visits.length - 1 && j === 0) continue;
      return true;
    }
  }
  return (
    new Set(route.steps.map((step) => step.edge.id)).size !== route.steps.length ||
    hasRetracedSections(route)
  );
}

export function routeDirection(
  network: Network,
  start: string,
  route: PlannedRoute,
): DirectionKey | null {
  const origin = network.nodes.get(start)!.position,
    scale = Math.cos((origin[1] * Math.PI) / 180);
  let x = 0,
    y = 0;
  for (const step of route.steps)
    for (let i = 1; i < step.coordinates.length; i++) {
      const a = step.coordinates[i - 1],
        b = step.coordinates[i],
        weight = distance(a, b);
      x += ((a[0] + b[0]) / 2 - origin[0]) * scale * weight;
      y += ((a[1] + b[1]) / 2 - origin[1]) * weight;
    }
  if (Math.hypot(x, y) < 1e-10) return null;
  return Math.abs(x) > Math.abs(y) ? (x > 0 ? "east" : "west") : y > 0 ? "north" : "south";
}

export function directionalRoundTrip(
  network: Network,
  start: string,
  targetKm: number,
  direction: DirectionKey,
  excludedSignatures: string[] = [],
): PlannedRoute | null {
  const excluded = new Set(excludedSignatures);
  const identity = createJunctionIdentity(network.data);
  const origin = network.nodes.get(start);
  if (!origin || !Number.isFinite(targetKm) || targetKm < 15 || targetKm > 80)
    throw Error("Kies een geldig startpunt en een afstand van 15 tot 80 km.");
  const heading = directions.find((d) => d.key === direction)!.angle,
    target = targetKm * 1000;
  const candidates = [...network.nodes.values()].filter(
    (n) =>
      n.number &&
      network.adjacency.has(n.id) &&
      distance(origin.position, n.position) > target * 0.08 &&
      distance(origin.position, n.position) < target * 0.45,
  );
  const paths = new Map<string, Step[]>();
  const path = (a: string, b: string, avoided?: Set<string>) => {
    const key = a + ":" + b + ":" + [...(avoided ?? [])].sort().join(",");
    if (!paths.has(key)) {
      const steps = shortestPath(network, a, b, avoided);
      paths.set(key, steps);
      // Return paths may differ: never reverse a cached path in a directed graph.
    }
    return paths.get(key)!;
  };
  const near = (angle: number, radius: number) => {
    const aim: Position = [
      origin.position[0] +
        (Math.cos(angle) * radius) / (111000 * Math.cos((origin.position[1] * Math.PI) / 180)),
      origin.position[1] + (Math.sin(angle) * radius) / 111000,
    ];
    return candidates.reduce<typeof origin | undefined>(
      (best, n) => (!best || distance(n.position, aim) < distance(best.position, aim) ? n : best),
      undefined,
    );
  };
  let best: PlannedRoute | null = null,
    score = Infinity;
  for (const offset of [0, -0.3, 0.3, -0.6, 0.6])
    for (const radius of [0.23, 0.18, 0.28, 0.33, 0.13, 0.38])
      for (const spread of [0.45, 0.7, 0.25, 0.95]) {
        const a = near(heading + offset - spread, target * radius),
          b = near(heading + offset + spread, target * radius);
        if (!a || !b || a.id === b.id) continue;
        try {
          const stops = [start, a.id, b.id, start];
          const first = path(start, a.id);
          const avoided = new Set([start, ...first.map((step) => step.to)]);
          avoided.delete(a.id);
          const second = path(a.id, b.id, avoided);
          avoided.add(a.id);
          for (const step of second) avoided.add(step.to);
          avoided.delete(start);
          avoided.delete(b.id);
          const steps = [...first, ...second, ...path(b.id, start, avoided)];
          const route: PlannedRoute = {
            stops,
            steps,
            junctions: [start, ...steps.map((s) => s.to)],
            meters: steps.reduce((sum, s) => sum + s.meters, 0),
          };
          if (
            !route.meters ||
            Math.abs(route.meters - target) > target * distanceTolerance ||
            routeDirection(network, start, route) !== direction
          )
            continue;
          if (excluded.has(roundTripSignature(route))) continue;
          if (hasExtraLoops(network, route, identity)) continue;
          const nextScore = Math.abs(route.meters - target);
          if (route.junctions.length > 200) continue;
          if (nextScore < score) {
            score = nextScore;
            best = { ...route, stops: [...route.junctions] };
          }
        } catch (error) {
          if (!(error instanceof NoRouteError)) throw error;
        }
      }
  return best;
}
