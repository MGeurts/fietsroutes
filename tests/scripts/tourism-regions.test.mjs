import { test } from "node:test";
import assert from "node:assert/strict";
import { tourismRegion } from "../../scripts/tourism-regions.mjs";

test("behoudt Vlaamse standaard en scheidt Limburgse bron, snapshot, cache en lock", () => {
  const vl = tourismRegion(),
    nl = tourismRegion("nl-limburg");
  assert.equal(vl.target, "toerisme-be-vlaanderen.json");
  assert.equal(nl.target, "toerisme-nl-limburg.json");
  assert.equal(nl.network, "netwerk-nl-limburg.json");
  assert.notEqual(vl.cache, nl.cache);
  assert.throws(() => tourismRegion("../../other"));
  assert.throws(() => tourismRegion("toString"));
});
