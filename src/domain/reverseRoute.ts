import { distance, shortestPath, type Network, type PlannedRoute } from './network';

// A numbered junction may have separate nearby nodes for its two directions.
// Keep every visited junction as an anchor, but choose its usable directional node.
export function reversedRouteStops(route: PlannedRoute, network: Network): string[] {
  const groups: string[][] = [];
  const aliases = new Map<string, string[]>();
  const sameNumberLinks = new Map<string, string[]>();
  for (const edge of network.data.edges) {
    const a = network.nodes.get(edge.from)!, b = network.nodes.get(edge.to)!;
    if (!a.number || a.number !== b.number || distance(a.position, b.position) > 350) continue;
    sameNumberLinks.set(a.id, [...(sameNumberLinks.get(a.id) ?? []), b.id]);
    sameNumberLinks.set(b.id, [...(sameNumberLinks.get(b.id) ?? []), a.id]);
  }
  function equivalents(id: string): string[] {
    if (aliases.has(id)) return aliases.get(id)!;
    const node = network.nodes.get(id)!;
    if (!node.number) return [id];
    const numbered = [...network.nodes.values()].filter(other => other.number === node.number);
    const found = new Set([id]), pending = [id];
    while (pending.length) {
      const current = pending.pop()!, position = network.nodes.get(current)!.position;
      const nearby = numbered.filter(other => distance(position, other.position) <= 40).map(other => other.id);
      for (const other of [...nearby, ...(sameNumberLinks.get(current) ?? [])]) {
        if (!found.has(other)) { found.add(other); pending.push(other); }
      }
    }
    const result = [...found];
    for (const other of result) aliases.set(other, result);
    return result;
  }
  for (const id of [...route.junctions].reverse()) {
    const candidates = equivalents(id);
    const previous = groups.at(-1);
    // The data-source connector can visit the same physical junction twice.
    if (previous?.includes(id) && candidates.some(candidate => previous.includes(candidate))) continue;
    groups.push([id, ...candidates.filter(candidate => candidate !== id)]);
  }
  if (groups.length > 200) throw Error('Een route kan maximaal 200 gekozen knooppunten bevatten.');
  const costs = new Map<string, number>();
  function cost(from: string, to: string) {
    const key = from + '>' + to;
    if (!costs.has(key)) {
      try { costs.set(key, shortestPath(network, from, to).reduce((sum, step) => sum + step.meters, 0)); }
      catch { costs.set(key, Infinity); }
    }
    return costs.get(key)!;
  }
  const closed = route.junctions.length > 1 && route.junctions[0] === route.junctions.at(-1);
  let best: { meters: number; ids: string[] } | undefined;
  for (const start of groups[0] ?? []) {
    let states = new Map([[start, { meters: 0, ids: [start] }]]);
    for (let i = 1; i < groups.length; i++) {
      const next = new Map<string, { meters: number; ids: string[] }>();
      for (const to of groups[i]) {
        if (closed && i === groups.length - 1 && to !== start) continue;
        for (const [from, state] of states) {
          const meters = state.meters + cost(from, to);
          if (Number.isFinite(meters) && meters < (next.get(to)?.meters ?? Infinity)) next.set(to, { meters, ids: [...state.ids, to] });
        }
      }
      states = next;
    }
    for (const state of states.values()) if (!best || state.meters < best.meters) best = state;
  }
  if (!best) throw Error('Geen omgekeerde route gevonden in de toegestane rijrichting.');
  return best.ids;
}
