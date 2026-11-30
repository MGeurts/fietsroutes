import type { PlannedRoute } from "./network";

/** Rotate visits, not just chosen stops: retain direction, pauses and repeated visits. */
export function roundTripStopsFrom(route: PlannedRoute, index: number): string[] {
  const visits = route.junctions;
  if (visits.length < 3 || visits[0] !== visits.at(-1))
    throw Error("Kies hiervoor een gesloten rondrit.");
  if (!Number.isInteger(index) || index < 0 || index >= visits.length - 1)
    throw Error("Kies een knooppunt op de rondrit.");
  if (index === 0) return [...route.stops];
  const ring = visits.slice(0, -1);
  const rotated = [...ring.slice(index), ...ring.slice(0, index), ring[index]];
  if (rotated.length > 200) throw Error("Een route kan maximaal 200 gekozen knooppunten bevatten.");
  return rotated;
}
