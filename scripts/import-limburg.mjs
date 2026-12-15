import { readFile, writeFile, mkdir } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { replaceFile } from "./atomic-file.mjs";
import { requestOverpass } from "./overpass-request.mjs";

const input = process.argv[2];
if (process.argv.length > 3 || (input?.startsWith("--") && input !== "--cached"))
  throw Error("Gebruik: npm run data:netwerk-nl-limburg:refresh -- [bestand.json | --cached]");
await mkdir(".cache", { recursive: true });
const cache = ".cache/limburg-node.json";
const source = input
  ? JSON.parse(await readFile(input === "--cached" ? cache : input, "utf8"))
  : await requestOverpass(
      `[out:json][timeout:120];
area["ISO3166-2"="NL-LI"]->.limburg;
rel(area.limburg)["route"="bicycle"]["network:type"="node_network"];
out body;
>;
out body;`,
      {
        timeoutMs: 150000,
        fullResponse: true,
        fallbackEndpoint: "https://overpass.private.coffee/api/interpreter",
      },
    ).catch((error) => {
      console.error(error.message);
      process.exit(1);
    });
if (source.remark || !Array.isArray(source.elements)) throw Error("Onvolledige Overpass-export");
const elements = new Map(
  source.elements.map((element) => [element.type + ":" + element.id, element]),
);
const junctions = new Map(),
  edges = [];
const report = { skippedEdges: 0, ambiguousIds: 0, invalidGeometry: 0, oneWayEdges: 0 };
const get = (id) => elements.get("node:" + id);
const number = (id) => get(id)?.tags?.rcn_ref?.trim();

function allowedDirections(member, way) {
  const tags = way.tags ?? {};
  const opposite = Object.entries(tags).some(
    ([key, value]) => key.startsWith("cycleway") && value.startsWith("opposite"),
  );
  const oneWay =
    tags["oneway:bicycle"] ??
    (opposite ? "no" : (tags.oneway ?? (tags.junction === "roundabout" ? "yes" : "no")));
  if (
    !["yes", "true", "1", "-1", "no", "false", "0"].includes(oneWay) ||
    ["no", "private"].includes(tags.bicycle) ||
    (!tags.bicycle && ["no", "private"].includes(tags.access)) ||
    tags["oneway:bicycle:conditional"]
  )
    return [];
  return ["forward", "backward"].filter(
    (direction) =>
      (!member.role || member.role === direction) &&
      (direction === "forward" ? oneWay !== "-1" : !["yes", "true", "1"].includes(oneWay)),
  );
}

function addEdge(id, path, oneWay) {
  const coordinates = path.map((node) => [get(node)?.lon, get(node)?.lat]);
  if (coordinates.some((point) => !point.every(Number.isFinite))) return false;
  const [from, to] = [path[0], path.at(-1)].map((node) => {
    const key = "nl:" + node;
    junctions.set(key, {
      id: key,
      number: number(node),
      position: [get(node).lon, get(node).lat],
      network: "Nederlands Limburg",
      owner: "OpenStreetMap",
    });
    return key;
  });
  edges.push({ id, from, to, coordinates, ...(oneWay ? { oneWay: true } : {}) });
  if (oneWay) report.oneWayEdges++;
  return true;
}

