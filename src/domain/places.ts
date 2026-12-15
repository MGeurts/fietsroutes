import { distance, type Junction, type Network, type Position } from "./network";
import type { TourismPlace } from "./tourism";
import towns from "./searchTowns.json";

export interface PlaceResult {
  key: string;
  label: string;
  sub: string;
  position: Position;
  place?: TourismPlace;
}
const tourismText = new WeakMap<TourismPlace, { name: string; text: string }>();
const nearbyTown = new WeakMap<Junction, string>();
const kmFormat = new Intl.NumberFormat("nl-BE", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export function searchTourism(
  places: TourismPlace[],
  query: string,
  origin: Position,
): PlaceResult[] {
  const q = normalizeSearch(query);
  if (q.length < 2) return [];
  const terms = q.split(" ");
  const matches = [];
  for (const place of places) {
    let entry = tourismText.get(place);
    if (!entry) {
      entry = {
        name: normalizeSearch(place.name),
        text: normalizeSearch([place.name, place.kind, place.address ?? ""].join(" ")),
      };
      tourismText.set(place, entry);
    }
    const { name, text } = entry;
    if (terms.every((term) => text.includes(term))) {
      matches.push({
        place,
        rank: name === q ? 0 : name.startsWith(q) ? 1 : 2,
        meters: distance(origin, place.position),
      });
    }
  }
  return matches
    .sort((a, b) => a.rank - b.rank || a.meters - b.meters || a.place.id.localeCompare(b.place.id))
    .slice(0, 12)
    .map(({ place }) => ({
      key: `tourism:${place.id}`,
      label: place.name,
      sub: [place.kind, place.address].filter(Boolean).join(" · "),
      position: place.position,
      place,
    }));
}
export const normalizeSearch = (query: string) =>
  query
    .trim()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase("nl-BE")
    .replace(/\s+/g, " ");
export function placesUrl(query: string): string {
  // Default names preserve Dutch OSM names; the public server does not support lang=nl.
  return `https://photon.komoot.io/api/?${new URLSearchParams({ q: query.trim(), limit: "8", bbox: "2.5,50.65,5.95,51.55", osm_tag: "place" })}`;
}
export function parsePlaces(data: unknown, query: string): PlaceResult[] {
  const collection = data as { type?: string; features?: unknown[] } | null;
  if (collection?.type !== "FeatureCollection" || !Array.isArray(collection.features))
    throw Error("De plaatszoeker gaf een ongeldig antwoord.");
  const results: PlaceResult[] = [],
    seen = new Set<string>();
  for (const value of collection.features) {
    if (!value || typeof value !== "object") continue;
    const feature = value as {
      properties?: Record<string, unknown>;
      geometry?: { type?: string; coordinates?: unknown };
    };
    const p = feature.properties,
      c = feature.geometry?.coordinates;
    if (
      !p ||
      typeof p.name !== "string" ||
      String(p.countrycode).toLowerCase() !== "be" ||
      feature.geometry?.type !== "Point" ||
      !Array.isArray(c) ||
      c.length < 2 ||
      typeof c[0] !== "number" ||
      typeof c[1] !== "number" ||
      !Number.isFinite(c[0]) ||
      !Number.isFinite(c[1]) ||
      c[0] < 2.5 ||
      c[0] > 5.95 ||
      c[1] < 50.65 ||
      c[1] > 51.55
    )
      continue;
    const position: Position = [c[0], c[1]];
    const identity = `${normalizeSearch(p.name)}:${position.map((n) => n.toFixed(3)).join(",")}`;
    if (seen.has(identity)) continue;
    seen.add(identity);
    const kind =
      p.extra &&
      typeof p.extra === "object" &&
      "admin_level" in p.extra &&
      p.extra.admin_level === "8"
        ? "Gemeente"
        : ((
            {
              city: "Stad",
              town: "Plaats",
              village: "Dorp",
              hamlet: "Gehucht",
              suburb: "Deelgemeente",
              neighbourhood: "Wijk",
            } as Record<string, string>
          )[String(p.osm_value)] ?? "Plaats");
    const area = [
      ...new Set(
        [p.county, p.state].filter(
          (s): s is string =>
            typeof s === "string" && normalizeSearch(s) !== normalizeSearch(String(p.name)),
        ),
      ),
    ];
    results.push({
      key: `place:${String(p.osm_type)}:${String(p.osm_id)}:${identity}`,
      label: p.name,
      sub: [kind, ...area].join(" · "),
      position,
    });
  }
  const normalized = normalizeSearch(query);
  return results.sort(
    (a, b) =>
      Number(normalizeSearch(b.label) === normalized) -
      Number(normalizeSearch(a.label) === normalized),
  );
}
export async function searchPlaces(query: string, signal: AbortSignal): Promise<PlaceResult[]> {
  const response = await fetch(placesUrl(query), {
    signal,
    credentials: "omit",
    referrerPolicy: "no-referrer",
  });
  if (!response.ok) throw Error("Plaatsen zoeken is tijdelijk niet beschikbaar. Probeer opnieuw.");
  return parsePlaces(await response.json(), query);
}

export function searchJunctions(
  network: Network,
  query: string,
  origin: Position,
  reference = "kaartmidden",
): PlaceResult[] {
  const q = normalizeSearch(query);
  if (!q) return [];
  const names = new Map<string, string>();
  const candidates = [...network.nodes.values()]
    .filter((n) => {
      if (!n.number || !network.adjacency.has(n.id)) return false;
      if (n.number === q) return true;
      const name = n.network ?? "";
      if (!names.has(name)) names.set(name, normalizeSearch(name));
      return names.get(name)!.includes(q);
    })
    .sort(
      (a, b) =>
        Number(b.number === q) - Number(a.number === q) ||
        distance(origin, a.position) - distance(origin, b.position) ||
        a.id.localeCompare(b.id),
    );
  if (!candidates.length) return [];
  const parent = new Map(candidates.map((n) => [n.id, n.id]));
  const root = (id: string): string => {
    const next = parent.get(id)!;
    if (next !== id) parent.set(id, root(next));
    return parent.get(id)!;
  };
  const merge = (a: string, b: string) => {
    if (parent.has(a) && parent.has(b)) parent.set(root(b), root(a));
  };
  // Only verified source connectors or endpoints of the same directional
  // relation establish identity here; proximity alone never merges results.
  const relations = new Map<string, Set<string>>();
  for (const edge of network.data.edges) {
    if (edge.id.startsWith("connection:")) merge(edge.from, edge.to);
    if (edge.oneWay && /^nl:\d+:\d+$/.test(edge.id)) {
      const key = edge.id.split(":")[1];
      const ids = relations.get(key) ?? new Set<string>();
      if (parent.has(edge.from)) ids.add(edge.from);
      if (parent.has(edge.to)) ids.add(edge.to);
      relations.set(key, ids);
    }
  }
  for (const ids of relations.values()) {
    const nodes = [...ids].map((id) => network.nodes.get(id)!);
    for (const a of nodes)
      for (const b of nodes)
        if (a.number === b.number && distance(a.position, b.position) <= 40) merge(a.id, b.id);
  }
  const seen = new Set<string>();
  return candidates
    .filter((n) => {
      const key = root(n.id);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .map((n) => {
      const country = n.id.startsWith("nl:") ? "NL" : "BE";
      let town = nearbyTown.get(n);
      if (town === undefined) {
        let best = Infinity;
        town = "";
        for (const t of towns) {
          if (t.country !== country) continue;
          const meters = distance(n.position, t.position as Position);
          if (meters < best) {
            best = meters;
            town = t.name;
          }
        }
        nearbyTown.set(n, town);
      }
      const km = kmFormat.format(distance(origin, n.position) / 1000);
      return {
        key: n.id,
        label: "Knooppunt " + n.number + (town ? ` · bij ${town}` : ""),
        sub: `${country === "NL" ? "Nederland" : "België"} · ${km} km hemelsbreed vanaf ${reference}`,
        position: n.position,
      };
    });
}
