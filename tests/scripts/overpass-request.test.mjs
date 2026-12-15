import { test } from "node:test";
import assert from "node:assert/strict";
import { requestOverpass, retryDelay } from "../../scripts/overpass-request.mjs";

test("behoudt de OSM-brondatum bij een volledige netwerkexport", async () => {
  const source = {
    osm3s: { timestamp_osm_base: "2026-11-27T12:00:00Z" },
    elements: [{ type: "node", id: 1 }],
  };
  const result = await requestOverpass("query", {
    fullResponse: true,
    timeoutMs: 150000,
    fetcher: async () => Response.json(source),
  });
  assert.deepEqual(result, source);
});
test("herhaalt tijdelijke fouten en geeft pas een volledig antwoord terug", async () => {
  let calls = 0;
  const delays = [];
  const result = await requestOverpass("query", {
    fetcher: async () =>
      ++calls === 1 ? { ok: false, status: 502 } : Response.json({ elements: [{ id: 1 }] }),
    wait: async (ms) => delays.push(ms),
    report: () => {},
  });
  assert.equal(calls, 2);
  assert.deepEqual(delays, [10000]);
  assert.deepEqual(result, [{ id: 1 }]);
});
test("wisselt bij gatewayfouten van server en respecteert Retry-After op dezelfde server bij 429", async () => {
  const servers = [];
  const waits = [];
  const source = { elements: [{ id: 1 }], osm3s: { timestamp_osm_base: "2026-12-15T16:00:00Z" } };
  const result = await requestOverpass("limburg", {
    endpoint: "https://primary.test",
    fallbackEndpoint: "https://backup.test",
    fullResponse: true,
    fetcher: async (url, options) => {
      servers.push(url);
      assert.equal(options.body.get("data"), "limburg");
      if (servers.length === 1) return { ok: false, status: 502 };
      if (servers.length === 2)
        return { ok: false, status: 429, headers: new Headers({ "retry-after": "61" }) };
      return Response.json(source);
    },
    wait: async (ms) => waits.push(ms),
    report: () => {},
  });
  assert.deepEqual(servers, ["https://primary.test", "https://backup.test", "https://backup.test"]);
  assert.deepEqual(waits, [10000, 60000, 1000]);
  assert.deepEqual(result, source);
});
test("stopt na drie pogingen en weigert gedeeltelijke antwoorden", async () => {
  let calls = 0;
  await assert.rejects(
    requestOverpass("query", {
      fetcher: async () => {
        calls++;
        return Response.json({ remark: "incomplete response", elements: [] });
      },
      wait: async () => {},
      report: () => {},
    }),
    /bestaande snapshot behouden/,
  );
  assert.equal(calls, 3);
});
test("herhaalt een ongeldige aanvraag niet", async () => {
  let calls = 0;
  await assert.rejects(
    requestOverpass("query", {
      fetcher: async () => {
        calls++;
        return { ok: false, status: 400 };
      },
      report: () => {},
    }),
    /HTTP 400/,
  );
  assert.equal(calls, 1);
});
test("respecteert Retry-After langer dan een minuut, opgesplitst in begrensde wachttijden", async () => {
  const waits = [];
  let calls = 0;
  await requestOverpass("query", {
    fetcher: async () =>
      ++calls === 1
        ? { ok: false, status: 429, headers: new Headers({ "retry-after": "125" }) }
        : Response.json({ elements: [] }),
    wait: async (ms) => waits.push(ms),
    report: () => {},
  });
  assert.deepEqual(waits, [60000, 60000, 5000]);
  assert.equal(
    retryDelay("Tue, 24 Nov 2026 12:02:00 GMT", Date.parse("2026-11-24T12:00:00Z")),
    120000,
  );
  assert.equal(retryDelay("invalid"), 0);
});
test("stopt bij annulering zonder nieuwe aanvraag", async () => {
  const controller = new AbortController();
  controller.abort();
  let calls = 0;
  await assert.rejects(
    requestOverpass("query", {
      signal: controller.signal,
      fetcher: async () => {
        calls++;
      },
    }),
  );
  assert.equal(calls, 0);
});
test("meldt de precieze geheugenfout en herhaalt dezelfde te zware query niet", async () => {
  let calls = 0;
  await assert.rejects(
    requestOverpass("query", {
      fetcher: async () => {
        calls++;
        return Response.json({ remark: "runtime error: Query ran out of memory", elements: [] });
      },
    }),
    (error) => {
      assert.match(error.message, /out of memory/);
      assert.equal(error.cause.resourceLimit, true);
      return true;
    },
  );
  assert.equal(calls, 1);
});

test("wisselt terug na 502 en een XHTML-databasestoring met HTTP 200", async () => {
  const calls = [],
    messages = [];
  const result = await requestOverpass("query", {
    endpoint: "primary",
    fallbackEndpoint: "backup",
    fetcher: async (url) => {
      calls.push(url);
      if (calls.length === 1) return new Response(null, { status: 502 });
      if (calls.length === 2)
        return new Response(
          '<?xml version="1.0"?><html><p><strong>Error</strong>: runtime error: open64: 2 No such file or directory Unix_Socket::7</p></html>',
        );
      return Response.json({ elements: [{ id: 7 }] });
    },
    report: (msg) => messages.push(msg),
    wait: async () => {},
  });
  assert.deepEqual(calls, ["primary", "backup", "primary"]);
  assert.match(messages[1], /database niet bereikbaar/);
  assert.doesNotMatch(messages[1], /Unexpected token|<html>/);
  assert.deepEqual(result, [{ id: 7 }]);
});

test("herhaalt geen query met een parseerfout in een HTML-pagina", async () => {
  let calls = 0;
  await assert.rejects(
    requestOverpass("query", {
      fetcher: async () => {
        calls++;
        return new Response("<p><strong>Error</strong>: line 3: parse error: invalid query</p>");
      },
      wait: async () => {},
      report: () => {},
    }),
    /parse error/,
  );
  assert.equal(calls, 1);
});