function resolveDirectionalPaths(relation, segments) {
  const refs = relation.tags.ref?.match(/^(\d+)\s*-\s*(\d+)$/)?.slice(1);
  if (!refs || refs[0] === refs[1]) return false;
  const nodeIds = new Set(segments.flatMap(({ way }) => way.nodes));
  const ends = refs.map((ref) => [...nodeIds].filter((id) => number(id) === ref));
  if (ends.some((ids) => !ids.length || ids.length > 8)) return false;
  const graph = new Map();
  function arc(from, to) {
    if (!graph.has(from)) graph.set(from, new Set());
    graph.get(from).add(to);
  }
  for (const { member, way } of segments) {
    const allowed = allowedDirections(member, way);
    for (let i = 1; i < way.nodes.length; i++) {
      if (allowed.includes("forward")) arc(way.nodes[i - 1], way.nodes[i]);
      if (allowed.includes("backward")) arc(way.nodes[i], way.nodes[i - 1]);
    }
  }
  function uniquePath(from, destinations) {
    const path = [from],
      visited = new Set(path),
      found = [];
    let budget = 20000;
    function visit(node) {
      if (--budget <= 0 || found.length >= 2) return;
      if (destinations.has(node)) {
        found.push([...path]);
        return;
      }
      if (node !== from && number(node)) return;
      for (const next of graph.get(node) ?? []) {
        if (!visited.has(next) && budget > 0 && found.length < 2) {
          visited.add(next);
          path.push(next);
          visit(next);
          path.pop();
          visited.delete(next);
        }
      }
    }
    visit(from);
    return budget > 0 && found.length === 1 ? found[0] : null;
  }
  let added = false;
  for (const [starts, targets] of [ends, [...ends].reverse()]) {
    const destinations = new Set(targets);
    for (const start of starts) {
      const path = uniquePath(start, destinations);
      if (path) added = addEdge("nl:" + relation.id + ":" + start, path, true) || added;
    }
  }
  return added;
}
for (const relation of elements.values()) {
  if (
    relation.type !== "relation" ||
    relation.tags?.route !== "bicycle" ||
    relation.tags["network:type"] !== "node_network"
  )
    continue;
  if (["proposed", "alternate", "disused"].includes(relation.tags.state)) {
    report.skippedEdges++;
    continue;
  }
  const ways = relation.members.filter((member) => member.type === "way");
  const segments = ways.map((member) => ({ member, way: elements.get("way:" + member.ref) }));
  if (
    !segments.length ||
    segments.some(
      ({ member, way }) =>
        !way?.nodes || way.nodes.length < 2 || !["", "forward", "backward"].includes(member.role),
    )
  ) {
    report.skippedEdges++;
    continue;
  }
  const byEnd = new Map();
  for (const segment of segments) {
    for (const id of [segment.way.nodes[0], segment.way.nodes.at(-1)]) {
      const options = byEnd.get(id) ?? [];
      options.push(segment);
      byEnd.set(id, options);
    }
  }
  const ends = [...byEnd].filter(([, options]) => options.length === 1).map(([id]) => id);
  if (
    ends.length !== 2 ||
    ends.some((id) => !/^\d+$/.test(number(id) ?? "")) ||
    [...byEnd.values()].some((options) => options.length > 2)
  ) {
    if (!resolveDirectionalPaths(relation, segments)) report.invalidGeometry++;
    continue;
  }
  const path = [ends[0]],
    used = new Set();
  let forward = true,
    backward = true;
  while (used.size < segments.length) {
    const segment = byEnd.get(path.at(-1))?.find((option) => !used.has(option));
    if (!segment) break;
    used.add(segment);
    const { member, way } = segment;
    const aligned = way.nodes[0] === path.at(-1);
    path.push(...(aligned ? way.nodes : [...way.nodes].reverse()).slice(1));
    const allowed = allowedDirections(member, way);
    forward &&= allowed.includes(aligned ? "forward" : "backward");
    backward &&= allowed.includes(aligned ? "backward" : "forward");
  }
  if (used.size !== segments.length || path.at(-1) !== ends[1]) {
    report.invalidGeometry++;
    continue;
  }
  if (!forward && !backward) {
    report.skippedEdges++;
    continue;
  }
  if (!addEdge("nl:" + relation.id, forward ? path : path.reverse(), !forward || !backward))
    report.invalidGeometry++;
}
if (edges.length < 100)
  throw Error("Te weinig gevalideerde Limburgse verbindingen; bestaande snapshot behouden");
const path = "public/data/netwerk-nl-limburg.json";
let previous;
try {
  previous = JSON.parse(await readFile(path, "utf8"));
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}
const timestamp = source.osm3s?.timestamp_osm_base;
if (typeof timestamp !== "string" || !Number.isFinite(Date.parse(timestamp)))
  throw Error("Ongeldige of ontbrekende OSM-brondatum. Bestaande snapshot behouden.");
if (Date.parse(timestamp) < Date.parse(previous?.fetchedAt))
  throw Error(
    `Overpass-export van ${timestamp} is ouder dan de bestaande snapshot van ${previous.fetchedAt}. Bestaande snapshot behouden.`,
  );
for (const [label, count, oldCount] of [
  ["trajecten", edges.length, previous?.edges?.length],
  ["knooppunten", junctions.size, previous?.junctions?.length],
]) {
  if (typeof oldCount === "number" && count < oldCount * 0.7) {
    throw Error(
      `Meer dan 30% minder Limburgse ${label} (${count} tegenover ${oldCount}); bestaande snapshot behouden. Controleer de bronexport.`,
    );
  }
}
if (!input) {
  const temporary = cache + "." + randomUUID() + ".tmp";
  await writeFile(temporary, JSON.stringify(source));
  await replaceFile(temporary, cache);
}
const temp = path + "." + randomUUID() + ".tmp";
await writeFile(
  temp,
  JSON.stringify({
    version: 1,
    fetchedAt: timestamp,
    attribution: "© OpenStreetMap-bijdragers (ODbL 1.0)",
    source: "https://www.openstreetmap.org/copyright",
    license: "ODbL-1.0",
    junctions: [...junctions.values()],
    edges,
    report,
  }),
);
await replaceFile(temp, path);
console.log({ junctions: junctions.size, edges: edges.length, report });
