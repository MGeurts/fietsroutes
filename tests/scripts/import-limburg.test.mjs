import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const importer = fileURLToPath(new URL("../../scripts/import-limburg.mjs", import.meta.url));
const elements = Array.from({ length: 102 }, (_, i) => ({
  type: "node",
  id: i + 1,
  lon: 5 + i / 10000,
  lat: 51,
  tags: { rcn_ref: String(i + 1) },
}));
for (let i = 1; i <= 101; i++) {
  elements.push({ type: "way", id: i, nodes: [i, i + 1] });
  elements.push({
    type: "relation",
    id: i,
    tags: { route: "bicycle", "network:type": "node_network" },
    members: [{ type: "way", ref: i, role: "" }],
  });
}

for (const scenario of [
  {
    name: "weigert een oudere export ondanks voldoende trajecten",
    edges: 101,
    nodes: 102,
    stale: true,
    rejected: true,
  },
  { name: "weigert verlies van trajecten", edges: 200, nodes: 102, rejected: true },
  { name: "weigert verlies van knooppunten", edges: 101, nodes: 200, rejected: true },
  { name: "accepteert een beperkte daling", edges: 120, nodes: 120 },
  { name: "ondersteunt een eerste import zonder snapshot" },
])
  test(scenario.name, async () => {
    const cwd = await mkdtemp(join(tmpdir(), "limburg-import-"));
    try {
      await mkdir(join(cwd, "public/data"), { recursive: true });
      const target = join(cwd, "public/data/netwerk-nl-limburg.json");
      const original = JSON.stringify({
        fetchedAt: "2026-11-30T12:00:00Z",
        edges: Array(scenario.edges).fill({}),
        junctions: Array(scenario.nodes).fill({}),
      });
      if (scenario.edges) await writeFile(target, original);
      await writeFile(
        join(cwd, "source.json"),
        JSON.stringify({
          elements,
          osm3s: {
            timestamp_osm_base: scenario.stale ? "2026-07-28T02:16:18Z" : "2026-12-15T12:00:00Z",
          },
        }),
      );
      const result = spawnSync(process.execPath, [importer, "source.json"], {
        cwd,
        encoding: "utf8",
        timeout: 30000,
      });
      assert.ifError(result.error);
      if (scenario.rejected) {
        assert.notEqual(result.status, 0);
        assert.match(
          result.stderr,
          scenario.stale ? /ouder dan de bestaande snapshot/ : /Meer dan 30% minder Limburgse/,
        );
        assert.equal(await readFile(target, "utf8"), original);
        assert.deepEqual(await readdir(join(cwd, "public/data")), ["netwerk-nl-limburg.json"]);
      } else {
        assert.equal(result.status, 0, result.stderr);
        const data = JSON.parse(await readFile(target, "utf8"));
        assert.equal(data.edges.length, 101);
        assert.equal(data.junctions.length, 102);
      }
    } finally {
      await rm(cwd, { recursive: true, force: true });
    }
  });
